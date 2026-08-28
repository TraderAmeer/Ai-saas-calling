const mongoose = require('mongoose');

const phoneNumberSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization ID is required'],
      index: true,
    },
    phoneNumber: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    countryCode: {
      type: String,
      required: [true, 'Country code is required'],
      uppercase: true,
      trim: true,
      default: 'US',
    },
    provider: {
      type: String,
      required: true,
      enum: ['mock', 'twilio', 'telnyx', 'generic_sip'],
      default: 'mock',
    },
    providerNumberId: {
      type: String,
      required: true,
      trim: true,
    },
    numberType: {
      type: String,
      enum: ['local', 'toll_free', 'mobile', 'national'],
      default: 'local',
    },
    capabilities: {
      voice: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
      mms: { type: Boolean, default: false },
    },
    status: {
      type: String,
      enum: ['available', 'assigned', 'suspended', 'released'],
      default: 'available',
      index: true,
    },
    assignedAgentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Agent',
      default: null,
      index: true,
    },
    configuration: {
      inboundWebhookUrl: { type: String, default: null },
      recordCalls: { type: Boolean, default: false },
      whisperMessage: { type: String, default: null },
      fallbackNumber: { type: String, default: null },
      voiceSettingsOverride: {
        voiceId: { type: String, default: null },
        speed: { type: Number, default: 1.0 },
        pitch: { type: Number, default: 0.0 },
      },
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
// 1. Tenant lookup index
phoneNumberSchema.index({ organizationId: 1, status: 1 });
// 2. Globally unique phone number mapping
phoneNumberSchema.index({ phoneNumber: 1 }, { unique: true });
// 3. Provider mapping index
phoneNumberSchema.index({ provider: 1, providerNumberId: 1 });

module.exports = mongoose.model('PhoneNumber', phoneNumberSchema);
