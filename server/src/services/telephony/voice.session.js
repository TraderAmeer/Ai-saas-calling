const { EventEmitter } = require('events');
const CallSession = require('../../models/CallSession');
const CallEvent = require('../../models/CallEvent');
const { getSTTProvider } = require('./stt');
const { getTTSProvider } = require('./tts');
const { orchestratorService } = require('../ai/orchestrator.service');
const logger = require('../../utils/logger');

// Voice Turn States
const TURN_STATES = {
  IDLE: 'IDLE',
  LISTENING: 'LISTENING',
  TRANSCRIBING: 'TRANSCRIBING',
  THINKING: 'THINKING',
  TOOL_EXECUTION: 'TOOL_EXECUTION',
  SYNTHESIZING: 'SYNTHESIZING',
  SPEAKING: 'SPEAKING',
  INTERRUPTED: 'INTERRUPTED',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
};

/**
 * VoiceSession coordinates a real-time conversational voice call.
 * Coordinates STT -> Phase 5 AI Orchestrator -> TTS with instant barge-in interruption.
 */
class VoiceSession extends EventEmitter {
  constructor({
    callSessionId,
    organizationId,
    agent,
    agentVersion,
    conversationSessionId,
    sttProviderName = 'mock',
    ttsProviderName = 'mock',
  }) {
    super();
    this.callSessionId = callSessionId;
    this.organizationId = organizationId;
    this.agent = agent;
    this.agentVersion = agentVersion;
    this.conversationSessionId = conversationSessionId;

    this.sttProvider = getSTTProvider(sttProviderName);
    this.ttsProvider = getTTSProvider(ttsProviderName);

    this.turnState = TURN_STATES.IDLE;
    this.eventSequence = 0;
    this.activeTtsAbortController = null;
    this.sttStream = null;

    // Metrics
    this.metrics = {
      turnCount: 0,
      interruptionsCount: 0,
      sttSeconds: 0,
      ttsCharacters: 0,
      telephonySeconds: 0,
      latency: {
        avgSttMs: 0,
        avgLlmMs: 0,
        avgTtsMs: 0,
        firstAudioByteMs: 0,
      },
    };

    this.isTerminated = false;
  }

  /**
   * Records an ordered CallEvent
   */
  async recordEvent(eventType, payload = {}, latencyMs = null) {
    this.eventSequence++;
    try {
      await CallEvent.create({
        organizationId: this.organizationId,
        callSessionId: this.callSessionId,
        sequenceNumber: this.eventSequence,
        eventType,
        payload,
        latencyMs,
      });
      this.emit('call_event', { eventType, payload, sequenceNumber: this.eventSequence });
    } catch (err) {
      logger.warn(`Failed to persist CallEvent ${eventType}: ${err.message}`);
    }
  }

  /**
   * Transitions turn state
   */
  setTurnState(newState) {
    const oldState = this.turnState;
    this.turnState = newState;
    this.emit('state_change', { from: oldState, to: newState });
  }

  /**
   * Starts the voice session
   */
  async start({ sendGreeting = true } = {}) {
    this.setTurnState(TURN_STATES.LISTENING);
    await this.recordEvent('media.connected', { timestamp: new Date() });

    // Initialize STT streaming listener
    this.initSTT();

    // Speak initial greeting if configured
    const greeting = this.agentVersion?.configurationSnapshot?.identity?.greeting;
    if (sendGreeting && greeting) {
      await this.speak(greeting);
    }
  }

  /**
   * Initializes STT Stream
   */
  initSTT() {
    this.sttStream = this.sttProvider.createStream({
      sampleRate: 8000,
      language: this.agentVersion?.configurationSnapshot?.language?.primary || 'en',
      onPartialTranscript: (partial) => {
        if (this.isTerminated) return;
        this.handlePartialTranscript(partial);
      },
      onFinalTranscript: async (final) => {
        if (this.isTerminated) return;
        await this.handleFinalTranscript(final);
      },
      onError: (err) => {
        logger.error(`STT Stream Error: ${err.message}`);
        this.recordEvent('speech.started', { error: err.message });
      },
    });
  }

  /**
   * Ingests real-time incoming audio frames from caller
   */
  handleIncomingAudio(chunk) {
    if (this.isTerminated) return;

    // Check for barge-in: If AI is currently speaking or synthesizing and caller speaks
    if (this.turnState === TURN_STATES.SPEAKING || this.turnState === TURN_STATES.SYNTHESIZING) {
      this.handleBargeIn();
    }

    if (this.sttStream) {
      this.sttStream.sendAudioChunk(chunk);
    }
  }

  /**
   * Handles caller barge-in / interruption
   */
  handleBargeIn() {
    if (this.activeTtsAbortController) {
      this.activeTtsAbortController.abort();
      this.activeTtsAbortController = null;
    }

    this.metrics.interruptionsCount++;
    this.setTurnState(TURN_STATES.INTERRUPTED);
    this.recordEvent('speech.interrupted', { timestamp: new Date() });
    this.emit('clear_audio_buffer');

    this.setTurnState(TURN_STATES.LISTENING);
  }

  /**
   * Handles partial transcript update
   */
  handlePartialTranscript(partial) {
    this.setTurnState(TURN_STATES.TRANSCRIBING);
    this.recordEvent('transcript.partial', { text: partial.text, confidence: partial.confidence });
    this.emit('transcript_partial', partial);
  }

  /**
   * Handles final transcript and delegates turn to Phase 5 AI Orchestrator
   */
  async handleFinalTranscript(finalTranscript) {
    const text = finalTranscript.text?.trim();
    if (!text) {
      this.setTurnState(TURN_STATES.LISTENING);
      return;
    }

    this.metrics.sttSeconds += finalTranscript.durationSeconds || 1;
    await this.recordEvent('transcript.final', { text, confidence: finalTranscript.confidence });
    this.emit('transcript_final', { text });

    // Step to THINKING and invoke Phase 5 AI Orchestrator
    this.setTurnState(TURN_STATES.THINKING);
    const llmStartTime = Date.now();
    await this.recordEvent('ai.thinking', { userMessage: text });

    try {
      const turnResult = await orchestratorService.processTurn({
        organizationId: this.organizationId,
        sessionId: this.conversationSessionId,
        userMessage: text,
      });

      const llmDurationMs = Date.now() - llmStartTime;
      this.metrics.latency.avgLlmMs = (this.metrics.latency.avgLlmMs + llmDurationMs) / 2;
      this.metrics.turnCount++;

      const assistantText = turnResult.assistantMessage?.content || '';
      await this.recordEvent('ai.response', {
        response: assistantText,
        toolCalls: turnResult.assistantMessage?.toolCalls || [],
        citations: turnResult.assistantMessage?.retrievedCitations || [],
      }, llmDurationMs);

      // Speak assistant response
      await this.speak(assistantText);
    } catch (err) {
      logger.error(`AI Orchestration Turn Failed: ${err.message}`);
      await this.recordEvent('call.failed', { error: err.message });
      this.setTurnState(TURN_STATES.FAILED);
      // Speak fallback
      const fallback = 'I apologize, but I am having trouble processing your request right now.';
      await this.speak(fallback);
    }
  }

  /**
   * Synthesizes and streams speech audio to caller
   */
  async speak(text) {
    if (!text || text.trim().length === 0 || this.isTerminated) {
      this.setTurnState(TURN_STATES.LISTENING);
      return;
    }

    this.setTurnState(TURN_STATES.SYNTHESIZING);
    this.activeTtsAbortController = new AbortController();
    const { signal } = this.activeTtsAbortController;

    const ttsStartTime = Date.now();
    let firstAudioSent = false;

    const voiceConfig = this.agentVersion?.configurationSnapshot?.voice || {};

    await this.recordEvent('tts.started', { text, voiceId: voiceConfig.voiceId || 'rachel-neutral' });

    try {
      await this.ttsProvider.synthesizeStream({
        text,
        voiceId: voiceConfig.voiceId || 'rachel-neutral',
        speed: voiceConfig.speed || 1.0,
        pitch: voiceConfig.pitch || 0.0,
        signal,
        onAudioChunk: (chunk, isFirst) => {
          if (signal.aborted || this.isTerminated) return;

          if (isFirst) {
            firstAudioSent = true;
            const firstAudioLatency = Date.now() - ttsStartTime;
            this.metrics.latency.firstAudioByteMs = firstAudioLatency;
            this.setTurnState(TURN_STATES.SPEAKING);
            this.recordEvent('tts.first_audio', {}, firstAudioLatency);
          }

          this.emit('audio_out', chunk);
        },
        onComplete: (meta) => {
          if (!signal.aborted) {
            this.metrics.ttsCharacters += meta.characters || text.length;
            this.recordEvent('tts.completed', { durationSeconds: meta.audioDurationSeconds });
            this.setTurnState(TURN_STATES.LISTENING);
          }
        },
      });
    } catch (err) {
      if (!signal.aborted) {
        logger.error(`TTS Synthesis Error: ${err.message}`);
        this.setTurnState(TURN_STATES.LISTENING);
      }
    } finally {
      this.activeTtsAbortController = null;
    }
  }

  /**
   * Finalizes and terminates the voice session
   */
  async terminate(reason = 'normal_clearing') {
    if (this.isTerminated) return;
    this.isTerminated = true;

    if (this.activeTtsAbortController) {
      this.activeTtsAbortController.abort();
      this.activeTtsAbortController = null;
    }

    if (this.sttStream) {
      this.sttStream.closeStream();
    }

    this.setTurnState(TURN_STATES.COMPLETED);
    await this.recordEvent('call.completed', { reason, metrics: this.metrics });
    this.emit('terminated', { reason, metrics: this.metrics });
  }
}

module.exports = {
  VoiceSession,
  TURN_STATES,
};
