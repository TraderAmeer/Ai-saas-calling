const ConversationMessage = require('../../../models/ConversationMessage');
const { tokenCounter } = require('../resilience/token.counter');

/**
 * Memory & Context Window Manager
 * Implements token-budgeted sliding window history retention.
 */
class MemoryManager {
  /**
   * Loads and trims conversation history to strictly fit within the history token budget
   */
  async loadHistoryWithBudget({
    organizationId,
    sessionId,
    historyBudgetTokens = 4000,
    maxMessages = 40,
  }) {
    // 1. Fetch recent messages ordered by sequenceNumber ascending
    const allMessages = await ConversationMessage.find({
      organizationId,
      sessionId,
    })
      .sort({ sequenceNumber: -1 })
      .limit(maxMessages)
      .lean();

    // Reverse to chronological order
    const chronological = allMessages.reverse();

    if (chronological.length === 0) {
      return { messages: [], prunedCount: 0, totalHistoryTokens: 0 };
    }

    // 2. Compute token counts and slide from newest back to oldest
    const selected = [];
    let currentTokens = 0;
    let prunedCount = 0;

    for (let i = chronological.length - 1; i >= 0; i--) {
      const msg = chronological[i];
      const msgTokens =
        msg.tokenUsage?.totalTokens ||
        tokenCounter.countTokens(msg.content) + (msg.toolCalls?.length ? 50 : 0);

      if (currentTokens + msgTokens <= historyBudgetTokens) {
        selected.unshift(msg);
        currentTokens += msgTokens;
      } else {
        prunedCount += 1;
      }
    }

    // 3. Ensure tool chains are not orphaned (if first message is a tool response, discard it or include parent)
    while (selected.length > 0 && selected[0].role === 'tool') {
      selected.shift();
      prunedCount += 1;
    }

    return {
      messages: selected,
      prunedCount,
      totalHistoryTokens: currentTokens,
    };
  }
}

const memoryManagerInstance = new MemoryManager();

module.exports = {
  MemoryManager,
  memoryManager: memoryManagerInstance,
};
