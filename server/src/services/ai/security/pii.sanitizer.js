/**
 * Layered PII Sanitizer & Redaction Service
 * Implements context-specific policies across Database, LLM Payloads, Logs, and Traces.
 */

// Regex patterns
const CREDIT_CARD_REGEX = /\b(?:\d{4}[ -]?){3}\d{4}\b/g;
const SSN_REGEX = /\b\d{3}[ -]?\d{2}[ -]?\d{4}\b/g;
const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;

/**
 * Validates candidate number with Luhn algorithm
 */
const passesLuhnCheck = (numStr) => {
  const digits = numStr.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;

  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits.charAt(i), 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
};

/**
 * Sanitizes input text before transmitting payload to external LLM provider
 */
const sanitizeForLLMPayload = (text) => {
  if (!text || typeof text !== 'string') return text;

  let sanitized = text;

  // Redact Credit Cards that satisfy Luhn validation
  sanitized = sanitized.replace(CREDIT_CARD_REGEX, (match) => {
    return passesLuhnCheck(match) ? '[REDACTED_PAYMENT_INFO]' : match;
  });

  // Redact Social Security Numbers
  sanitized = sanitized.replace(SSN_REGEX, '[REDACTED_SSN]');

  return sanitized;
};

/**
 * Masks sensitive values before persisting in Database
 */
const sanitizeForDatabaseStorage = (text) => {
  if (!text || typeof text !== 'string') return text;

  let masked = text;

  // Mask Credit Cards to last 4 digits
  masked = masked.replace(CREDIT_CARD_REGEX, (match) => {
    if (!passesLuhnCheck(match)) return match;
    const digits = match.replace(/\D/g, '');
    const last4 = digits.slice(-4);
    return `****-****-****-${last4}`;
  });

  // Mask SSNs to last 4 digits
  masked = masked.replace(SSN_REGEX, (match) => {
    const digits = match.replace(/\D/g, '');
    const last4 = digits.slice(-4);
    return `***-**-${last4}`;
  });

  return masked;
};

/**
 * Sanitizes objects before writing to structured logger
 */
const sanitizeForLogs = (data) => {
  if (!data) return data;
  if (typeof data !== 'object') return data;

  const SENSITIVE_KEYS = new Set([
    'password',
    'apikey',
    'api_key',
    'secret',
    'token',
    'refreshtoken',
    'accesstoken',
    'authorization',
    'creditcard',
    'cardnumber',
    'ssn',
    'cvv',
  ]);

  if (Array.isArray(data)) {
    return data.map((item) => sanitizeForLogs(item));
  }

  const cleaned = {};
  for (const [key, value] of Object.entries(data)) {
    const lowerKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (SENSITIVE_KEYS.has(lowerKey)) {
      cleaned[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      cleaned[key] = sanitizeForLogs(value);
    } else if (typeof value === 'string') {
      cleaned[key] = sanitizeForLLMPayload(value);
    } else {
      cleaned[key] = value;
    }
  }

  return cleaned;
};

/**
 * Sanitizes execution trace spans for frontend viewing
 */
const sanitizeForTraces = (trace) => {
  if (!trace) return trace;
  return sanitizeForLogs(trace);
};

module.exports = {
  sanitizeForLLMPayload,
  sanitizeForDatabaseStorage,
  sanitizeForLogs,
  sanitizeForTraces,
  passesLuhnCheck,
};
