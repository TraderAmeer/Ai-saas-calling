const BaseLLMProvider = require('./base.llm.provider');
const AppError = require('../../../utils/AppError');

/**
 * Local Deterministic Mock LLM Provider
 * STRICTLY for testing, unit tests, integration tests, and offline CI.
 * Prohibited from being chosen as an automatic production fallback.
 */
class LocalMockLLMProvider extends BaseLLMProvider {
  constructor(config = {}) {
    super('mock', config);
    this.simulatedError = null;
    this.customResponses = new Map();
  }

  setSimulatedError(errorType, message = 'Simulated Provider Error') {
    this.simulatedError = { type: errorType, message };
  }

  clearSimulatedError() {
    this.simulatedError = null;
  }

  setCustomResponse(matchText, responseObj) {
    this.customResponses.set(matchText.toLowerCase(), responseObj);
  }

  clearCustomResponses() {
    this.customResponses.clear();
  }

  async generate({ messages, tools = [], modelConfig = {}, signal }) {
    if (signal?.aborted) {
      const err = new Error('Operation aborted');
      err.name = 'AbortError';
      throw err;
    }

    if (this.simulatedError) {
      if (this.simulatedError.type === 'RATE_LIMIT') {
        throw new AppError(this.simulatedError.message, 429, 'RATE_LIMIT_EXCEEDED');
      }
      if (this.simulatedError.type === 'SERVER_ERROR') {
        throw new AppError(this.simulatedError.message, 503, 'SERVICE_UNAVAILABLE');
      }
      if (this.simulatedError.type === 'TIMEOUT') {
        throw new AppError(this.simulatedError.message, 504, 'GATEWAY_TIMEOUT');
      }
      throw new AppError(this.simulatedError.message, 500, 'PROVIDER_ERROR');
    }

    const lastMessage = messages[messages.length - 1] || {};
    const lastContent = (lastMessage.content || '').toLowerCase();

    // Check custom scripted responses
    for (const [key, resp] of this.customResponses.entries()) {
      if (lastContent.includes(key)) {
        return resp;
      }
    }

    // Check if previous message was a tool result
    if (lastMessage.role === 'tool') {
      const inputTokens = 250;
      const outputTokens = 45;
      return {
        content: `Based on the tool output: ${lastMessage.content}, I have resolved your request successfully.`,
        toolCalls: [],
        usage: {
          inputTokens,
          outputTokens,
          totalTokens: inputTokens + outputTokens,
        },
        finishReason: 'stop',
      };
    }

    // Check if prompt triggers a tool call
    const matchedTool = tools.find((t) =>
      lastContent.includes(t.name.toLowerCase()) || lastContent.includes('book') || lastContent.includes('check')
    );

    if (matchedTool && tools.length > 0 && !lastContent.includes('no-tools')) {
      const inputTokens = 180;
      const outputTokens = 35;
      return {
        content: '',
        toolCalls: [
          {
            toolCallId: `call_mock_${Date.now()}`,
            name: matchedTool.name,
            arguments: {
              query: lastMessage.content || 'test query',
              date: '2026-08-25',
            },
          },
        ],
        usage: {
          inputTokens,
          outputTokens,
          totalTokens: inputTokens + outputTokens,
        },
        finishReason: 'tool_calls',
      };
    }

    // Default conversational response
    const reply = `Mock Assistant: I received your message ("${lastMessage.content}"). How else can I assist you today?`;
    const inputTokens = Math.max(10, Math.ceil(JSON.stringify(messages).length / 4));
    const outputTokens = Math.max(5, Math.ceil(reply.length / 4));

    return {
      content: reply,
      toolCalls: [],
      usage: {
        inputTokens,
        outputTokens,
        totalTokens: inputTokens + outputTokens,
      },
      finishReason: 'stop',
    };
  }

  async *generateStream({ messages, tools = [], modelConfig = {}, signal }) {
    if (signal?.aborted) {
      const err = new Error('Operation aborted');
      err.name = 'AbortError';
      throw err;
    }

    if (this.simulatedError) {
      throw new AppError(this.simulatedError.message, 500, 'PROVIDER_STREAM_ERROR');
    }

    const nonStreamResult = await this.generate({ messages, tools, modelConfig, signal });

    if (nonStreamResult.toolCalls && nonStreamResult.toolCalls.length > 0) {
      for (const tc of nonStreamResult.toolCalls) {
        if (signal?.aborted) {
          const err = new Error('Operation aborted');
          err.name = 'AbortError';
          throw err;
        }
        yield {
          type: 'tool_call',
          toolCallDelta: tc,
        };
      }
    } else {
      const words = (nonStreamResult.content || '').split(' ');
      for (const word of words) {
        if (signal?.aborted) {
          const err = new Error('Operation aborted');
          err.name = 'AbortError';
          throw err;
        }
        yield {
          type: 'content',
          delta: `${word} `,
        };
      }
    }

    yield {
      type: 'usage',
      usage: nonStreamResult.usage,
    };
  }

  async generateResponse(params) {
    const { model, messages, tools, temperature, maxTokens, signal } = params;
    const res = await this.generate({
      messages,
      tools,
      modelConfig: { model, temperature, maxTokens },
      signal,
    });
    return {
      provider: this.name,
      model: model || 'mock-model',
      content: res.content,
      toolCalls: res.toolCalls,
      inputTokens: res.usage?.inputTokens || 10,
      outputTokens: res.usage?.outputTokens || 10,
      latencyMs: 15,
    };
  }

  async stream({ messages, tools, modelConfig, signal, onToken }) {
    for await (const chunk of this.generateStream({ messages, tools, modelConfig, signal })) {
      if (chunk.type === 'content' && chunk.delta) {
        onToken?.(chunk.delta);
      }
    }
  }
}

module.exports = LocalMockLLMProvider;
