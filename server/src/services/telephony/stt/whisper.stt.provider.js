const BaseSTTProvider = require('./base.stt.provider');

/**
 * Local Whisper STT Provider Adapter
 * Connects to self-hosted faster-whisper or whisper.cpp streaming instances.
 * Keeps all speech recognition 100% on platform-controlled infrastructure.
 */
class LocalWhisperSTTAdapter extends BaseSTTProvider {
  constructor({ endpoint, apiKey } = {}) {
    super('whisper');
    this.endpoint = endpoint || process.env.LOCAL_WHISPER_ENDPOINT || 'http://localhost:8080/v1/audio/transcriptions';
    this.apiKey = apiKey || process.env.LOCAL_WHISPER_KEY;
  }

  createStream({ sampleRate = 16000, language = 'en', onPartialTranscript, onFinalTranscript, onError }) {
    let audioChunks = [];
    let isClosed = false;

    return {
      sendAudioChunk: (chunk) => {
        if (isClosed || !chunk) return;
        audioChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      },
      closeStream: async () => {
        if (isClosed) return;
        isClosed = true;

        if (audioChunks.length === 0) {
          onFinalTranscript?.({ text: '', isFinal: true, confidence: 1.0 });
          return;
        }

        try {
          const totalBuffer = Buffer.concat(audioChunks);
          const durationSeconds = totalBuffer.length / (sampleRate * 2); // 16-bit PCM

          // Dispatch to local whisper daemon
          const formData = new FormData();
          const blob = new Blob([totalBuffer], { type: 'audio/raw' });
          formData.append('file', blob, 'audio.raw');
          formData.append('language', language);
          formData.append('response_format', 'json');

          const response = await fetch(this.endpoint, {
            method: 'POST',
            headers: this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {},
            body: formData,
          });

          if (!response.ok) {
            throw new Error(`Local Whisper STT request failed with status ${response.status}`);
          }

          const data = await response.json();
          onFinalTranscript?.({
            text: data.text || '',
            isFinal: true,
            confidence: 0.95,
            durationSeconds,
          });
        } catch (err) {
          onError?.(err);
        }
      },
    };
  }
}

module.exports = LocalWhisperSTTAdapter;
