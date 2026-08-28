const BaseTTSProvider = require('./base.tts.provider');

/**
 * Local Piper TTS Provider Adapter
 * Connects to local self-hosted Piper TTS streaming server.
 * Completely platform-owned and vendor-neutral.
 */
class LocalPiperTTSAdapter extends BaseTTSProvider {
  constructor({ endpoint } = {}) {
    super('piper');
    this.endpoint = endpoint || process.env.LOCAL_PIPER_ENDPOINT || 'http://localhost:5000/api/tts';
  }

  async synthesizeStream({
    text = '',
    voiceId = 'en_US-lessac-medium',
    speed = 1.0,
    pitch = 0.0,
    onAudioChunk,
    onComplete,
    signal,
  }) {
    if (!text || text.trim().length === 0) {
      onComplete?.({ characters: 0, audioDurationSeconds: 0 });
      return;
    }

    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        voice: voiceId,
        length_scale: 1.0 / speed,
      }),
      signal,
    });

    if (!response.ok) {
      throw new Error(`Local Piper TTS synthesis failed with status ${response.status}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      const buffer = await response.arrayBuffer();
      if (!signal?.aborted) {
        onAudioChunk?.(Buffer.from(buffer), true);
        onComplete?.({ characters: text.length, audioDurationSeconds: buffer.byteLength / 16000 });
      }
      return;
    }

    let isFirstChunk = true;
    let totalBytes = 0;

    try {
      while (true) {
        if (signal?.aborted) {
          await reader.cancel().catch(() => {});
          break;
        }

        const { done, value } = await reader.read();
        if (done) break;

        totalBytes += value.length;
        onAudioChunk?.(Buffer.from(value), isFirstChunk);
        isFirstChunk = false;
      }
    } finally {
      reader.releaseLock();
    }

    if (!signal?.aborted) {
      onComplete?.({
        characters: text.length,
        audioDurationSeconds: totalBytes / 16000,
      });
    }
  }
}

module.exports = LocalPiperTTSAdapter;
