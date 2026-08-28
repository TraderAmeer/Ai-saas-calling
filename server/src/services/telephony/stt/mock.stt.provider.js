const BaseSTTProvider = require('./base.stt.provider');

/**
 * Deterministic Mock STT Provider for unit/integration tests and CI.
 */
class MockSTTProvider extends BaseSTTProvider {
  constructor() {
    super('mock');
    this.simulatedTranscripts = [];
    this.simulatedError = null;
  }

  setSimulatedTranscript(text) {
    this.simulatedTranscripts = Array.isArray(text) ? text : [text];
  }

  setSimulatedError(err) {
    this.simulatedError = err;
  }

  clearSimulation() {
    this.simulatedTranscripts = [];
    this.simulatedError = null;
  }

  createStream({ sampleRate = 8000, language = 'en', onPartialTranscript, onFinalTranscript, onError }) {
    let closed = false;
    let buffer = [];
    const simError = this.simulatedError;

    return {
      sendAudioChunk: (chunk) => {
        if (closed) return;
        buffer.push(chunk);

        if (simError) {
          onError?.(simError);
          return;
        }

        const currentText = this.simulatedTranscripts[0] || 'Hello, I would like to check my appointment status.';

        // Emit partial transcript
        if (onPartialTranscript && currentText.length > 5) {
          const partial = currentText.slice(0, Math.min(15, currentText.length));
          onPartialTranscript({ text: partial, isFinal: false, confidence: 0.85 });
        }
      },
      closeStream: async () => {
        if (closed) return;
        closed = true;

        if (simError) {
          onError?.(simError);
          return;
        }

        const simulatedText = this.simulatedTranscripts.shift() || 'Hello, I would like to check my appointment status.';

        if (onFinalTranscript) {
          await onFinalTranscript({
            text: simulatedText,
            isFinal: true,
            confidence: 0.98,
            durationSeconds: Math.max(1, buffer.length * 0.02),
          });
        }
      },
    };
  }
}

module.exports = MockSTTProvider;
