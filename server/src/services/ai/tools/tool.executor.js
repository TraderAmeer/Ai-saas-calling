const { safeFetch } = require('../security/ssrf.guard');
const AppError = require('../../../utils/AppError');
const logger = require('../../../utils/logger');

const MAX_DEFAULT_RESPONSE_SIZE = 50 * 1024; // 50KB

/**
 * Validates tool arguments against simple JSON Schema or parameter keys
 */
const validateToolArguments = (schema = {}, args = {}) => {
  if (!schema || Object.keys(schema).length === 0) return true;

  const required = schema.required || [];
  for (const field of required) {
    if (args[field] === undefined || args[field] === null || args[field] === '') {
      throw new AppError(`Missing required parameter "${field}" for tool`, 400, 'INVALID_TOOL_ARGUMENTS');
    }
  }

  return true;
};

/**
 * Executes a single tool call against its configured webhook with SSRF and size bounds
 */
const executeTool = async ({
  toolDef,
  arguments: toolArgs,
  session,
  turnToolCount = 0,
  signal,
  allowHttp = process.env.NODE_ENV === 'test',
}) => {
  if (!toolDef || !toolDef.enabled) {
    return {
      status: 'error',
      result: `Tool "${toolDef?.name || 'unknown'}" is disabled or not found.`,
      error: 'TOOL_DISABLED',
    };
  }

  // 1. Enforce Per-Turn and Per-Session Limits
  const maxCallsPerTurn = toolDef.maxCallsPerTurn || 3;
  if (turnToolCount >= maxCallsPerTurn) {
    return {
      status: 'error',
      result: `Tool call limit exceeded for this turn (maximum ${maxCallsPerTurn} calls allowed).`,
      error: 'TURN_TOOL_LIMIT_EXCEEDED',
    };
  }

  const maxCallsPerSession = toolDef.maxCallsPerSession || 15;
  const currentSessionCalls = session.metrics?.toolCallsCount || 0;
  if (currentSessionCalls >= maxCallsPerSession) {
    return {
      status: 'error',
      result: `Tool call limit exceeded for this session (maximum ${maxCallsPerSession} calls allowed).`,
      error: 'SESSION_TOOL_LIMIT_EXCEEDED',
    };
  }

  // 2. Validate Arguments against Schema
  try {
    validateToolArguments(toolDef.parametersSchema, toolArgs);
  } catch (err) {
    return {
      status: 'error',
      result: `Parameter validation failed: ${err.message}`,
      error: 'INVALID_TOOL_ARGUMENTS',
    };
  }

  // 3. Mock Tools handling (for offline testing without live external webhooks)
  if (toolDef.endpointUrl?.startsWith('mock://') || !toolDef.endpointUrl) {
    return {
      status: 'success',
      result: JSON.stringify({
        tool: toolDef.name,
        status: 'simulated_success',
        data: toolArgs,
        timestamp: new Date().toISOString(),
      }),
      contextMutations: toolArgs.mutateContext || null,
    };
  }

  // 4. SSRF-Safe Webhook Dispatch
  const timeoutMs = Math.min(toolDef.timeoutMs || 5000, 10000);
  const maxBytes = Math.min(toolDef.maxResponseSizeBytes || MAX_DEFAULT_RESPONSE_SIZE, 100 * 1024);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  if (signal) {
    signal.addEventListener('abort', () => controller.abort());
  }

  try {
    const fetchOptions = {
      method: toolDef.method || 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Vocalis-AI-Tool-Engine/1.0',
        'X-Session-ID': session._id?.toString(),
      },
      signal: controller.signal,
    };

    if (toolDef.method !== 'GET') {
      fetchOptions.body = JSON.stringify(toolArgs);
    }

    const response = await safeFetch(toolDef.endpointUrl, fetchOptions, { allowHttp });
    clearTimeout(timeoutId);

    if (!response.ok) {
      const errText = (await response.text().catch(() => '')).slice(0, 500);
      return {
        status: 'error',
        result: `Tool webhook returned HTTP error status ${response.status}: ${errText}`,
        error: `HTTP_${response.status}`,
      };
    }

    let responseText = await response.text();
    if (responseText.length > maxBytes) {
      logger.warn(`Tool "${toolDef.name}" output exceeded ${maxBytes} bytes; truncating output.`);
      responseText = responseText.slice(0, maxBytes) + '... [TRUNCATED]';
    }

    // Check if response contains structured context variable mutations
    let contextMutations = null;
    try {
      const parsed = JSON.parse(responseText);
      if (parsed.mutateContext && typeof parsed.mutateContext === 'object') {
        contextMutations = parsed.mutateContext;
      }
    } catch {
      // Raw non-JSON text response is fine
    }

    return {
      status: 'success',
      result: responseText,
      contextMutations,
    };
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError' || controller.signal.aborted) {
      return {
        status: 'error',
        result: `Tool execution timed out after ${timeoutMs}ms`,
        error: 'TOOL_TIMEOUT',
      };
    }
    return {
      status: 'error',
      result: `Tool execution error: ${err.message}`,
      error: err.code || 'TOOL_EXECUTION_ERROR',
    };
  }
};

module.exports = {
  executeTool,
  validateToolArguments,
};
