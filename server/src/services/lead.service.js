const Lead = require('../models/Lead');
const Agent = require('../models/Agent');
const AgentVersion = require('../models/AgentVersion');
const PhoneNumber = require('../models/PhoneNumber');
const Organization = require('../models/Organization');
const CallSession = require('../models/CallSession');
const { telephonyService } = require('./telephony/telephony.service');
const { whatsAppService } = require('./notifications/whatsapp.service');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

const E164_REGEX = /^\+[1-9]\d{1,14}$/;

/**
 * Normalizes any valid phone number to strict E.164
 */
const normalizeE164 = (number) => {
  if (!number) {
    throw new AppError('Phone number is required', 400, 'PHONE_REQUIRED');
  }
  let cleaned = number.toString().trim().replace(/[\s\(\)\-\.]/g, '');
  if (!cleaned.startsWith('+')) {
    cleaned = `+${cleaned}`;
  }
  if (!E164_REGEX.test(cleaned)) {
    throw new AppError(
      `Invalid phone number "${number}". Must be in valid E.164 format (e.g. +12025550199 or +919849785616)`,
      400,
      'INVALID_PHONE_NUMBER'
    );
  }
  return cleaned;
};

class LeadService {
  /**
   * Public / Authenticated Speed-to-Lead Orchestrator
   */
  async processSpeedToLead({
    organizationId = null,
    name,
    phoneNumber,
    email = null,
    source = 'speed_to_lead_web',
    topic = 'Ledgzo Automated Accounting & Payroll',
    language = 'hindi',
    agentId = null,
    metadata = {},
    idempotencyKey = null,
    sendWhatsApp = true,
  }) {
    const cleanPhone = normalizeE164(phoneNumber);

    // 1. Resolve Target Organization
    let targetOrgId = organizationId;
    if (!targetOrgId) {
      // Pick first active organization or create a default demo tenant
      const defaultOrg = await Organization.findOne().sort({ createdAt: 1 });
      if (!defaultOrg) {
        throw new AppError('No active tenant organization found to handle lead', 500, 'TENANT_NOT_FOUND');
      }
      targetOrgId = defaultOrg._id;
    }

    // 2. Check Idempotency Record
    if (idempotencyKey) {
      const existingLead = await Lead.findOne({
        organizationId: targetOrgId,
        idempotencyKey,
      }).populate('assignedAgentId', 'name status');

      if (existingLead) {
        logger.info(`[SpeedToLead] Idempotency hit for key "${idempotencyKey}" on Lead ${existingLead._id}`);
        return {
          success: true,
          idempotencyHit: true,
          lead: existingLead,
          leadId: existingLead._id,
          callId: existingLead.lastCallSessionId,
          status: existingLead.status,
        };
      }
    }

    // 3. Check Do-Not-Contact (DNC) and Existing Lead Profile
    let lead = await Lead.findOne({
      organizationId: targetOrgId,
      normalizedPhoneNumber: cleanPhone,
    });

    if (lead && lead.status === 'do_not_contact') {
      logger.warn(`[SpeedToLead] Suppressed call for DNC lead: ${cleanPhone}`);
      return {
        success: false,
        blocked: true,
        reason: 'DO_NOT_CONTACT',
        status: 'do_not_contact',
        leadId: lead._id,
        message: 'This phone number is marked on the Do Not Contact list.',
      };
    }

    // 4. Duplicate Submission Cooldown (Prevent rapid spamming within 30 seconds)
    if (lead && lead.lastContactedAt) {
      const secondsSinceLastContact = (Date.now() - new Date(lead.lastContactedAt).getTime()) / 1000;
      if (secondsSinceLastContact < 30 && !idempotencyKey) {
        logger.warn(`[SpeedToLead] Duplicate submission within cooldown (${secondsSinceLastContact.toFixed(1)}s): ${cleanPhone}`);
        return {
          success: true,
          cooldownActive: true,
          leadId: lead._id,
          callId: lead.lastCallSessionId,
          status: lead.status,
          message: 'A call request is already in progress for this number. Our AI assistant will connect shortly.',
        };
      }
    }

    // 5. Resolve AI Agent & Verify Published Immutable AgentVersion
    let agent;
    if (agentId) {
      agent = await Agent.findOne({ _id: agentId, organizationId: targetOrgId });
      if (!agent) {
        throw new AppError('Assigned agent not found in organization', 404, 'AGENT_NOT_FOUND');
      }
    } else {
      // Auto-assign first published agent or any active agent
      agent = await Agent.findOne({ organizationId: targetOrgId, activeVersionId: { $ne: null } });
      if (!agent) {
        agent = await Agent.findOne({ organizationId: targetOrgId });
      }
    }

    if (!agent) {
      throw new AppError('No AI Agent available in tenant to handle outbound calls', 400, 'NO_AGENT_AVAILABLE');
    }

    if (!agent.activeVersionId) {
      throw new AppError(
        `Agent "${agent.name}" has no published version. Calls must only execute against immutable published AgentVersions.`,
        400,
        'NO_PUBLISHED_AGENT_VERSION'
      );
    }

    const agentVersion = await AgentVersion.findOne({
      _id: agent.activeVersionId,
      organizationId: targetOrgId,
    });

    if (!agentVersion) {
      throw new AppError('Immutable AgentVersion record missing or corrupt', 500, 'AGENT_VERSION_CORRUPT');
    }

    // 6. Resolve Originating Phone Number for Organization
    let fromNumberDoc = await PhoneNumber.findOne({
      organizationId: targetOrgId,
      status: { $in: ['assigned', 'available'] },
    });

    if (!fromNumberDoc) {
      // Auto-provision a mock/carrier number for this organization to guarantee operational continuity
      fromNumberDoc = await PhoneNumber.create({
        organizationId: targetOrgId,
        phoneNumber: process.env.TWILIO_CALLER_ID || '+17372508034',
        countryCode: 'US',
        provider: process.env.TWILIO_ACCOUNT_SID ? 'twilio' : 'mock',
        providerNumberId: `auto_prov_${Date.now()}`,
        status: 'assigned',
        assignedAgentId: agent._id,
      });
    }

    // 7. Upsert Lead Record
    if (!lead) {
      lead = await Lead.create({
        organizationId: targetOrgId,
        name: name.trim(),
        phoneNumber: phoneNumber.trim(),
        normalizedPhoneNumber: cleanPhone,
        email: email ? email.trim().toLowerCase() : null,
        source,
        status: 'queued',
        assignedAgentId: agent._id,
        assignedAgentVersionId: agentVersion._id,
        idempotencyKey: idempotencyKey || null,
        metadata: { ...metadata, topic, language },
      });
    } else {
      lead.name = name.trim();
      lead.status = 'queued';
      lead.assignedAgentId = agent._id;
      lead.assignedAgentVersionId = agentVersion._id;
      lead.metadata = { ...lead.metadata, ...metadata, topic, language };
      if (idempotencyKey) lead.idempotencyKey = idempotencyKey;
      await lead.save();
    }

    // 8. Trigger Outbound Call via Telephony Abstraction
    let callSession = null;
    try {
      const callResult = await telephonyService.initiateOutboundCall({
        organizationId: targetOrgId,
        userId: null,
        agentId: agent._id.toString(),
        fromNumberId: fromNumberDoc._id.toString(),
        toNumber: cleanPhone,
        contextVariables: {
          leadId: lead._id.toString(),
          leadName: lead.name,
          topic,
          language,
          source,
        },
        idempotencyKey: idempotencyKey ? `call_${idempotencyKey}` : null,
      });

      callSession = callResult.call;

      // Update lead with active call status
      lead.status = 'calling';
      lead.callCount = (lead.callCount || 0) + 1;
      lead.lastCallSessionId = callSession._id;
      lead.lastContactedAt = new Date();
      await lead.save();
    } catch (err) {
      logger.error(`[SpeedToLead] Telephony dispatch failed for ${cleanPhone}: ${err.message}`);
      lead.status = 'failed';
      await lead.save();
      throw err;
    }

    // 9. Send WhatsApp Demo Link if requested
    let whatsappResult = null;
    if (sendWhatsApp) {
      try {
        whatsappResult = await whatsAppService.sendDemoLink({
          customerName: lead.name,
          customerPhoneNumber: cleanPhone,
          inquiryTopic: topic,
        });
      } catch (waErr) {
        logger.warn(`[SpeedToLead] WhatsApp dispatch error: ${waErr.message}`);
      }
    }

    return {
      success: true,
      leadId: lead._id,
      callId: callSession?._id || null,
      providerCallId: callSession?.providerCallId || null,
      status: lead.status,
      assignedAgent: {
        id: agent._id,
        name: agent.name,
        versionId: agentVersion._id,
        versionNumber: agentVersion.versionNumber,
      },
      whatsapp: whatsappResult,
      message: 'Your request has been received. Our AI assistant will contact you shortly.',
    };
  }

  /**
   * List Organization Leads with Search, Filtering & Pagination
   */
  async listLeads({ organizationId, search, status, source, page = 1, limit = 20 }) {
    const query = { organizationId };
    if (status) query.status = status;
    if (source) query.source = source;
    if (search) {
      query.$or = [
        { name: { $regex: search.trim(), $options: 'i' } },
        { normalizedPhoneNumber: { $regex: search.trim(), $options: 'i' } },
        { email: { $regex: search.trim(), $options: 'i' } },
      ];
    }

    const total = await Lead.countDocuments(query);
    const leads = await Lead.find(query)
      .populate('assignedAgentId', 'name status activeVersionNumber')
      .populate('assignedAgentVersionId', 'versionNumber')
      .populate('lastCallSessionId', 'status durationSeconds startedAt endedAt')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    return {
      leads,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Get single Lead by ID
   */
  async getLeadById({ organizationId, id }) {
    const lead = await Lead.findOne({ _id: id, organizationId })
      .populate('assignedAgentId', 'name status activeVersionNumber')
      .populate('assignedAgentVersionId', 'versionNumber configuration')
      .populate('lastCallSessionId');

    if (!lead) {
      throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
    }
    return lead;
  }

  /**
   * Update Lead (e.g. status, DNC flag, metadata)
   */
  async updateLead({ organizationId, id, updateData }) {
    const lead = await Lead.findOne({ _id: id, organizationId });
    if (!lead) {
      throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
    }

    if (updateData.name) lead.name = updateData.name.trim();
    if (updateData.email !== undefined) lead.email = updateData.email;
    if (updateData.status) lead.status = updateData.status;
    if (updateData.assignedAgentId) lead.assignedAgentId = updateData.assignedAgentId;
    if (updateData.metadata) lead.metadata = { ...lead.metadata, ...updateData.metadata };

    await lead.save();
    return lead;
  }

  /**
   * Manual Outbound Call Trigger from Admin Dashboard
   */
  async triggerLeadCall({ organizationId, userId, leadId, agentId = null, fromNumberId = null, idempotencyKey = null }) {
    const lead = await Lead.findOne({ _id: leadId, organizationId });
    if (!lead) {
      throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
    }

    if (lead.status === 'do_not_contact') {
      throw new AppError('Cannot call lead marked as Do Not Contact', 400, 'LEAD_DO_NOT_CONTACT');
    }

    const cleanPhone = normalizeE164(lead.phoneNumber);
    const targetAgentId = agentId || lead.assignedAgentId;

    let agent = await Agent.findOne({ _id: targetAgentId, organizationId });
    if (!agent) {
      agent = await Agent.findOne({ organizationId, activeVersionId: { $ne: null } });
    }
    if (!agent || !agent.activeVersionId) {
      throw new AppError('Published Agent required to trigger call', 400, 'NO_PUBLISHED_AGENT');
    }

    let fromDoc;
    if (fromNumberId) {
      fromDoc = await PhoneNumber.findOne({ _id: fromNumberId, organizationId });
    } else {
      fromDoc = await PhoneNumber.findOne({ organizationId, status: { $in: ['assigned', 'available'] } });
    }
    if (!fromDoc) {
      throw new AppError('Originating phone number not found in organization', 404, 'FROM_NUMBER_NOT_FOUND');
    }

    const callResult = await telephonyService.initiateOutboundCall({
      organizationId,
      userId,
      agentId: agent._id.toString(),
      fromNumberId: fromDoc._id.toString(),
      toNumber: cleanPhone,
      contextVariables: {
        leadId: lead._id.toString(),
        leadName: lead.name,
      },
      idempotencyKey,
    });

    lead.status = 'calling';
    lead.callCount = (lead.callCount || 0) + 1;
    lead.lastCallSessionId = callResult.call._id;
    lead.lastContactedAt = new Date();
    await lead.save();

    return {
      success: true,
      lead,
      call: callResult.call,
    };
  }

  /**
   * Manual WhatsApp Dispatch from Admin Dashboard
   */
  async sendLeadWhatsApp({ organizationId, leadId, messageText, topic }) {
    const lead = await Lead.findOne({ _id: leadId, organizationId });
    if (!lead) {
      throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
    }

    const cleanPhone = normalizeE164(lead.phoneNumber);
    const waResult = await whatsAppService.sendDemoLink({
      customerName: lead.name,
      customerPhoneNumber: cleanPhone,
      inquiryTopic: topic || lead.metadata?.topic,
    });

    return {
      success: true,
      leadId: lead._id,
      whatsapp: waResult,
    };
  }
}

const leadService = new LeadService();
module.exports = { leadService, normalizeE164 };
