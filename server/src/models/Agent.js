const mongoose = require('mongoose');

const agentSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Agent name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    avatar: {
      type: String,
      default: 'bot-1',
      maxlength: 50,
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'draft',
      index: true,
    },
    versionCounter: {
      type: Number,
      default: 0,
    },
    activeVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AgentVersion',
      default: null,
    },
    activeVersionNumber: {
      type: Number,
      default: null,
    },

    // Mutable working draft configuration
    draftConfiguration: {
      llm: {
        primaryModel: { type: String, default: 'vocalis-7b-instruct' },
        modelVersionId: { type: String, default: 'base' },
      },
      identity: {
        role: { type: String, trim: true, maxlength: 100, default: 'Customer Support Representative' },
        companyName: { type: String, trim: true, maxlength: 100, default: '' },
        greeting: { type: String, trim: true, maxlength: 1000, default: 'Hello! How can I help you today?' },
        fallbackGreeting: { type: String, trim: true, maxlength: 1000, default: 'Hello, thanks for calling. How can I help you?' },
      },
      personality: {
        tone: {
          type: String,
          enum: ['friendly', 'professional', 'empathetic', 'formal', 'casual', 'energetic'],
          default: 'friendly',
        },
        formality: { type: Number, min: 0, max: 100, default: 50 },
        empathy: { type: Number, min: 0, max: 100, default: 75 },
        verbosity: { type: Number, min: 0, max: 100, default: 40 },
      },
      instructions: {
        systemPrompt: { type: String, trim: true, maxlength: 10000, default: 'You are a professional AI voice assistant representing the organization.' },
        guardrails: [{ type: String, trim: true, maxlength: 500 }],
        forbiddenTopics: [{ type: String, trim: true, maxlength: 200 }],
        endCallPhrases: [{ type: String, trim: true, maxlength: 200 }],
        fallbackBehavior: { type: String, trim: true, maxlength: 1000, default: "I'm sorry, I didn't quite catch that. Could you please rephrase?" },
      },
      conversation: {
        greetingMode: {
          type: String,
          enum: ['agent_speaks_first', 'wait_for_user'],
          default: 'agent_speaks_first',
        },
        interruptionSensitivity: {
          type: String,
          enum: ['low', 'medium', 'high'],
          default: 'medium',
        },
        silenceTimeoutSeconds: { type: Number, min: 2, max: 20, default: 5 },
        maxDurationMinutes: { type: Number, min: 1, max: 60, default: 15 },
        backgroundNoiseSuppression: { type: Boolean, default: true },
      },
      language: {
        primary: { type: String, default: 'en-US', trim: true },
        supported: [{ type: String, trim: true }],
      },
      voice: {
        voiceId: { type: String, required: true, default: 'rachel-neutral', trim: true },
        provider: { type: String, default: 'default', trim: true },
        language: { type: String, default: 'en-US', trim: true },
        gender: { type: String, enum: ['female', 'male', 'neutral', 'unspecified'], default: 'unspecified' },
        speed: { type: Number, min: 0.5, max: 2.0, default: 1.0 },
        pitch: { type: Number, min: -20, max: 20, default: 0 },
        providerSettings: { type: mongoose.Schema.Types.Mixed, default: {} },
      },
      businessRules: {
        timezone: { type: String, default: 'UTC' },
        businessHoursOnly: { type: Boolean, default: false },
        schedule: {
          monday: { enabled: { type: Boolean, default: true }, start: { type: String, default: '09:00' }, end: { type: String, default: '17:00' } },
          tuesday: { enabled: { type: Boolean, default: true }, start: { type: String, default: '09:00' }, end: { type: String, default: '17:00' } },
          wednesday: { enabled: { type: Boolean, default: true }, start: { type: String, default: '09:00' }, end: { type: String, default: '17:00' } },
          thursday: { enabled: { type: Boolean, default: true }, start: { type: String, default: '09:00' }, end: { type: String, default: '17:00' } },
          friday: { enabled: { type: Boolean, default: true }, start: { type: String, default: '09:00' }, end: { type: String, default: '17:00' } },
          saturday: { enabled: { type: Boolean, default: false }, start: { type: String, default: '09:00' }, end: { type: String, default: '17:00' } },
          sunday: { enabled: { type: Boolean, default: false }, start: { type: String, default: '09:00' }, end: { type: String, default: '17:00' } },
        },
        afterHoursMessage: { type: String, default: 'Our office is currently closed. Please call back during normal business hours.' },
      },
      transferRules: {
        enabled: { type: Boolean, default: false },
        transferPhoneNumber: { type: String, default: '', trim: true },
        transferType: { type: String, enum: ['cold', 'warm'], default: 'cold' },
        triggerPhrases: [{ type: String, trim: true }],
        handoffMessage: { type: String, default: 'Please hold while I transfer your call to a representative.' },
      },
      tools: [
        {
          toolId: { type: String, required: true },
          name: { type: String, required: true, trim: true },
          description: { type: String, required: true, trim: true, maxlength: 1000 },
          endpointUrl: { type: String, default: '', trim: true },
          method: { type: String, enum: ['GET', 'POST', 'PUT'], default: 'POST' },
          parametersSchema: { type: mongoose.Schema.Types.Mixed, default: {} },
          enabled: { type: Boolean, default: true },
        },
      ],
      knowledgeBaseIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'KnowledgeBase' }],
    },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

// Indexes
agentSchema.index({ organizationId: 1, status: 1 });
agentSchema.index({ organizationId: 1, name: 1 });
agentSchema.index({ organizationId: 1, createdAt: -1 });

module.exports = mongoose.model('Agent', agentSchema);
