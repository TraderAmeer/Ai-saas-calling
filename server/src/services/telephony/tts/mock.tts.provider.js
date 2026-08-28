const BaseTTSProvider = require('./base.tts.provider');

/**
 * Deterministic Mock TTS Provider for automated tests, CI, and local development.
 */
class MockTTSProvider extends BaseTTSProvider {
  constructor() {
    super('mock');
    this.simulatedError = null;
    this.audioChunkDelayMs = 5;
  }

  setSimulatedError(err) {
    this.simulatedError = err;
  }

  clearSimulation() {
    this.simulatedError = null;
  }

  async synthesizeStream({
    text = '',
    voiceId = 'rachel-neutral',
    speed = 1.0,
    pitch = 0.0,
    onAudioChunk,
    onComplete,
    signal,
  }) {
    if (this.simulatedError) {
      throw this.simulatedError;
    }

    if (!text || text.trim().length === 0) {
      onComplete?.({ characters: 0, audioDurationSeconds: 0 });
      return;
    }

    // Split into simulated audio frames (20ms frames)
    const simulatedFrameCount = Math.min(10, Math.max(2, Math.ceil(text.length / 10)));
    const mockAudioFrame = Buffer.alloc(160, 0x55); // 160 bytes = 20ms @ 8kHz mulaw
    let totalFramesSent = 0;

    for (let i = 0; i < simulatedFrameCount; i++) {
      if (signal?.aborted) {
        return; // Immediate cancellation on barge-in
      }

      if (this.audioChunkDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, this.audioChunkDelayMs));
      }

      if (signal?.aborted) {
        return;
      }

      onAudioChunk?.(mockAudioFrame, i === 0);
      totalFramesSent++;
    }

    onComplete?.({
      characters: text.length,
      audioDurationSeconds: totalFramesSent * 0.02,
      framesCount: totalFramesSent,
    });
  }
}

module.exports = MockTTSProvider;
