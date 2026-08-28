const BaseLLMProvider = require('./base.llm.provider');
const AppError = require('../../../utils/AppError');

/**
 * Anthropic Production LLM Provider
 * Connects to Anthropic Messages API
 */
class AnthropicProvider extends BaseLLMProvider {
  constructor(config = {}) {
    super('anthropic', config);
    this.apiKey = config.apiKey || process.env.ANTHROPIC_API_KEY;
    this.baseUrl = config.baseUrl || process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com/v1';
    this.version = '2023-06-01';
  }

  async generate({ messages, tools = [], modelConfig = {}, signal }) {
    if (!this.apiKey) {
      throw new AppError('Anthropic API Key is not configured', 500, 'PROVIDER_CONFIG_ERROR');
    }

    const model = modelConfig.model || 'claude-3-5-sonnet-20241022';
    const temperature = modelConfig.temperature !== undefined ? modelConfig.temperature : 0.7;
    const maxTokens = modelConfig.maxTokens || 4096;

    // Separate system instructions from conversational turns in Anthropic API
    const systemMessages = messages.filter((m) => m.role === 'system');
    const systemPrompt = systemMessages.map((m) => m.content).join('\n\n');
    const conversationTurns = messages.filter((m) => m.role !== 'system');

    const formattedMessages = conversationTurns.map((m) => {
      if (m.role === 'tool') {
        return {
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: m.toolCallId,
              content: m.content || '',
            },
          ],
        };
      }
      if (m.toolCalls && m.toolCalls.length > 0) {
        return {
          role: 'assistant',
          content: m.toolCalls.map((tc) => ({
            type: 'tool_use',
            id: tc.toolCallId,
            name: tc.name,
            input: tc.arguments || {},
          })),
        };
      }
      return {
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.content || '',
      };
    });

    const payload = {
      model,
      system: systemPrompt || undefined,
      messages: formattedMessages,
      max_tokens: maxTokens,
      temperature,
    };

    if (tools && tools.length > 0) {
      payload.tools = tools.map((t) => ({
        name: t.name,
        description: t.description || '',
        input_schema: t.parametersSchema || { type: 'object', properties: {} },
      }));
    }

    const response = await fetch(`${this.baseUrl}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': this.version,
      },
      body: JSON.stringify(payload),
      signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      if (response.status === 429) {
        throw new AppError(`Anthropic rate limit exceeded: ${errText}`, 429, 'RATE_LIMIT_EXCEEDED');
      }
      if (response.status >= 500) {
        throw new AppError(`Anthropic server error (${response.status}): ${errText}`, 503, 'SERVICE_UNAVAILABLE');
      }
      throw new AppError(`Anthropic API error (${response.status}): ${errText}`, response.status, 'PROVIDER_ERROR');
    }

    const data = await response.json();
    let textContent = '';
    const toolCalls = [];

    for (const item of data.content || []) {
      if (item.type === 'text') {
        textContent += item.text;
      } else if (item.type === 'tool_use') {
        toolCalls.push({
          toolCallId: item.id,
          name: item.name,
          arguments: item.input || {},
        });
      }
    }

    return {
      content: textContent,
      toolCalls,
      usage: {
        inputTokens: data.usage?.input_tokens || 0,
        outputTokens: data.usage?.output_tokens || 0,
        totalTokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
      },
      finishReason: data.stop_reason || 'stop',
      raw: data,
    };
  }

  async *generateStream({ messages, tools = [], modelConfig = {}, signal }) {
    // Falls back to generate() with chunk emission for simple provider consistency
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

module.exports = AnthropicProvider;
