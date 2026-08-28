const { leadService } = require('../services/lead.service');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

/**
 * Public & Authenticated Speed-to-Lead Endpoint
 * POST /api/v1/speed-to-lead
 */
const handleSpeedToLead = asyncHandler(async (req, res) => {
  const idempotencyKey =
    req.headers['idempotency-key'] ||
    req.headers['x-idempotency-key'] ||
    req.body.idempotencyKey ||
    null;

  const organizationId = req.auth?.organizationId || req.body.organizationId || null;

  const result = await leadService.processSpeedToLead({
    organizationId,
    name: req.body.name,
    phoneNumber: req.body.phoneNumber,
    email: req.body.email,
    source: req.body.source || 'speed_to_lead_web',
    topic: req.body.topic,
    language: req.body.language,
    agentId: req.body.agentId,
    metadata: req.body.metadata || {},
    idempotencyKey,
    sendWhatsApp: req.body.sendWhatsApp !== false,
  });

  return sendSuccess(res, result, 'Speed-to-Lead request processed successfully', 200);
});

/**
 * List Organization Leads
 * GET /api/v1/leads
 */
const listLeads = asyncHandler(async (req, res) => {
  const { status, search, source, page, limit } = req.query;
  const result = await leadService.listLeads({
    organizationId: req.auth.organizationId,
    status,
    search,
    source,
    page: page ? parseInt(page, 10) : 1,
    limit: limit ? parseInt(limit, 10) : 20,
  });

  return sendSuccess(res, result, 'Leads retrieved successfully');
});

/**
 * Get Lead Details
 * GET /api/v1/leads/:id
 */
const getLeadById = asyncHandler(async (req, res) => {
  const lead = await leadService.getLeadById({
    organizationId: req.auth.organizationId,
    id: req.params.id,
  });

  return sendSuccess(res, lead, 'Lead details retrieved successfully');
});

/**
 * Update Lead
 * PATCH /api/v1/leads/:id
 */
const updateLead = asyncHandler(async (req, res) => {
  const lead = await leadService.updateLead({
    organizationId: req.auth.organizationId,
    id: req.params.id,
    updateData: req.body,
  });

  return sendSuccess(res, lead, 'Lead updated successfully');
});

/**
 * Trigger Outbound Call to Lead
 * POST /api/v1/leads/:id/call
 */
const initiateLeadCall = asyncHandler(async (req, res) => {
  const idempotencyKey =
    req.headers['idempotency-key'] ||
    req.headers['x-idempotency-key'] ||
    req.body.idempotencyKey ||
    null;

  const result = await leadService.triggerLeadCall({
    organizationId: req.auth.organizationId,
    userId: req.auth.userId,
    leadId: req.params.id,
    agentId: req.body.agentId,
    fromNumberId: req.body.fromNumberId,
    idempotencyKey,
  });

  return sendSuccess(res, result, 'Call initiated successfully', 200);
});

/**
 * Send WhatsApp Message to Lead
 * POST /api/v1/leads/:id/whatsapp
 */
const sendLeadWhatsApp = asyncHandler(async (req, res) => {
  const result = await leadService.sendLeadWhatsApp({
    organizationId: req.auth.organizationId,
    leadId: req.params.id,
    messageText: req.body.messageText,
    topic: req.body.topic,
  });

  return sendSuccess(res, result, 'WhatsApp message dispatched successfully');
});

module.exports = {
  handleSpeedToLead,
  listLeads,
  getLeadById,
  updateLead,
  initiateLeadCall,
  sendLeadWhatsApp,
};
