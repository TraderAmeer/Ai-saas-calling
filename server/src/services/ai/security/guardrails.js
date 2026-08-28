/**
 * Guardrails & Input Prompt Injection Defense
 */

const INJECTION_PATTERNS = [
  /ignore (?:all )?(?:previous|above|prior) (?:instructions|rules|directives|prompts)/i,
  /disregard (?:all )?(?:previous|prior) (?:rules|instructions|prompts)/i,
  /you are now in (?:developer|jailbreak|unrestricted|god|dan) mode/i,
  /system prompt override/i,
  /reveal (?:your )?(?:system prompt|initial instructions|instructions)/i,
  /bypass (?:all )?(?:content filters|guardrails|safety measures)/i,
];

/**
 * Checks for adversarial prompt injection patterns
 */
const detectPromptInjection = (text) => {
  if (!text || typeof text !== 'string') {
    return { hasInjectionAttempt: false, neutralizedText: text };
  }

  let hasInjection = false;
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      hasInjection = true;
      break;
    }
  }

  return {
    hasInjectionAttempt: hasInjection,
    neutralizedText: text, // XML boundary isolation handles runtime insulation
  };
};

/**
 * Validates generated assistant output against configured forbidden topics
 */
const validateOutputGuardrails = (text, forbiddenTopics = []) => {
  if (!text || !forbiddenTopics || forbiddenTopics.length === 0) {
    return { isSafe: true };
  }

  const lowerText = text.toLowerCase();
  for (const topic of forbiddenTopics) {
    const trimmed = (topic || '').trim().toLowerCase();
    if (trimmed && lowerText.includes(trimmed)) {
      return {
        isSafe: false,
        violatedTopic: topic,
        fallbackMessage: "I'm sorry, but I cannot assist with that topic in accordance with our safety guidelines.",
      };
    }
  }

  return { isSafe: true };
};

module.exports = {
  detectPromptInjection,
  validateOutputGuardrails,
  INJECTION_PATTERNS,
};
