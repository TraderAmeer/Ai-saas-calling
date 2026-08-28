/**
 * Token Counter Abstraction & Context Window Budgeting Engine
 */

class TokenCounter {
  /**
   * Estimates token count from text or object payload
   */
  countTokens(content) {
    if (!content) return 0;
    if (typeof content !== 'string') {
      content = JSON.stringify(content);
    }
    // Fast standard UTF-8 word/punctuation token estimator (~4 chars per token average)
    return Math.max(1, Math.ceil(content.length / 3.8));
  }

  /**
   * Estimates token count for an array of chat messages
   */
  countMessagesTokens(messages = []) {
    let total = 0;
    for (const msg of messages) {
      total += 4; // message metadata overhead (role, framing)
      total += this.countTokens(msg.content);
      if (msg.toolCalls && msg.toolCalls.length > 0) {
        total += this.countTokens(msg.toolCalls);
      }
    }
    total += 3; // assistant response priming overhead
    return total;
  }

  /**
   * Calculates available context window budget for conversation history
   */
  calculateHistoryBudget({
    contextWindow = 128000,
    reservedOutputTokens = 1024,
    systemPromptTokens = 0,
    toolsTokens = 0,
    ragTokens = 0,
    contextVarsTokens = 0,
    currentUserTokens = 0,
  }) {
    const fixedOverhead =
      systemPromptTokens +
      toolsTokens +
      ragTokens +
      contextVarsTokens +
      currentUserTokens +
      reservedOutputTokens;

    const availableForHistory = Math.max(0, contextWindow - fixedOverhead);

    return {
      contextWindow,
      reservedOutputTokens,
      fixedOverhead,
      availableForHistory,
      isOverflown: fixedOverhead > contextWindow,
    };
  }
}

const defaultTokenCounter = new TokenCounter();

module.exports = {
  TokenCounter,
  tokenCounter: defaultTokenCounter,
};
