const logger = require('../../../utils/logger');

/**
 * Dual-Scoped Circuit Breaker
 * Protects platform against cascading provider failures with isolated tenant and platform scopes.
 */
class CircuitBreaker {
  constructor({ failureThreshold = 5, recoveryTimeoutMs = 30000, windowMs = 60000 } = {}) {
    this.failureThreshold = failureThreshold;
    this.recoveryTimeoutMs = recoveryTimeoutMs;
    this.windowMs = windowMs;
    this.states = new Map(); // scopeKey -> { state, failureCount, lastFailureTime, nextProbeTime }
  }

  getScopeKey({ organizationId, provider, model, isTenantScoped = false }) {
    if (isTenantScoped && organizationId) {
      return `tenant:${organizationId}:${provider}`;
    }
    return `platform:${provider}:${model || 'default'}`;
  }

  canExecute(scopeKey) {
    const entry = this.states.get(scopeKey);
    if (!entry) return true;

    const now = Date.now();

    if (entry.state === 'OPEN') {
      if (now >= entry.nextProbeTime) {
        // Transition to HALF_OPEN to test if provider has recovered
        entry.state = 'HALF_OPEN';
        logger.info(`[CircuitBreaker] ${scopeKey} transitioned to HALF_OPEN probe state`);
        return true;
      }
      return false;
    }

    return true;
  }

  recordSuccess(scopeKey) {
    const entry = this.states.get(scopeKey);
    if (!entry) return;

    if (entry.state === 'HALF_OPEN') {
      logger.info(`[CircuitBreaker] ${scopeKey} recovered successfully, transitioning to CLOSED`);
      this.states.delete(scopeKey);
    } else if (entry.state === 'CLOSED') {
      entry.failureCount = Math.max(0, entry.failureCount - 1);
    }
  }

  recordFailure(scopeKey, error = null) {
    const now = Date.now();
    let entry = this.states.get(scopeKey);

    if (!entry) {
      entry = {
        state: 'CLOSED',
        failureCount: 0,
        lastFailureTime: now,
        nextProbeTime: 0,
      };
      this.states.set(scopeKey, entry);
    }

    // Reset failure counter if outside the sliding window
    if (now - entry.lastFailureTime > this.windowMs) {
      entry.failureCount = 0;
    }

    entry.lastFailureTime = now;
    entry.failureCount += 1;

    if (entry.state === 'HALF_OPEN' || entry.failureCount >= this.failureThreshold) {
      entry.state = 'OPEN';
      entry.nextProbeTime = now + this.recoveryTimeoutMs;
      logger.warn(
        `[CircuitBreaker] ${scopeKey} TRIPPED to OPEN state (${entry.failureCount} failures). Cooldown: ${this.recoveryTimeoutMs}ms. Error: ${error?.message}`
      );
    }
  }

  reset(scopeKey) {
    if (scopeKey) {
      this.states.delete(scopeKey);
    } else {
      this.states.clear();
    }
  }

  getState(scopeKey) {
    return this.states.get(scopeKey)?.state || 'CLOSED';
  }
}

const circuitBreakerInstance = new CircuitBreaker();

module.exports = {
  CircuitBreaker,
  circuitBreaker: circuitBreakerInstance,
};
