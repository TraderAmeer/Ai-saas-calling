const PhoneNumber = require('../../models/PhoneNumber');
const CallSession = require('../../models/CallSession');
const CallEvent = require('../../models/CallEvent');
const Agent = require('../../models/Agent');
const AgentVersion = require('../../models/AgentVersion');
const ConversationSession = require('../../models/ConversationSession');
const { getTelephonyProvider } = require('./providers');
const { VoiceSession } = require('./voice.session');
const { orchestratorService } = require('../ai/orchestrator.service');
const AppError = require('../../utils/AppError');
const logger = require('../../utils/logger');

// Global active voice sessions cache
const activeVoiceSessions = new Map();

// Standard E.164 phone regex
const E164_REGEX = /^\+[1-9]\d{1,14}$/;

/**
 * Normalizes phone numbers to standard E.164 string format
 */
const normalizeE164 = (number) => {
  if (!number) return '';
  let cleaned = number.trim().replace(/[\s\(\)\-\.]/g, '');
  if (!cleaned.startsWith('+')) {
    cleaned = `+${cleaned}`;
  }
  if (!E164_REGEX.test(cleaned)) {
    throw new AppError(`Invalid phone number "${number}". Must be in valid E.164 format (e.g. +12025550199)`, 400, 'INVALID_PHONE_NUMBER');
  }
  return cleaned;
};

// Telephony cost constants (in USD Cents)
const TELEPHONY_RATES = {
  PSTN_MINUTE_CENTS: 1.5, // 1.5 cents per minute
  STT_MINUTE_CENTS: 0.8,  // 0.8 cents per minute
  TTS_1K_CHARS_CENTS: 1.0, // 1.0 cents per 1k characters
};

class TelephonyService {
  /**
   * Lists organization phone numbers with pagination
   */
  async listNumbers({ organizationId, search, status, page = 1, limit = 20 }) {
    const query = { organizationId };
    if (status) query.status = status;
    if (search) {
      query.phoneNumber = { $regex: search.trim(), $options: 'i' };
    }

    const total = await PhoneNumber.countDocuments(query);
    const numbers = await PhoneNumber.find(query)
      .populate('assignedAgentId', 'name status activeVersionNumber')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    return {
      numbers,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Searches available phone numbers for provisioning
   */
  async searchAvailableNumbers({ countryCode = 'US', numberType = 'local', pattern = '', providerName }) {
    const provider = getTelephonyProvider(providerName);
    return provider.listAvailableNumbers({ countryCode, numberType, pattern });
  }

  /**
   * Provisions and assigns a phone number
   */
  async provisionNumber({ organizationId, phoneNumber, countryCode = 'US', assignedAgentId = null, configuration = {} }) {
    const cleanNumber = normalizeE164(phoneNumber);

    // Ensure not already provisioned
    const existing = await PhoneNumber.findOne({ phoneNumber: cleanNumber });
    if (existing) {
      throw new AppError(`Phone number "${cleanNumber}" is already in use`, 409, 'PHONE_NUMBER_EXISTS');
    }

    // Verify agent if supplied
    if (assignedAgentId) {
      const agent = await Agent.findOne({ _id: assignedAgentId, organizationId });
      if (!agent) {
        throw new AppError('Assigned agent not found', 404, 'AGENT_NOT_FOUND');
      }
    }

    const provider = getTelephonyProvider();
    const purchased = await provider.purchaseNumber({
      phoneNumber: cleanNumber,
      configuration,
    });

    const doc = await PhoneNumber.create({
      organizationId,
      phoneNumber: cleanNumber,
      countryCode: countryCode.toUpperCase(),
      provider: provider.name,
      providerNumberId: purchased.providerNumberId,
      capabilities: purchased.capabilities || { voice: true, sms: false, mms: false },
      status: assignedAgentId ? 'assigned' : 'available',
      assignedAgentId: assignedAgentId || null,
      configuration,
    });

    return doc;
  }

  /**
   * Updates phone number configuration or agent assignment
   */
  async updateNumber({ organizationId, id, assignedAgentId, configuration, status }) {
    const doc = await PhoneNumber.findOne({ _id: id, organizationId });
    if (!doc) {
      throw new AppError('Phone number not found', 404, 'PHONE_NUMBER_NOT_FOUND');
    }

    if (assignedAgentId !== undefined) {
      if (assignedAgentId) {
        const agent = await Agent.findOne({ _id: assignedAgentId, organizationId });
        if (!agent) {
          throw new AppError('Assigned agent not found', 404, 'AGENT_NOT_FOUND');
        }
        doc.assignedAgentId = agent._id;
        doc.status = 'assigned';
      } else {
        doc.assignedAgentId = null;
        doc.status = 'available';
      }
    }

    if (configuration) {
      doc.configuration = { ...doc.configuration.toObject(), ...configuration };
    }

    if (status && ['available', 'assigned', 'suspended'].includes(status)) {
      doc.status = status;
    }

    await doc.save();
    return doc;
  }

  /**
   * Releases a phone number
   */
  async releaseNumber({ organizationId, id }) {
    const doc = await PhoneNumber.findOne({ _id: id, organizationId });
    if (!doc) {
      throw new AppError('Phone number not found', 404, 'PHONE_NUMBER_NOT_FOUND');
    }

    const provider = getTelephonyProvider(doc.provider);
    await provider.releaseNumber({ providerNumberId: doc.providerNumberId });

    doc.status = 'released';
    doc.assignedAgentId = null;
    await doc.save();

    return { success: true, message: 'Phone number released successfully' };
  }

  /**
   * Initiates an outbound PSTN call
   */
  async initiateOutboundCall({
    organizationId,
    userId,
    agentId,
    fromNumberId,
    toNumber,
    contextVariables = {},
    idempotencyKey = null,
  }) {
    // 1. Idempotency Deduplication Check
    if (idempotencyKey) {
      const existingCall = await CallSession.findOne({ organizationId, idempotencyKey });
      if (existingCall) {
        return { call: existingCall, idempotencyHit: true };
      }
    }

    const cleanToNumber = normalizeE164(toNumber);

    // 2. Validate From Number owned by Tenant
    const fromDoc = await PhoneNumber.findOne({ _id: fromNumberId, organizationId, status: { $ne: 'released' } });
    if (!fromDoc) {
      throw new AppError('Originating phone number not found or not owned by organization', 404, 'FROM_NUMBER_NOT_FOUND');
    }

    // 3. Resolve Assigned Agent & Published AgentVersion
    const agent = await Agent.findOne({ _id: agentId, organizationId, status: { $ne: 'archived' } });
    if (!agent) {
      throw new AppError('Target AI agent not found or archived', 404, 'AGENT_NOT_FOUND');
    }

    if (!agent.activeVersionId) {
      throw new AppError('Agent has no active published version. Only published agents can make calls.', 400, 'NO_ACTIVE_VERSION');
    }

    const agentVersion = await AgentVersion.findOne({ _id: agent.activeVersionId, organizationId });
    if (!agentVersion) {
      throw new AppError('Active AgentVersion record missing', 500, 'VERSION_NOT_FOUND');
    }

    // 4. Create Underlying ConversationSession
    const conversationRes = await orchestratorService.startSession({
      organizationId,
      userId,
      agentId: agent._id.toString(),
      channel: 'telephony_future',
      contextVariables,
    });

    const conversationSession = conversationRes.session;

    // 5. Invoke Telephony Provider to Dial PSTN
    const provider = getTelephonyProvider(fromDoc.provider);
    const providerCall = await provider.createCall({
      from: fromDoc.phoneNumber,
      to: cleanToNumber,
      webhookUrl: `${process.env.APP_URL || 'https://api.vocalis-ai.com'}/api/v1/telephony/webhooks/${provider.name}/inbound`,
      statusCallbackUrl: `${process.env.APP_URL || 'https://api.vocalis-ai.com'}/api/v1/telephony/webhooks/${provider.name}/status`,
      metadata: { organizationId: organizationId.toString(), agentId: agent._id.toString() },
    });

    // 6. Persist CallSession in Database
    const callSession = await CallSession.create({
      organizationId,
      agentId: agent._id,
      agentVersionId: agentVersion._id,
      conversationSessionId: conversationSession._id,
      telephonyProvider: provider.name,
      providerCallId: providerCall.providerCallId,
      idempotencyKey: idempotencyKey || null,
      fromNumber: fromDoc.phoneNumber,
      toNumber: cleanToNumber,
      direction: 'outbound',
      status: 'ringing',
      contextVariables,
    });

    // Record initial call event
    await CallEvent.create({
      organizationId,
      callSessionId: callSession._id,
      sequenceNumber: 1,
      eventType: 'call.initiated',
      payload: { direction: 'outbound', from: fromDoc.phoneNumber, to: cleanToNumber },
    });

    return {
      call: callSession,
      conversationSessionId: conversationSession._id,
    };
  }

  /**
   * Handles Inbound Telephony Webhook
   */
  async handleInboundWebhook({ providerName, headers, rawBody, url, query, body }) {
    const provider = getTelephonyProvider(providerName);

    // 1. Cryptographic Signature & Replay Verification
    const isValid = provider.verifyWebhookSignature({ headers, rawBody, url });
    if (!isValid) {
      throw new AppError('Invalid webhook signature or timestamp expired', 401, 'INVALID_WEBHOOK_SIGNATURE');
    }

    // 2. Extract To / From numbers from provider payload
    const toNumber = body.To || body.to || query.To;
    const fromNumber = body.From || body.from || query.From;
    const providerCallId = body.CallSid || body.call_id || body.providerCallId || `inbound_${Date.now()}`;

    if (!toNumber) {
      throw new AppError('Missing destination phone number in webhook payload', 400, 'MISSING_TO_NUMBER');
    }

    const cleanToNumber = normalizeE164(toNumber);

    // 3. Resolve Organization and Assigned Agent via Server-Side Number Map
    const phoneRecord = await PhoneNumber.findOne({ phoneNumber: cleanToNumber, status: { $ne: 'released' } });
    if (!phoneRecord) {
      throw new AppError(`Destination number "${cleanToNumber}" is unallocated or unassigned`, 404, 'NUMBER_UNALLOCATED');
    }

    if (!phoneRecord.assignedAgentId) {
      throw new AppError(`No AI Agent assigned to phone number "${cleanToNumber}"`, 400, 'AGENT_UNASSIGNED');
    }

    const agent = await Agent.findOne({ _id: phoneRecord.assignedAgentId, organizationId: phoneRecord.organizationId });
    if (!agent || !agent.activeVersionId) {
      throw new AppError('Assigned agent is draft-only or has no published version', 400, 'NO_ACTIVE_VERSION');
    }

    const agentVersion = await AgentVersion.findById(agent.activeVersionId);

    // 4. Create ConversationSession & CallSession
    const convRes = await orchestratorService.startSession({
      organizationId: phoneRecord.organizationId,
      agentId: agent._id.toString(),
      channel: 'telephony_future',
      contextVariables: {
        callerNumber: fromNumber,
        calledNumber: cleanToNumber,
      },
    });

    const callSession = await CallSession.create({
      organizationId: phoneRecord.organizationId,
      agentId: agent._id,
      agentVersionId: agentVersion._id,
      conversationSessionId: convRes.session._id,
      telephonyProvider: provider.name,
      providerCallId,
      fromNumber: fromNumber || 'Unknown',
      toNumber: cleanToNumber,
      direction: 'inbound',
      status: 'answered',
      answeredAt: new Date(),
    });

    await CallEvent.create({
      organizationId: phoneRecord.organizationId,
      callSessionId: callSession._id,
      sequenceNumber: 1,
      eventType: 'call.answered',
      payload: { direction: 'inbound', from: fromNumber, to: cleanToNumber },
    });

    return {
      callSession,
      twiml: `<Response><Say>Connecting to ${agent.name}</Say><Connect><Stream url="wss://${process.env.MEDIA_HOST || 'media.vocalis-ai.com'}/media/${callSession._id}" /></Connect></Response>`,
    };
  }

  /**
   * Handles Status Callback Webhook from Telephony Provider
   */
  async handleStatusWebhook({ providerName, headers, rawBody, url, body }) {
    const provider = getTelephonyProvider(providerName);
    const isValid = provider.verifyWebhookSignature({ headers, rawBody, url });
    if (!isValid) {
      throw new AppError('Invalid status webhook signature', 401, 'INVALID_WEBHOOK_SIGNATURE');
    }

    const providerCallId = body.CallSid || body.call_id || body.providerCallId;
    const callStatus = (body.CallStatus || body.status || '').toLowerCase();
    const duration = parseInt(body.CallDuration || body.duration || 0, 10);

    const call = await CallSession.findOne({ providerCallId });
    if (!call) return { success: true, message: 'Ignored untracked call' };

    // State machine transitions
    if (['in-progress', 'answered'].includes(callStatus)) {
      if (['initiating', 'ringing'].includes(call.status)) {
        call.status = 'active';
        call.answeredAt = call.answeredAt || new Date();
      }
    } else if (['completed', 'busy', 'no-answer', 'failed', 'canceled'].includes(callStatus)) {
      call.status = callStatus === 'completed' ? 'completed' : 'failed';
      call.endedAt = new Date();
      call.durationSeconds = duration || (call.answeredAt ? Math.round((call.endedAt - call.answeredAt) / 1000) : 0);
      call.terminationReason = callStatus === 'completed' ? 'normal_clearing' : callStatus;

      // Calculate Telephony & Usage Costs
      const telephonyMinutes = Math.ceil(call.durationSeconds / 60);
      const telephonyCostCents = telephonyMinutes * TELEPHONY_RATES.PSTN_MINUTE_CENTS;
      const sttCostCents = (call.usage.sttSeconds / 60) * TELEPHONY_RATES.STT_MINUTE_CENTS;
      const ttsCostCents = (call.usage.ttsCharacters / 1000) * TELEPHONY_RATES.TTS_1K_CHARS_CENTS;

      call.cost.telephonyCostCents = telephonyCostCents;
      call.cost.sttCostCents = Math.round(sttCostCents * 100) / 100;
      call.cost.ttsCostCents = Math.round(ttsCostCents * 100) / 100;
      call.cost.totalCostCents = Math.round((telephonyCostCents + sttCostCents + ttsCostCents + call.cost.llmCostCents) * 100) / 100;

      call.usage.telephonySeconds = call.durationSeconds;
    }

    await call.save();
    return { success: true, status: call.status };
  }

  /**
   * Lists organization call records with search & filters
   */
  async listCalls({
    organizationId,
    agentId,
    status,
    direction,
    search,
    startDate,
    endDate,
    page = 1,
    limit = 20,
  }) {
    const query = { organizationId };

    if (agentId) query.agentId = agentId;
    if (status) query.status = status;
    if (direction) query.direction = direction;

    if (search) {
      query.$or = [
        { fromNumber: { $regex: search.trim(), $options: 'i' } },
        { toNumber: { $regex: search.trim(), $options: 'i' } },
      ];
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const total = await CallSession.countDocuments(query);
    const calls = await CallSession.find(query)
      .populate('agentId', 'name activeVersionNumber')
      .populate('agentVersionId', 'versionNumber')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    return {
      calls,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Retrieves full call details by ID
   */
  async getCallById({ organizationId, id }) {
    const call = await CallSession.findOne({ _id: id, organizationId })
      .populate('agentId', 'name status activeVersionNumber')
      .populate('agentVersionId', 'versionNumber configurationSnapshot')
      .populate('conversationSessionId');

    if (!call) {
      throw new AppError('Call record not found', 404, 'CALL_NOT_FOUND');
    }

    return call;
  }

  /**
   * Retrieves chronological event timeline for a call
   */
  async getCallEvents({ organizationId, id }) {
    const call = await CallSession.findOne({ _id: id, organizationId });
    if (!call) {
      throw new AppError('Call record not found', 404, 'CALL_NOT_FOUND');
    }

    const events = await CallEvent.find({ organizationId, callSessionId: id }).sort({ sequenceNumber: 1 });
    return events;
  }

  /**
   * Manually terminates an ongoing call
   */
  async terminateCall({ organizationId, id, reason = 'agent_hangup' }) {
    const call = await CallSession.findOne({ _id: id, organizationId });
    if (!call) {
      throw new AppError('Call record not found', 404, 'CALL_NOT_FOUND');
    }

    if (['completed', 'failed', 'cancelled'].includes(call.status)) {
      return call;
    }

    const provider = getTelephonyProvider(call.telephonyProvider);
    await provider.hangupCall({ providerCallId: call.providerCallId });

    call.status = 'completed';
    call.endedAt = new Date();
    call.terminationReason = reason;
    if (call.answeredAt) {
      call.durationSeconds = Math.round((call.endedAt - call.answeredAt) / 1000);
    }
    await call.save();

    return call;
  }

  /**
   * Aggregates call metrics for analytics dashboard
   */
  async getAnalyticsOverview({ organizationId, startDate, endDate }) {
    const query = { organizationId };
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const calls = await CallSession.find(query);
    const totalCalls = calls.length;
    const completedCalls = calls.filter((c) => c.status === 'completed').length;
    const failedCalls = calls.filter((c) => c.status === 'failed' || c.status === 'cancelled').length;
    const totalDuration = calls.reduce((acc, c) => acc + (c.durationSeconds || 0), 0);
    const totalCost = calls.reduce((acc, c) => acc + (c.cost?.totalCostCents || 0), 0);

    const inboundCalls = calls.filter((c) => c.direction === 'inbound').length;
    const outboundCalls = calls.filter((c) => c.direction === 'outbound').length;

    return {
      totalCalls,
      completedCalls,
      failedCalls,
      answerRatePercent: totalCalls ? Math.round((completedCalls / totalCalls) * 100) : 0,
      avgDurationSeconds: completedCalls ? Math.round(totalDuration / completedCalls) : 0,
      totalDurationSeconds: totalDuration,
      totalCostUsd: Math.round((totalCost / 100) * 100) / 100,
      directionBreakdown: { inbound: inboundCalls, outbound: outboundCalls },
    };
  }

  /**
   * Aggregates call analytics broken down per agent
   */
  async getAnalyticsByAgent({ organizationId, startDate, endDate }) {
    const query = { organizationId };
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const calls = await CallSession.find(query).populate('agentId', 'name');
    const agentMap = {};

    for (const call of calls) {
      const agentId = call.agentId?._id?.toString() || 'unknown';
      const agentName = call.agentId?.name || 'Unassigned / Deleted';

      if (!agentMap[agentId]) {
        agentMap[agentId] = {
          agentId,
          agentName,
          totalCalls: 0,
          completedCalls: 0,
          totalDurationSeconds: 0,
          totalCostCents: 0,
        };
      }

      agentMap[agentId].totalCalls++;
      if (call.status === 'completed') {
        agentMap[agentId].completedCalls++;
      }
      agentMap[agentId].totalDurationSeconds += call.durationSeconds || 0;
      agentMap[agentId].totalCostCents += call.cost?.totalCostCents || 0;
    }

    return Object.values(agentMap);
  }
}

const telephonyService = new TelephonyService();

module.exports = {
  telephonyService,
  normalizeE164,
  activeVoiceSessions,
};
