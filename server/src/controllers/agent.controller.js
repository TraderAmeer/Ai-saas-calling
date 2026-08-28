const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/response');
const agentService = require('../services/agent.service');

/**
 * GET /api/v1/agents
 */
const listAgents = asyncHandler(async (req, res) => {
  const { page, limit, status, search } = req.query;
  const result = await agentService.listAgents({
    organizationId: req.auth.organizationId,
    page: page ? parseInt(page, 10) : 1,
    limit: limit ? parseInt(limit, 10) : 10,
    status,
    search,
  });

  return sendSuccess(res, result);
});

/**
 * GET /api/v1/agents/:id
 */
const getAgent = asyncHandler(async (req, res) => {
  const agent = await agentService.getAgentById({
    organizationId: req.auth.organizationId,
    agentId: req.params.id,
  });

  return sendSuccess(res, agent);
});

/**
 * POST /api/v1/agents
 */
const createAgent = asyncHandler(async (req, res) => {
  const agent = await agentService.createAgent({
    organizationId: req.auth.organizationId,
    userId: req.auth.userId,
    data: req.body,
  });

  return sendCreated(res, agent, 'Agent created successfully');
});

/**
 * PATCH /api/v1/agents/:id
 */
const updateAgent = asyncHandler(async (req, res) => {
  const agent = await agentService.updateAgentDraft({
    organizationId: req.auth.organizationId,
    agentId: req.params.id,
    userId: req.auth.userId,
    data: req.body,
  });

  return sendSuccess(res, agent, 'Agent draft updated successfully');
});

/**
 * POST /api/v1/agents/:id/publish
 */
const publishAgent = asyncHandler(async (req, res) => {
  const result = await agentService.publishAgent({
    organizationId: req.auth.organizationId,
    agentId: req.params.id,
    userId: req.auth.userId,
    changeNote: req.body.changeNote,
  });

  return sendSuccess(res, result, 'Agent version published successfully');
});

/**
 * POST /api/v1/agents/:id/duplicate
 */
const duplicateAgent = asyncHandler(async (req, res) => {
  const agent = await agentService.duplicateAgent({
    organizationId: req.auth.organizationId,
    agentId: req.params.id,
    userId: req.auth.userId,
  });

  return sendCreated(res, agent, 'Agent duplicated successfully');
});

/**
 * POST /api/v1/agents/:id/archive
 */
const archiveAgent = asyncHandler(async (req, res) => {
  const result = await agentService.archiveAgent({
    organizationId: req.auth.organizationId,
    agentId: req.params.id,
    userId: req.auth.userId,
  });

  return sendSuccess(res, result, 'Agent archived successfully');
});

/**
 * POST /api/v1/agents/:id/restore
 */
const restoreAgent = asyncHandler(async (req, res) => {
  const agent = await agentService.restoreAgent({
    organizationId: req.auth.organizationId,
    agentId: req.params.id,
    userId: req.auth.userId,
  });

  return sendSuccess(res, agent, 'Agent restored successfully');
});

/**
 * GET /api/v1/agents/:id/versions
 */
const listVersions = asyncHandler(async (req, res) => {
  const versions = await agentService.listAgentVersions({
    organizationId: req.auth.organizationId,
    agentId: req.params.id,
  });

  return sendSuccess(res, { versions });
});

/**
 * GET /api/v1/agents/:id/versions/:versionId
 */
const getVersion = asyncHandler(async (req, res) => {
  const version = await agentService.getAgentVersionById({
    organizationId: req.auth.organizationId,
    agentId: req.params.id,
    versionId: req.params.versionId,
  });

  return sendSuccess(res, version);
});

/**
 * POST /api/v1/agents/:id/versions/:versionId/restore
 */
const restoreVersion = asyncHandler(async (req, res) => {
  const result = await agentService.restoreVersionToDraft({
    organizationId: req.auth.organizationId,
    agentId: req.params.id,
    versionId: req.params.versionId,
    userId: req.auth.userId,
  });

  return sendSuccess(res, result, 'Version configuration restored to draft canvas');
});

module.exports = {
  listAgents,
  getAgent,
  createAgent,
  updateAgent,
  publishAgent,
  duplicateAgent,
  archiveAgent,
  restoreAgent,
  listVersions,
  getVersion,
  restoreVersion,
};
