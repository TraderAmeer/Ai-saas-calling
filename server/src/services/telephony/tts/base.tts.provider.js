/**
 * Base abstract class for Text-To-Speech (TTS) audio synthesis providers
 * Supports streaming audio chunks, speech rate/pitch control, voice selection,
 * and immediate AbortController cancellation upon barge-in/interruption.
 */
class BaseTTSProvider {
  constructor(name) {
    if (this.constructor === BaseTTSProvider) {
      throw new Error('BaseTTSProvider cannot be instantiated directly.');
    }
    this.name = name;
  }

  /**
   * Synthesizes text into streaming audio chunks
   * @param {Object} options
   * @param {string} options.text
   * @param {string} options.voiceId
   * @param {number} options.speed
   * @param {number} options.pitch
   * @param {Function} options.onAudioChunk
   * @param {Function} options.onComplete
   * @param {AbortSignal} options.signal
   */
  async synthesizeStream(options) {
    throw new Error(`synthesizeStream() not implemented for TTS provider ${this.name}`);
  }
}

module.exports = BaseTTSProvider;
