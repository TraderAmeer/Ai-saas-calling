const MockSTTProvider = require('./mock.stt.provider');
const LocalWhisperSTTAdapter = require('./whisper.stt.provider');

const sttProviders = {
  mock: new MockSTTProvider(),
  whisper: new LocalWhisperSTTAdapter(),
};

const getSTTProvider = (providerName) => {
  const name = providerName || process.env.STT_PROVIDER || 'mock';
  const provider = sttProviders[name];
  if (!provider) {
    throw new Error(`Unsupported STT provider "${name}". Available: ${Object.keys(sttProviders).join(', ')}`);
  }
  return provider;
};

module.exports = {
  sttProviders,
  getSTTProvider,
};
