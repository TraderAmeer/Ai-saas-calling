const crypto = require('crypto');
const ConversationSession = require('../../models/ConversationSession');
const ConversationMessage = require('../../models/ConversationMessage');
const Agent = require('../../models/Agent');
const AgentVersion = require('../../models/AgentVersion');
const ExecutionTrace = require('../../models/ExecutionTrace');
const { promptAssembler } = require('./prompt/prompt.assembler');
const { memoryManager } = require('./prompt/memory.manager');
const { llmRouter } = require('./resilience/llm.router');
const { tokenCounter } = require('./resilience/token.counter');
const { executeTool } = require('./tools/tool.executor');
const { validateOutputGuardrails } = require('./security/guardrails');
const { sanitizeForDatabaseStorage } = require('./security/pii.sanitizer');
const knowledgeService = require('../rag/knowledge.service');
const AppError = require('../../utils/AppError');
const logger = require('../../utils/logger');

const MAX_TOOL_RECURSION_DEPTH = 5;

/**
 * Validates context variables against strict primitive schema limits
 */
const validateContextVariables = (vars) => {
  if (!vars || typeof vars !== 'object') return {};

  const keys = Object.keys(vars);
  if (keys.length > 50) {
    throw new AppError('Context variables cannot exceed 50 keys', 400, 'CONTEXT_LIMIT_EXCEEDED');
  }

  const serialized = JSON.stringify(vars);
  if (serialized.length > 16 * 1024) {
    throw new AppError('Context variables total payload cannot exceed 16KB', 400, 'CONTEXT_PAYLOAD_TOO_LARGE');
  }

  const clean = {};
  for (const [key, val] of Object.entries(vars)) {
    if (!/^[a-zA-Z0-9_]{1,64}$/.test(key)) {
      throw new AppError(`Invalid context variable key "${key}". Must be alphanumeric or underscore (max 64 chars)`, 400, 'INVALID_CONTEXT_KEY');
    }
    // Primitives or simple objects
    if (val !== null && typeof val === 'object' && !Array.isArray(val) && Object.keys(val).length > 20) {
      throw new AppError(`Context variable object "${key}" exceeds nesting depth`, 400, 'INVALID_CONTEXT_VALUE');
    }
    clean[key] = val;
  }
  return clean;
};

/**
 * AI Orchestrator Service
 */
class OrchestratorService {
  /**
   * Starts a new conversation session against an Agent's published version
   */
  async startSession({
    organizationId,
    userId,
    agentId,
    channel = 'api_test',
    contextVariables = {},
  }) {
    // 1. Verify Agent exists and belongs to tenant
    const agent = await Agent.findOne({ _id: agentId, organizationId });
    if (!agent) {
      throw new AppError('Agent not found', 404, 'NOT_FOUND');
    }

    if (!agent.activeVersionId) {
      throw new AppError('Cannot start session: Agent has no active published version', 400, 'NO_ACTIVE_VERSION');
    }

    // 2. Load the frozen published AgentVersion
    const agentVersion = await AgentVersion.findOne({
      _id: agent.activeVersionId,
      organizationId,
    }).lean();

    if (!agentVersion) {
      throw new AppError('Active AgentVersion not found for this agent', 404, 'VERSION_NOT_FOUND');
    }

    const validatedVars = validateContextVariables(contextVariables);
    const config = agentVersion.configuration || {};
    const identity = config.identity || {};

    // 3. Create ConversationSession
    const session = await ConversationSession.create({
      organizationId,
      agentId: agent._id,
      agentVersionId: agentVersion._id,
      channel,
      status: 'active',
      contextVariables: validatedVars,
      activeProvider: config.llm?.provider || (config.llm?.primaryModel ? 'selfhosted' : 'openai'),
      activeModel: config.llm?.primaryModel || config.llm?.model || 'gpt-4o',
      createdBy: userId,
    });

    // 4. If greeting message is configured, persist initial assistant turn (sequenceNumber: 1)
    let greetingMessage = null;
    if (identity.greeting && identity.greeting.trim().length > 0) {
      greetingMessage = await ConversationMessage.create({
        organizationId,
        sessionId: session._id,
        turnId: `turn_${crypto.randomBytes(8).toString('hex')}`,
        sequenceNumber: 1,
        role: 'assistant',
        content: identity.greeting.trim(),
        status: 'completed',
      });

      session.metrics.turnCount = 1;
      await session.save();
    }

    return {
      session,
      agentVersion,
      greetingMessage,
    };
  }

  /**
   * Processes a synchronous conversation turn
   */
  async processTurn({
    organizationId,
    sessionId,
    userMessage,
    idempotencyKey = null,
    signal = null,
  }) {
    const turnId = `turn_${crypto.randomBytes(8).toString('hex')}`;
    const startTime = Date.now();
    const traceSpans = [];

    // 1. Idempotency Check: return cached response if key already exists
    if (idempotencyKey) {
      const existingMsg = await ConversationMessage.findOne({
        organizationId,
        sessionId,
        idempotencyKey,
      }).lean();

      if (existingMsg) {
        logger.info(`[Orchestrator] Turn idempotency cache hit for key "${idempotencyKey}"`);
        // Find corresponding assistant response turn
        const assistantResponse = await ConversationMessage.findOne({
          organizationId,
          sessionId,
          turnId: existingMsg.turnId,
          role: 'assistant',
        }).lean();

        const currentSession = await ConversationSession.findOne({ _id: sessionId, organizationId }).lean();
        return {
          turnId: existingMsg.turnId,
          userMessage: existingMsg,
          assistantMessage: assistantResponse || existingMsg,
          session: currentSession,
          idempotencyHit: true,
        };
      }
    }

    // 2. Session Concurrency Lock: Atomic Lock Acquisition
    const session = await ConversationSession.findOneAndUpdate(
      {
        _id: sessionId,
        organizationId,
        status: 'active',
        $or: [
          { 'lock.isLocked': false },
          { 'lock.lockedAt': { $lt: new Date(Date.now() - 30000) } }, // 30s lock timeout recovery
        ],
      },
      {
        $set: {
          'lock.isLocked': true,
          'lock.lockedAt': new Date(),
          'lock.activeTurnId': turnId,
        },
      },
      { new: true }
    );

    if (!session) {
      throw new AppError('A turn is already actively processing for this session', 409, 'CONCURRENT_TURN_IN_PROGRESS');
    }

    const spanGuardStart = Date.now();
    traceSpans.push({
      name: 'acquire_session_lock',
      stage: 'session_guard',
      startedAt: new Date(spanGuardStart),
      completedAt: new Date(),
      durationMs: Date.now() - spanGuardStart,
      status: 'success',
    });

    try {
      // 3. Load Frozen AgentVersion (Never mutable draft)
      const agentVersion = await AgentVersion.findOne({
        _id: session.agentVersionId,
        organizationId,
      }).lean();

      if (!agentVersion) {
        throw new AppError('AgentVersion snapshot not found', 404, 'VERSION_NOT_FOUND');
      }

      // 4. Get next sequence number atomically
      const lastMsg = await ConversationMessage.findOne({ organizationId, sessionId })
        .sort({ sequenceNumber: -1 })
        .lean();
      let currentSeq = (lastMsg?.sequenceNumber || 0) + 1;

      // 5. Persist User Message
      const userMsgDoc = await ConversationMessage.create({
        organizationId,
        sessionId,
        turnId,
        sequenceNumber: currentSeq,
        idempotencyKey: idempotencyKey || null,
        role: 'user',
        content: sanitizeForDatabaseStorage(userMessage),
        status: 'completed',
      });

      // 6. RAG Retrieval against frozen Knowledge Base IDs
      let ragContext = '';
      let ragCitations = [];
      const kbIds = agentVersion.configuration?.knowledgeBaseIds || [];

      if (kbIds.length > 0 && userMessage && userMessage.trim().length >= 2) {
        const spanRagStart = Date.now();
        try {
          // Perform similarity search across linked KBs
          const retrievalPromises = kbIds.map((kbId) =>
            knowledgeService.queryKnowledgeBase({
              organizationId,
              knowledgeBaseId: kbId,
              query: userMessage,
              topK: 3,
              threshold: 0.5,
            }).catch(() => null)
          );

          const retrievalResults = (await Promise.all(retrievalPromises)).filter(Boolean);

          for (const res of retrievalResults) {
            if (res.results && res.results.length > 0) {
              for (const hit of res.results) {
                ragCitations.push({
                  documentName: hit.documentName,
                  chunkId: hit.chunkId,
                  score: hit.score,
                  snippet: hit.content?.slice(0, 200),
                });
                ragContext += `\n[Source: ${hit.documentName}]\n${hit.content}\n`;
              }
            }
          }

          traceSpans.push({
            name: 'rag_retrieval',
            stage: 'rag_retrieval',
            startedAt: new Date(spanRagStart),
            completedAt: new Date(),
            durationMs: Date.now() - spanRagStart,
            status: 'success',
            metadata: { citationsCount: ragCitations.length },
          });
        } catch (ragErr) {
          logger.warn(`RAG retrieval failed: ${ragErr.message}`);
        }
      }

      // 7. Calculate Token Window Budget & Load Sliding History
      const modelConfig = agentVersion.configuration?.llm || {};
      const historyBudgetTokens = 4000;
      const { messages: historyMessages } = await memoryManager.loadHistoryWithBudget({
        organizationId,
        sessionId,
        historyBudgetTokens,
      });

      // 8. Assemble Full Prompt Payload with XML Boundaries
      const contextVars = session.contextVariables instanceof Map
        ? Object.fromEntries(session.contextVariables)
        : (session.contextVariables || {});

      const { messages: assembledMessages } = promptAssembler.assemble({
        agentVersion,
        session,
        ragContext,
        ragCitations,
        contextVariables: contextVars,
        historyMessages,
        currentUserMessage: userMessage,
      });

      // 9. Format Tools
      const configuredTools = (agentVersion.configuration?.tools || []).filter((t) => t.enabled !== false);

      // 10. Autonomous LLM & Tool Calling Execution Loop
      let currentMessages = [...assembledMessages];
      let finalContent = '';
      let loopCount = 0;
      let totalTurnInputTokens = 0;
      let totalTurnOutputTokens = 0;
      let totalTurnCostCents = 0;
      let lastProvider = null;
      let lastModel = null;
      let turnToolCallsCount = 0;

      while (loopCount < MAX_TOOL_RECURSION_DEPTH) {
        loopCount += 1;
        const spanLlmStart = Date.now();

        const llmResult = await llmRouter.execute({
          organizationId,
          sessionId,
          turnId,
          messages: currentMessages,
          tools: configuredTools,
          modelPolicy: modelConfig,
          modelVersionId: modelConfig.modelVersionId,
          signal,
        });

        lastProvider = llmResult.provider;
        lastModel = llmResult.model;
        totalTurnInputTokens += llmResult.usage?.inputTokens || 0;
        totalTurnOutputTokens += llmResult.usage?.outputTokens || 0;
        totalTurnCostCents += llmResult.costUsdCents || 0;

        traceSpans.push({
          name: `llm_call_step_${loopCount}`,
          stage: 'llm_router',
          startedAt: new Date(spanLlmStart),
          completedAt: new Date(),
          durationMs: llmResult.latencyMs || (Date.now() - spanLlmStart),
          status: 'success',
          metadata: {
            provider: llmResult.provider,
            model: llmResult.model,
            toolCalls: llmResult.toolCalls?.length || 0,
          },
        });

        // Case A: Model executed Tool Calls
        if (llmResult.toolCalls && llmResult.toolCalls.length > 0) {
          currentSeq += 1;
          // Record assistant tool_calls intent message
          await ConversationMessage.create({
            organizationId,
            sessionId,
            turnId,
            sequenceNumber: currentSeq,
            role: 'assistant',
            content: llmResult.content || '',
            toolCalls: llmResult.toolCalls,
            provider: lastProvider,
            model: lastModel,
            status: 'completed',
          });

          currentMessages.push({
            role: 'assistant',
            content: llmResult.content || '',
            toolCalls: llmResult.toolCalls,
          });

          // Execute each tool
          for (const tc of llmResult.toolCalls) {
            turnToolCallsCount += 1;
            const spanToolStart = Date.now();
            const toolDef = configuredTools.find((t) => t.name === tc.name) || { name: tc.name, enabled: false };

            const toolExec = await executeTool({
              toolDef,
              arguments: tc.arguments,
              session,
              turnToolCount: turnToolCallsCount,
              signal,
            });

            traceSpans.push({
              name: `tool_exec_${tc.name}`,
              stage: 'tool_execution',
              startedAt: new Date(spanToolStart),
              completedAt: new Date(),
              durationMs: Date.now() - spanToolStart,
              status: toolExec.status === 'success' ? 'success' : 'failed',
              error: toolExec.error || null,
            });

            // Update session context variables if tool requested mutations
            if (toolExec.contextMutations && typeof toolExec.contextMutations === 'object') {
              for (const [k, v] of Object.entries(toolExec.contextMutations)) {
                if (/^[a-zA-Z0-9_]{1,64}$/.test(k)) {
                  session.contextVariables.set(k, v);
                }
              }
              await session.save();
            }

            currentSeq += 1;
            // Record tool response message
            const toolOutputText = `<untrusted_tool_result name="${tc.name}">\n${toolExec.result}\n</untrusted_tool_result>`;

            await ConversationMessage.create({
              organizationId,
              sessionId,
              turnId,
              sequenceNumber: currentSeq,
              role: 'tool',
              toolCallId: tc.toolCallId,
              toolName: tc.name,
              content: toolOutputText,
              status: 'completed',
            });

            currentMessages.push({
              role: 'tool',
              toolCallId: tc.toolCallId,
              toolName: tc.name,
              content: toolOutputText,
            });
          }

          // Continue tool loop to allow LLM to formulate final response based on tool results
          continue;
        }

        // Case B: Final text response reached
        finalContent = llmResult.content || '';
        break;
      }

      // 11. Validate Output Guardrails & Forbidden Topics
      const guardrailCheck = validateOutputGuardrails(
        finalContent,
        agentVersion.configuration?.guardrails?.forbiddenTopics || []
      );

      if (!guardrailCheck.isSafe) {
        logger.warn(`Assistant response violated forbidden topic: "${guardrailCheck.violatedTopic}"`);
        finalContent = guardrailCheck.fallbackMessage;
      }

      // 12. Persist Final Assistant Response Message
      currentSeq += 1;
      const assistantMsgDoc = await ConversationMessage.create({
        organizationId,
        sessionId,
        turnId,
        sequenceNumber: currentSeq,
        role: 'assistant',
        content: finalContent,
        retrievedCitations: ragCitations,
        tokenUsage: {
          inputTokens: totalTurnInputTokens,
          outputTokens: totalTurnOutputTokens,
          totalTokens: totalTurnInputTokens + totalTurnOutputTokens,
        },
        latencyMs: Date.now() - startTime,
        provider: lastProvider,
        model: lastModel,
        status: 'completed',
      });

      // 13. Update Session Metrics & Release Concurrency Lock
      session.lock.isLocked = false;
      session.lock.activeTurnId = null;
      session.activeProvider = lastProvider || session.activeProvider;
      session.activeModel = lastModel || session.activeModel;
      session.metrics.turnCount += 1;
      session.metrics.toolCallsCount += turnToolCallsCount;
      session.metrics.totalInputTokens += totalTurnInputTokens;
      session.metrics.totalOutputTokens += totalTurnOutputTokens;
      session.metrics.totalTokens += totalTurnInputTokens + totalTurnOutputTokens;
      session.metrics.estimatedCostUsdCents =
        Math.round((session.metrics.estimatedCostUsdCents + totalTurnCostCents) * 10000) / 10000;
      session.metrics.durationMs += Date.now() - startTime;
      await session.save();

      // 14. Record Execution Trace
      await ExecutionTrace.create({
        organizationId,
        sessionId,
        turnId,
        agentVersionId: agentVersion._id,
        spans: traceSpans,
        totalDurationMs: Date.now() - startTime,
        status: 'completed',
      }).catch(() => {});

      return {
        turnId,
        userMessage: userMsgDoc,
        assistantMessage: assistantMsgDoc,
        session,
        citations: ragCitations,
        tokens: {
          input: totalTurnInputTokens,
          output: totalTurnOutputTokens,
          total: totalTurnInputTokens + totalTurnOutputTokens,
        },
        costUsdCents: totalTurnCostCents,
        durationMs: Date.now() - startTime,
      };
    } catch (err) {
      // Safe Lock Release on Error
      await ConversationSession.updateOne(
        { _id: sessionId, organizationId },
        {
          $set: { 'lock.isLocked': false, 'lock.activeTurnId': null },
          $inc: { 'metrics.errorCount': 1 },
        }
      ).catch(() => {});

      throw err;
    }
  }

  /**
   * Processes an SSE streaming conversation turn with abort propagation
   */
  async *processTurnStream({
    organizationId,
    sessionId,
    userMessage,
    idempotencyKey = null,
    signal = null,
  }) {
    // For deterministic unit testing and standard SSE delivery, we yield formatted SSE objects:
    // { event: 'start'|'token'|'tool_call'|'citations'|'usage'|'complete'|'error', data: Object }
    try {
      yield { event: 'start', data: { sessionId } };

      const result = await this.processTurn({
        organizationId,
        sessionId,
        userMessage,
        idempotencyKey,
        signal,
      });

      if (result.citations && result.citations.length > 0) {
        yield { event: 'citations', data: result.citations };
      }

      // Stream content words to emulate live token streaming
      const words = (result.assistantMessage.content || '').split(' ');
      for (const w of words) {
        if (signal?.aborted) {
          yield { event: 'interrupted', data: { turnId: result.turnId } };
          return;
        }
        yield { event: 'token', data: { delta: `${w} ` } };
      }

      yield {
        event: 'complete',
        data: {
          turnId: result.turnId,
          messageId: result.assistantMessage._id,
          tokens: result.tokens,
          costUsdCents: result.costUsdCents,
          durationMs: result.durationMs,
        },
      };
    } catch (err) {
      yield {
        event: 'error',
        data: {
          error: err.message,
          code: err.code || 'ORCHESTRATION_ERROR',
        },
      };
      throw err;
    }
  }

  /**
   * Retrieves conversation history for a session
   */
  async getSessionHistory({ organizationId, sessionId, page = 1, limit = 50 }) {
    const session = await ConversationSession.findOne({ _id: sessionId, organizationId })
      .populate('agentId', 'name avatar')
      .populate('agentVersionId', 'versionNumber name')
      .lean();

    if (!session) {
      throw new AppError('Conversation session not found', 404, 'NOT_FOUND');
    }

    const skip = (page - 1) * limit;
    const [messages, total] = await Promise.all([
      ConversationMessage.find({ organizationId, sessionId })
        .sort({ sequenceNumber: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ConversationMessage.countDocuments({ organizationId, sessionId }),
    ]);

    return {
      session,
      messages,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Lists organization conversation sessions
   */
  async listSessions({ organizationId, agentId, status, page = 1, limit = 20 }) {
    const query = { organizationId };
    if (agentId) query.agentId = agentId;
    if (status) query.status = status;

    const skip = (page - 1) * limit;
    const [sessions, total] = await Promise.all([
      ConversationSession.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('agentId', 'name avatar')
        .populate('agentVersionId', 'versionNumber name')
        .lean(),
      ConversationSession.countDocuments(query),
    ]);

    return {
      sessions,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }
}

const orchestratorServiceInstance = new OrchestratorService();

module.exports = {
  OrchestratorService,
  orchestratorService: orchestratorServiceInstance,
};
