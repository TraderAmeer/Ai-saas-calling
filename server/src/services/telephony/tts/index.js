const MockTTSProvider = require('./mock.tts.provider');
const LocalPiperTTSAdapter = require('./piper.tts.provider');

const ttsProviders = {
  mock: new MockTTSProvider(),
  piper: new LocalPiperTTSAdapter(),
};

const getTTSProvider = (providerName) => {
  const name = providerName || process.env.TTS_PROVIDER || 'mock';
  const provider = ttsProviders[name];
  if (!provider) {
    throw new Error(`Unsupported TTS provider "${name}". Available: ${Object.keys(ttsProviders).join(', ')}`);
  }
  return provider;
};

module.exports = {
  ttsProviders,
  getTTSProvider,
};
