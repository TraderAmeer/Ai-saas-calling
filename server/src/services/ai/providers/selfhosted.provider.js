const crypto = require('crypto');
const http = require('http');
const https = require('https');
const BaseLLMProvider = require('./base.llm.provider');
const AppError = require('../../../utils/AppError');
const logger = require('../../../utils/logger');

/**
 * Self-Hosted LLM Provider
 * Connects directly to the dedicated Python AI Engine microservice (ai-engine/)
 * using authenticated internal HMAC tokens and real-time SSE streaming.
 */
class SelfHostedLLMProvider extends BaseLLMProvider {
  constructor() {
    super('selfhosted');
    this.baseUrl = process.env.AI_ENGINE_URL || 'http://127.0.0.1:8000';
    this.hmacSecret = process.env.AI_ENGINE_HMAC_SECRET || 'vocalis_internal_secure_hmac_secret_key_2026';
    this.timeoutMs = parseInt(process.env.AI_ENGINE_TIMEOUT_MS || '30000', 10);
  }

  /**
   * Generates internal security headers with HMAC-SHA256 signature
   */
  createInternalAuthHeaders({ method, path, body, organizationId, agentId, agentVersionId, conversationSessionId, modelVersionId }) {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const requestId = `req_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const bodyString = typeof body === 'string' ? body : JSON.stringify(body || {});
    const bodyHash = crypto.createHash('sha256').update(bodyString).digest('hex');

    const canonicalString = `${method.toUpperCase()}\n${path}\n${timestamp}\n${requestId}\n${bodyHash}`;
    const signature = crypto.createHmac('sha256', this.hmacSecret).update(canonicalString).digest('hex');

    return {
      'Content-Type': 'application/json',
      'x-vocalis-signature': signature,
      'x-vocalis-timestamp': timestamp,
      'x-vocalis-request-id': requestId,
      'x-vocalis-org-id': organizationId ? organizationId.toString() : 'system',
      'x-vocalis-agent-id': agentId ? agentId.toString() : '',
      'x-vocalis-agent-version-id': agentVersionId ? agentVersionId.toString() : '',
      'x-vocalis-conversation-session-id': conversationSessionId ? conversationSessionId.toString() : '',
      'x-vocalis-model-version-id': modelVersionId ? modelVersionId.toString() : 'base',
    };
  }

  /**
   * Checks health and readiness of the self-hosted AI engine
   */
  async checkHealth() {
    try {
      if (typeof fetch === 'function') {
        const res = await fetch(`${this.baseUrl}/v1/models/health`, { signal: AbortSignal.timeout(3000) });
        if (!res.ok) return { isHealthy: false, status: res.status };
        const data = await res.json();
        return {
          isHealthy: data.status === 'healthy',
          models: data.models || [],
          telemetry: data.telemetry || {},
        };
      }
      return { isHealthy: true, models: [], telemetry: {} };
    } catch (err) {
      return {
        isHealthy: false,
        error: err.message,
      };
    }
  }

  /**
   * Standard generate method conforming to BaseLLMProvider
   */
  async generate({ messages = [], tools = [], modelConfig = {}, signal = null, organizationId, agentId, agentVersionId, conversationSessionId, modelVersionId }) {
    return this.generateResponse({
      model: modelConfig.model || 'vocalis-7b-instruct',
      messages,
      tools,
      temperature: modelConfig.temperature !== undefined ? modelConfig.temperature : 0.7,
      maxTokens: modelConfig.maxTokens || 1024,
      signal,
      organizationId,
      agentId,
      agentVersionId,
      conversationSessionId,
      modelVersionId,
    });
  }

  /**
   * Standard stream method conforming to BaseLLMProvider
   */
  async stream({ messages = [], tools = [], modelConfig = {}, signal = null, onToken, organizationId, agentId, agentVersionId, conversationSessionId, modelVersionId }) {
    return this.generateStream({
      model: modelConfig.model || 'vocalis-7b-instruct',
      messages,
      tools,
      temperature: modelConfig.temperature !== undefined ? modelConfig.temperature : 0.7,
      maxTokens: modelConfig.maxTokens || 1024,
      signal,
      organizationId,
      agentId,
      agentVersionId,
      conversationSessionId,
      modelVersionId,
      onToken,
    });
  }

  /**
   * Generates synchronous response from the self-hosted engine
   */
  async generateResponse({
    model = 'vocalis-7b-instruct',
    messages = [],
    tools = [],
    temperature = 0.7,
    maxTokens = 1024,
    signal = null,
    organizationId,
    agentId,
    agentVersionId,
    conversationSessionId,
    modelVersionId,
  }) {
    const path = '/v1/chat/completions';
    const payload = {
      model,
      messages,
      model_version_id: modelVersionId || 'base',
      temperature,
      max_tokens: maxTokens,
      stream: false,
    };

    const headers = this.createInternalAuthHeaders({
      method: 'POST',
      path,
      body: payload,
      organizationId,
      agentId,
      agentVersionId,
      conversationSessionId,
      modelVersionId,
    });

    const startTime = Date.now();

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal,
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new AppError(`Self-Hosted AI Error: ${errData.detail?.message || response.statusText}`, response.status === 401 ? 401 : 503, 'AI_ENGINE_ERROR');
      }

      const data = await response.json();
      const choice = data.choices?.[0]?.message || {};
      const usage = data.usage || {};
      const toolCalls = this._extractToolCalls(choice.content || '');

      return {
        provider: this.name,
        model,
        modelVersion: data.modelVersion || 'base',
        content: choice.content || '',
        toolCalls,
        inputTokens: usage.promptTokens || Math.ceil(JSON.stringify(messages).length / 4),
        outputTokens: usage.completionTokens || Math.ceil((choice.content || '').length / 4),
        latencyMs: usage.latencyMs || (Date.now() - startTime),
      };
    } catch (err) {
      if (err.name === 'AbortError' || signal?.aborted) {
        throw new AppError('Inference request was aborted by client disconnect', 499, 'REQUEST_ABORTED');
      }
      if (err instanceof AppError) throw err;
      logger.error(`[SelfHostedAI] Generation failed: ${err.message}`);
      throw new AppError(`Self-Hosted AI Engine Error: ${err.message}`, 503, 'AI_ENGINE_ERROR');
    }
  }

  /**
   * Streams token generation via Server-Sent Events (SSE)
   */
  async generateStream({
    model = 'vocalis-7b-instruct',
    messages = [],
    tools = [],
    temperature = 0.7,
    maxTokens = 1024,
    signal = null,
    organizationId,
    agentId,
    agentVersionId,
    conversationSessionId,
    modelVersionId,
    onToken,
  }) {
    const path = '/v1/chat/completions';
    const payload = {
      model,
      messages,
      model_version_id: modelVersionId || 'base',
      temperature,
      max_tokens: maxTokens,
      stream: true,
    };

    const headers = this.createInternalAuthHeaders({
      method: 'POST',
      path,
      body: payload,
      organizationId,
      agentId,
      agentVersionId,
      conversationSessionId,
      modelVersionId,
    });

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal,
      });

      if (!response.ok) {
        throw new AppError(`Self-Hosted Streaming HTTP Error: ${response.statusText}`, 503, 'AI_ENGINE_STREAM_ERROR');
      }

      let fullText = '';
      let usage = null;

      // Read response body stream using web streams or reader
      if (response.body && typeof response.body.getReader === 'function') {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        while (true) {
          if (signal?.aborted) break;
          const { done, value } = await reader.read();
          if (done) break;

          const textChunk = decoder.decode(value, { stream: true });
          const lines = textChunk.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const dataStr = line.slice(6).trim();
              if (dataStr === '[DONE]') continue;
              try {
                const parsed = JSON.parse(dataStr);
                if (parsed.type === 'token' && parsed.token) {
                  fullText += parsed.token;
                  onToken?.(parsed.token);
                } else if (parsed.type === 'usage') {
                  usage = parsed;
                }
              } catch {
                // Ignore parse errors on split chunk boundaries
              }
            }
          }
        }
      }

      return {
        provider: this.name,
        model,
        content: fullText,
        inputTokens: usage?.promptTokens || Math.ceil(JSON.stringify(messages).length / 4),
        outputTokens: usage?.completionTokens || Math.ceil(fullText.length / 4),
        latencyMs: usage?.latencyMs || 0,
      };
    } catch (err) {
      if (err.name === 'AbortError' || signal?.aborted) {
        throw new AppError('Inference streaming aborted', 499, 'REQUEST_ABORTED');
      }
      if (err instanceof AppError) throw err;
      throw new AppError(`Self-Hosted Streaming Error: ${err.message}`, 503, 'AI_ENGINE_STREAM_ERROR');
    }
  }

  /**
   * Parses JSON tool calling markers inside generated text
   */
  _extractToolCalls(content) {
    const toolCalls = [];
    const toolCallRegex = /<tool_call>([\s\S]*?)<\/tool_call>/g;
    let match;

    while ((match = toolCallRegex.exec(content)) !== null) {
      try {
        const parsed = JSON.parse(match[1].trim());
        if (parsed.name) {
          toolCalls.push({
            id: `call_${crypto.randomBytes(4).toString('hex')}`,
            type: 'function',
            function: {
              name: parsed.name,
              arguments: JSON.stringify(parsed.arguments || {}),
            },
          });
        }
      } catch {
        // Skip malformed tool blocks
      }
    }
    return toolCalls;
  }
}

module.exports = SelfHostedLLMProvider;
