const BaseLLMProvider = require('./base.llm.provider');
const AppError = require('../../../utils/AppError');

/**
 * Groq Ultra-Low Latency LLM Provider
 * OpenAI-compatible API for open-weights models (Llama 3.3, Mixtral)
 */
class GroqProvider extends BaseLLMProvider {
  constructor(config = {}) {
    super('groq', config);
    this.apiKey = config.apiKey || process.env.GROQ_API_KEY;
    this.baseUrl = config.baseUrl || process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1';
  }

  async generate({ messages, tools = [], modelConfig = {}, signal }) {
    if (!this.apiKey) {
      throw new AppError('Groq API Key is not configured', 500, 'PROVIDER_CONFIG_ERROR');
    }

    const model = modelConfig.model || 'llama-3.3-70b-versatile';
    const temperature = modelConfig.temperature !== undefined ? modelConfig.temperature : 0.6;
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
        throw new AppError(`Groq rate limit exceeded: ${errText}`, 429, 'RATE_LIMIT_EXCEEDED');
      }
      if (response.status >= 500) {
        throw new AppError(`Groq server error (${response.status}): ${errText}`, 503, 'SERVICE_UNAVAILABLE');
      }
      throw new AppError(`Groq API error (${response.status}): ${errText}`, response.status, 'PROVIDER_ERROR');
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
    const result = await this.generate({ messages, tools, modelConfig, signal });
    if (result.toolCalls && result.toolCalls.length > 0) {
      for (const tc of result.toolCalls) {
        yield { type: 'tool_call', toolCallDelta: tc };
      }
    } else {
      const words = (result.content || '').split(' ');
      for (const w of words) {
        if (signal?.aborted) {
          const err = new Error('Operation aborted');
          err.name = 'AbortError';
          throw err;
        }
        yield { type: 'content', delta: `${w} ` };
      }
    }
    yield { type: 'usage', usage: result.usage };
  }
}

module.exports = GroqProvider;
