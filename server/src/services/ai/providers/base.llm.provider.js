/**
 * Abstract Base Class for LLM Providers
 */
class BaseLLMProvider {
  constructor(providerName, config = {}) {
    if (new.target === BaseLLMProvider) {
      throw new TypeError('Cannot construct BaseLLMProvider instances directly');
    }
    this.providerName = providerName;
    this.config = config;
  }

  getProviderName() {
    return this.providerName;
  }

  /**
   * Generates synchronous non-streaming response with tool support
   * @param {Object} params
   * @param {Array} params.messages - [{ role, content, toolCalls, toolCallId }]
   * @param {Array} params.tools - Formatted tool definitions
   * @param {Object} params.modelConfig - { model, temperature, maxTokens }
   * @param {AbortSignal} params.signal - AbortController signal
   * @returns {Promise<{ content: string, toolCalls: Array, usage: { inputTokens, outputTokens, totalTokens }, finishReason: string }>}
   */
  async generate({ messages, tools, modelConfig, signal }) {
    throw new Error('generate() must be implemented by concrete LLM provider');
  }

  /**
   * Generates asynchronous streaming response with delta events
   * @param {Object} params
   * @returns {AsyncGenerator<{ type: 'content'|'tool_call'|'usage', delta?: string, toolCallDelta?: Object, usage?: Object }>}
   */
  async *generateStream({ messages, tools, modelConfig, signal }) {
    throw new Error('generateStream() must be implemented by concrete LLM provider');
  }
}

module.exports = BaseLLMProvider;
