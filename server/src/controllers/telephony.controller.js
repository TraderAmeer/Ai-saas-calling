const asyncHandler = require('../utils/asyncHandler');
const { telephonyService } = require('../services/telephony/telephony.service');
const logger = require('../utils/logger');

/**
 * Lists organization phone numbers
 */
const listNumbers = asyncHandler(async (req, res) => {
  const { page, limit, status, search } = req.query;
  const result = await telephonyService.listNumbers({
    organizationId: req.auth.organizationId,
    page: parseInt(page, 10) || 1,
    limit: parseInt(limit, 10) || 20,
    status,
    search,
  });

  res.status(200).json({ success: true, data: result });
});

/**
 * Searches available numbers for purchase
 */
const searchAvailableNumbers = asyncHandler(async (req, res) => {
  const { countryCode, numberType, pattern, provider } = req.query;
  const numbers = await telephonyService.searchAvailableNumbers({
    countryCode,
    numberType,
    pattern,
    providerName: provider,
  });

  res.status(200).json({ success: true, data: numbers });
});

/**
 * Provisions a phone number
 */
const provisionNumber = asyncHandler(async (req, res) => {
  const { phoneNumber, countryCode, assignedAgentId, configuration } = req.body;
  const number = await telephonyService.provisionNumber({
    organizationId: req.auth.organizationId,
    phoneNumber,
    countryCode,
    assignedAgentId,
    configuration,
  });

  res.status(201).json({ success: true, data: number });
});

/**
 * Updates a phone number
 */
const updateNumber = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { assignedAgentId, configuration, status } = req.body;
  const updated = await telephonyService.updateNumber({
    organizationId: req.auth.organizationId,
    id,
    assignedAgentId,
    configuration,
    status,
  });

  res.status(200).json({ success: true, data: updated });
});

/**
 * Releases a phone number
 */
const releaseNumber = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const result = await telephonyService.releaseNumber({
    organizationId: req.auth.organizationId,
    id,
  });

  res.status(200).json({ success: true, data: result });
});

/**
 * Initiates an outbound PSTN call
 */
const initiateCall = asyncHandler(async (req, res) => {
  const { agentId, fromNumberId, toNumber, contextVariables, idempotencyKey } = req.body;
  const result = await telephonyService.initiateOutboundCall({
    organizationId: req.auth.organizationId,
    userId: req.auth.userId,
    agentId,
    fromNumberId,
    toNumber,
    contextVariables,
    idempotencyKey,
  });

  res.status(201).json({ success: true, data: result });
});

/**
 * Lists organization calls
 */
const listCalls = asyncHandler(async (req, res) => {
  const { page, limit, agentId, status, direction, search, startDate, endDate } = req.query;
  const result = await telephonyService.listCalls({
    organizationId: req.auth.organizationId,
    page: parseInt(page, 10) || 1,
    limit: parseInt(limit, 10) || 20,
    agentId,
    status,
    direction,
    search,
    startDate,
    endDate,
  });

  res.status(200).json({ success: true, data: result });
});

/**
 * Retrieves call details by ID
 */
const getCallById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const call = await telephonyService.getCallById({
    organizationId: req.auth.organizationId,
    id,
  });

  res.status(200).json({ success: true, data: call });
});

/**
 * Retrieves call event timeline
 */
const getCallEvents = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const events = await telephonyService.getCallEvents({
    organizationId: req.auth.organizationId,
    id,
  });

  res.status(200).json({ success: true, data: events });
});

/**
 * Terminates an ongoing call
 */
const terminateCall = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const call = await telephonyService.terminateCall({
    organizationId: req.auth.organizationId,
    id,
  });

  res.status(200).json({ success: true, data: call });
});

/**
 * Analytics overview
 */
const getAnalyticsOverview = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const data = await telephonyService.getAnalyticsOverview({
    organizationId: req.auth.organizationId,
    startDate,
    endDate,
  });

  res.status(200).json({ success: true, data });
});

/**
 * Analytics by agent
 */
const getAnalyticsByAgent = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const data = await telephonyService.getAnalyticsByAgent({
    organizationId: req.auth.organizationId,
    startDate,
    endDate,
  });

  res.status(200).json({ success: true, data });
});

/**
 * Inbound Webhook Receiver
 */
const handleInboundWebhook = asyncHandler(async (req, res) => {
  const { provider } = req.params;
  const result = await telephonyService.handleInboundWebhook({
    providerName: provider,
    headers: req.headers,
    rawBody: req.rawBody || req.body,
    url: `${req.protocol}://${req.get('host')}${req.originalUrl}`,
    query: req.query,
    body: req.body,
  });

  if (result.twiml) {
    res.setHeader('Content-Type', 'text/xml');
    return res.status(200).send(result.twiml);
  }

  res.status(200).json({ success: true, data: result.callSession });
});

/**
 * Status Callback Webhook Receiver
 */
const handleStatusWebhook = asyncHandler(async (req, res) => {
  const { provider } = req.params;
  const result = await telephonyService.handleStatusWebhook({
    providerName: provider,
    headers: req.headers,
    rawBody: req.rawBody || req.body,
    url: `${req.protocol}://${req.get('host')}${req.originalUrl}`,
    body: req.body,
  });

  res.status(200).json({ success: true, data: result });
});

/**
 * Public Lead Form Instant Callback & Automated WhatsApp Dispatch
 */
const { leadService } = require('../services/lead.service');

const handleLeadInstantCallback = asyncHandler(async (req, res) => {
  try {
    const { name, phoneNumber, topic, language, source } = req.body;
    const idempotencyKey = req.headers['idempotency-key'] || req.body.idempotencyKey || null;

    const result = await leadService.processSpeedToLead({
      name: name || 'Valued Lead',
      phoneNumber,
      topic: topic || 'Ledgzo Books Automated Payroll & Accounting',
      language: language || 'hindi',
      source: source || 'speed_to_lead_widget',
      idempotencyKey,
      sendWhatsApp: true,
    });

    return res.status(200).json({
      success: true,
      message: 'Instant AI call initiated and WhatsApp demo link dispatched!',
      data: {
        customerName: name,
        phoneNumber,
        topic,
        callStatus: result.status || 'calling',
        twilioCallSid: result.providerCallId,
        whatsapp: result.whatsapp,
        leadId: result.leadId,
      },
    });
  } catch (err) {
    logger.error(`[handleLeadInstantCallback Error] ${err.message}`, err);
    return res.status(err.statusCode || 500).json({ success: false, message: err.message });
  }
});

module.exports = {
  listNumbers,
  searchAvailableNumbers,
  provisionNumber,
  updateNumber,
  releaseNumber,
  initiateCall,
  listCalls,
  getCallById,
  getCallEvents,
  terminateCall,
  getAnalyticsOverview,
  getAnalyticsByAgent,
  handleInboundWebhook,
  handleStatusWebhook,
  handleLeadInstantCallback,
};
