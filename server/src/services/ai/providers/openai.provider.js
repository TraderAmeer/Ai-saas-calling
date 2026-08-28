const BaseLLMProvider = require('./base.llm.provider');
const AppError = require('../../../utils/AppError');

/**
 * OpenAI Production LLM Provider
 * Connects to OpenAI Chat Completions API with streaming and tool support
 */
class OpenAIProvider extends BaseLLMProvider {
  constructor(config = {}) {
    super('openai', config);
    this.apiKey = config.apiKey || process.env.OPENAI_API_KEY;
    this.baseUrl = config.baseUrl || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
  }

  async generate({ messages, tools = [], modelConfig = {}, signal }) {
    if (!this.apiKey) {
      throw new AppError('OpenAI API Key is not configured', 500, 'PROVIDER_CONFIG_ERROR');
    }

    const model = modelConfig.model || 'gpt-4o';
    const temperature = modelConfig.temperature !== undefined ? modelConfig.temperature : 0.7;
    const maxTokens = modelConfig.maxTokens || 4096;

    const payload = {
      model,
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content || '',
        ...(m.toolCalls && { tool_calls: m.toolCalls.map((tc) => ({ id: tc.toolCallId, type: 'function', function: { name: tc.name, arguments: JSON.stringify(tc.arguments || {}) } })) }),
        ...(m.toolCallId && { tool_call_id: m.toolCallId }),
      })),
      temperature,
      max_tokens: maxTokens,
    };

    if (tools && tools.length > 0) {
      payload.tools = tools.map((t) => ({
        type: 'function',
        function: {
          name: t.name,
          description: t.description || '',
          parameters: t.parametersSchema || { type: 'object', properties: {} },
        },
      }));
    }

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(payload),
      signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      if (response.status === 429) {
        throw new AppError(`OpenAI rate limit exceeded: ${errText}`, 429, 'RATE_LIMIT_EXCEEDED');
      }
      if (response.status >= 500) {
        throw new AppError(`OpenAI server error (${response.status}): ${errText}`, 503, 'SERVICE_UNAVAILABLE');
      }
      throw new AppError(`OpenAI API error (${response.status}): ${errText}`, response.status, 'PROVIDER_ERROR');
    }

    const data = await response.json();
    const choice = data.choices?.[0] || {};
    const message = choice.message || {};

    const toolCalls = (message.tool_calls || []).map((tc) => {
      let parsedArgs = {};
      try {
        parsedArgs = JSON.parse(tc.function?.arguments || '{}');
      } catch {
        parsedArgs = { raw: tc.function?.arguments };
      }
      return {
        toolCallId: tc.id,
        name: tc.function?.name,
        arguments: parsedArgs,
      };
    });

    return {
      content: message.content || '',
      toolCalls,
      usage: {
        inputTokens: data.usage?.prompt_tokens || 0,
        outputTokens: data.usage?.completion_tokens || 0,
        totalTokens: data.usage?.total_tokens || 0,
      },
      finishReason: choice.finish_reason || 'stop',
      raw: data,
    };
  }

  async *generateStream({ messages, tools = [], modelConfig = {}, signal }) {
    if (!this.apiKey) {
      throw new AppError('OpenAI API Key is not configured', 500, 'PROVIDER_CONFIG_ERROR');
    }

    const model = modelConfig.model || 'gpt-4o';
    const temperature = modelConfig.temperature !== undefined ? modelConfig.temperature : 0.7;
    const maxTokens = modelConfig.maxTokens || 4096;

    const payload = {
      model,
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content || '',
        ...(m.toolCalls && { tool_calls: m.toolCalls.map((tc) => ({ id: tc.toolCallId, type: 'function', function: { name: tc.name, arguments: JSON.stringify(tc.arguments || {}) } })) }),
        ...(m.toolCallId && { tool_call_id: m.toolCallId }),
      })),
      temperature,
      max_tokens: maxTokens,
      stream: true,
      stream_options: { include_usage: true },
    };

    if (tools && tools.length > 0) {
      payload.tools = tools.map((t) => ({
        type: 'function',
        function: {
          name: t.name,
          description: t.description || '',
          parameters: t.parametersSchema || { type: 'object', properties: {} },
        },
      }));
    }

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(payload),
      signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new AppError(`OpenAI stream error (${response.status}): ${errText}`, response.status, 'PROVIDER_STREAM_ERROR');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    try {
      while (true) {
        if (signal?.aborted) {
          reader.cancel().catch(() => {});
          const err = new Error('Operation aborted');
          err.name = 'AbortError';
          throw err;
        }

        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('data: ')) continue;
          if (trimmed === 'data: [DONE]') return;

          try {
            const parsed = JSON.parse(trimmed.slice(6));
            const delta = parsed.choices?.[0]?.delta;

            if (delta?.content) {
              yield { type: 'content', delta: delta.content };
            }

            if (delta?.tool_calls) {
              for (const tc of delta.tool_calls) {
                yield { type: 'tool_call', toolCallDelta: tc };
              }
            }

            if (parsed.usage) {
              yield {
                type: 'usage',
                usage: {
                  inputTokens: parsed.usage.prompt_tokens,
                  outputTokens: parsed.usage.completion_tokens,
                  totalTokens: parsed.usage.total_tokens,
                },
              };
            }
          } catch {
            // Ignore parse errors on partial stream chunks
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }
}

module.exports = OpenAIProvider;
