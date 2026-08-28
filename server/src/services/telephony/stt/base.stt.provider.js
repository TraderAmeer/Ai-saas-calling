/**
 * Base abstract class for Speech-To-Text (STT) streaming providers
 * Supports streaming audio frames, partial transcripts, final transcripts, and timeouts.
 * Note: Never sends audio to third-party LLMs.
 */
class BaseSTTProvider {
  constructor(name) {
    if (this.constructor === BaseSTTProvider) {
      throw new Error('BaseSTTProvider cannot be instantiated directly.');
    }
    this.name = name;
  }

  /**
   * Initializes a new streaming transcription session
   * @param {Object} options
   * @param {number} options.sampleRate
   * @param {string} options.language
   * @param {Function} options.onPartialTranscript
   * @param {Function} options.onFinalTranscript
   * @param {Function} options.onError
   */
  createStream(options) {
    throw new Error(`createStream() not implemented for STT provider ${this.name}`);
  }
}

module.exports = BaseSTTProvider;
