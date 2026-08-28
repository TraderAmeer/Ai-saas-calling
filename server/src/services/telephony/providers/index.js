const MockTelephonyProvider = require('./mock.telephony.provider');
const TwilioTelephonyProvider = require('./twilio.telephony.provider');

const telephonyProviders = {
  mock: new MockTelephonyProvider(),
  twilio: new TwilioTelephonyProvider(),
};

/**
 * Resolves the configured telephony provider
 */
const getTelephonyProvider = (providerName) => {
  const defaultProvider = process.env.NODE_ENV === 'test' ? 'mock' : (process.env.TELEPHONY_PROVIDER || 'mock');
  const name = providerName || defaultProvider;
  const provider = telephonyProviders[name];
  if (!provider) {
    throw new Error(`Unsupported telephony provider "${name}". Available: ${Object.keys(telephonyProviders).join(', ')}`);
  }
  return provider;
};

module.exports = {
  telephonyProviders,
  getTelephonyProvider,
};
