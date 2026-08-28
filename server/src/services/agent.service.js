const mongoose = require('mongoose');
const Agent = require('../models/Agent');
const AgentVersion = require('../models/AgentVersion');
const AppError = require('../utils/AppError');

/**
 * Validates complete configuration before publishing
 */
const validatePublishConfiguration = (config) => {
  if (!config) {
    throw new AppError('Configuration is missing', 400, 'INVALID_CONFIG');
  }

  const systemPrompt = config.instructions?.systemPrompt?.trim();
  if (!systemPrompt || systemPrompt.length < 10) {
    throw new AppError('System prompt must be at least 10 characters long to publish', 400, 'INVALID_PROMPT');
  }

  const greeting = config.identity?.greeting?.trim();
  if (!greeting || greeting.length < 2) {
    throw new AppError('Greeting message is required to publish', 400, 'INVALID_GREETING');
  }

  const voiceId = config.voice?.voiceId?.trim();
  if (!voiceId) {
    throw new AppError('Voice ID is required to publish', 400, 'INVALID_VOICE');
  }

  if (config.transferRules?.enabled) {
    const phone = config.transferRules.transferPhoneNumber?.trim();
    if (!phone || !/^\+[1-9]\d{1,14}$/.test(phone)) {
      throw new AppError('Valid E.164 transfer phone number is required when transfer is enabled', 400, 'INVALID_TRANSFER_PHONE');
    }
  }

  if (config.businessRules?.businessHoursOnly) {
    const schedule = config.businessRules.schedule || {};
    const hasEnabledDay = Object.values(schedule).some((day) => day?.enabled);
    if (!hasEnabledDay) {
      throw new AppError('At least one day must be enabled when business hours restriction is active', 400, 'INVALID_SCHEDULE');
    }
  }
};

/**
 * Lists organization agents with search, status filters, and pagination
 */
const listAgents = async ({ organizationId, page = 1, limit = 10, status, search }) => {
  const query = { organizationId };

  if (status) {
    query.status = status;
  } else {
    // Default: exclude archived agents unless explicitly requested
    query.status = { $ne: 'archived' };
  }

  if (search) {
    query.name = { $regex: search, $options: 'i' };
  }

  const skip = (page - 1) * limit;

  const [agents, total] = await Promise.all([
    Agent.find(query)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('activeVersionId', 'versionNumber changeNote publishedAt')
      .lean(),
    Agent.countDocuments(query),
  ]);

  return {
    agents,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

/**
 * Gets agent details by ID (tenant isolated)
 */
const getAgentById = async ({ organizationId, agentId }) => {
  const agent = await Agent.findOne({ _id: agentId, organizationId })
    .populate('activeVersionId', 'versionNumber name description configuration changeNote publishedAt')
    .lean();

  if (!agent) {
    throw new AppError('Agent not found', 404, 'NOT_FOUND');
  }

  return agent;
};

/**
 * Creates a new agent in draft state
 */
const createAgent = async ({ organizationId, userId, data }) => {
  const agent = await Agent.create({
    organizationId,
    name: data.name,
    description: data.description || '',
    avatar: data.avatar || 'bot-1',
    status: 'draft',
    versionCounter: 0,
    activeVersionId: null,
    activeVersionNumber: null,
    draftConfiguration: data.draftConfiguration || undefined, // Uses schema defaults if undefined
    createdBy: userId,
    updatedBy: userId,
  });

  return agent;
};

/**
 * Updates agent draft configuration
 */
const updateAgentDraft = async ({ organizationId, agentId, userId, data }) => {
  const agent = await Agent.findOne({ _id: agentId, organizationId });

  if (!agent) {
    throw new AppError('Agent not found', 404, 'NOT_FOUND');
  }

  if (agent.status === 'archived') {
    throw new AppError('Cannot update an archived agent. Restore it first.', 400, 'INVALID_STATE');
  }

  if (data.name !== undefined) agent.name = data.name;
  if (data.description !== undefined) agent.description = data.description;
  if (data.avatar !== undefined) agent.avatar = data.avatar;

  if (data.draftConfiguration) {
    // Deep merge or update sections
    agent.draftConfiguration = {
      ...agent.draftConfiguration.toObject(),
      ...data.draftConfiguration,
    };
  }

  agent.updatedBy = userId;
  await agent.save();

  return agent;
};

/**
 * Transactional publish: creates immutable AgentVersion and sets active version
 */
const publishAgent = async ({ organizationId, agentId, userId, changeNote }) => {
  const client = mongoose.connection?.getClient?.();
  const isReplicaSet = client?.topology?.description?.type === 'ReplicaSetWithPrimary';

  let session = null;
  if (isReplicaSet) {
    try {
      session = await mongoose.startSession();
      session.startTransaction();
    } catch {
      session = null;
    }
  }

  try {
    const query = Agent.findOne({ _id: agentId, organizationId });
    if (session) query.session(session);
    const agent = await query;

    if (!agent) {
      throw new AppError('Agent not found', 404, 'NOT_FOUND');
    }

    if (agent.status === 'archived') {
      throw new AppError('Cannot publish an archived agent', 400, 'INVALID_STATE');
    }

    // 1. Strict validation of draftConfiguration
    validatePublishConfiguration(agent.draftConfiguration);

    // 2. Increment version counter
    agent.versionCounter += 1;
    const nextVersionNumber = agent.versionCounter;

    // 3. Mark existing active version as superseded
    if (agent.activeVersionId) {
      const updateQuery = AgentVersion.updateOne(
        { _id: agent.activeVersionId, agentId: agent._id, status: 'active' },
        { $set: { status: 'superseded' } }
      );
      if (session) updateQuery.session(session);
      await updateQuery;
    }

    // 4. Create new immutable AgentVersion snapshot
    const versionData = {
      agentId: agent._id,
      organizationId,
      versionNumber: nextVersionNumber,
      name: agent.name,
      description: agent.description,
      configuration: JSON.parse(JSON.stringify(agent.draftConfiguration)),
      changeNote: changeNote || `Version ${nextVersionNumber}`,
      status: 'active',
      publishedBy: userId,
      publishedAt: new Date(),
    };

    let newVersion;
    if (session) {
      const created = await AgentVersion.create([versionData], { session });
      newVersion = created[0];
    } else {
      newVersion = await AgentVersion.create(versionData);
    }

    // 5. Update agent root pointers
    agent.status = 'published';
    agent.activeVersionId = newVersion._id;
    agent.activeVersionNumber = nextVersionNumber;
    agent.updatedBy = userId;
    if (session) {
      await agent.save({ session });
      await session.commitTransaction();
    } else {
      await agent.save();
    }

    return {
      agent,
      version: newVersion,
    };
  } catch (error) {
    if (session) {
      await session.abortTransaction();
    }
    throw error;
  } finally {
    if (session) {
      session.endSession();
    }
  }
};

/**
 * Clones an existing agent into a new draft agent with clean version history
 */
const duplicateAgent = async ({ organizationId, agentId, userId }) => {
  const sourceAgent = await Agent.findOne({ _id: agentId, organizationId }).lean();

  if (!sourceAgent) {
    throw new AppError('Source agent not found', 404, 'NOT_FOUND');
  }

  const newAgent = await Agent.create({
    organizationId,
    name: `${sourceAgent.name} (Copy)`,
    description: sourceAgent.description,
    avatar: sourceAgent.avatar,
    status: 'draft',
    versionCounter: 0,
    activeVersionId: null,
    activeVersionNumber: null,
    draftConfiguration: JSON.parse(JSON.stringify(sourceAgent.draftConfiguration)),
    createdBy: userId,
    updatedBy: userId,
  });

  return newAgent;
};

/**
 * Archives an agent (soft delete) and sets active version to archived
 */
const archiveAgent = async ({ organizationId, agentId, userId }) => {
  const agent = await Agent.findOne({ _id: agentId, organizationId });

  if (!agent) {
    throw new AppError('Agent not found', 404, 'NOT_FOUND');
  }

  agent.status = 'archived';
  agent.updatedBy = userId;
  await agent.save();

  if (agent.activeVersionId) {
    await AgentVersion.updateOne(
      { _id: agent.activeVersionId, agentId: agent._id, status: 'active' },
      { $set: { status: 'archived' } }
    );
  }

  return { message: 'Agent archived successfully', agentId: agent._id };
};

/**
 * Restores an archived agent back to active or draft state
 */
const restoreAgent = async ({ organizationId, agentId, userId }) => {
  const agent = await Agent.findOne({ _id: agentId, organizationId });

  if (!agent) {
    throw new AppError('Agent not found', 404, 'NOT_FOUND');
  }

  if (agent.status !== 'archived') {
    throw new AppError('Agent is not archived', 400, 'INVALID_STATE');
  }

  if (agent.activeVersionId) {
    agent.status = 'published';
    await AgentVersion.updateOne(
      { _id: agent.activeVersionId, agentId: agent._id },
      { $set: { status: 'active' } }
    );
  } else {
    agent.status = 'draft';
  }

  agent.updatedBy = userId;
  await agent.save();

  return agent;
};

/**
 * Lists version history for an agent
 */
const listAgentVersions = async ({ organizationId, agentId }) => {
  const agentExists = await Agent.exists({ _id: agentId, organizationId });
  if (!agentExists) {
    throw new AppError('Agent not found', 404, 'NOT_FOUND');
  }

  const versions = await AgentVersion.find({ agentId, organizationId })
    .sort({ versionNumber: -1 })
    .populate('publishedBy', 'name email')
    .lean();

  return versions;
};

/**
 * Gets specific version snapshot by ID
 */
const getAgentVersionById = async ({ organizationId, agentId, versionId }) => {
  const version = await AgentVersion.findOne({
    _id: versionId,
    agentId,
    organizationId,
  })
    .populate('publishedBy', 'name email')
    .lean();

  if (!version) {
    throw new AppError('Agent version not found', 404, 'NOT_FOUND');
  }

  return version;
};

/**
 * Restores a past published version's configuration into the working draft
 */
const restoreVersionToDraft = async ({ organizationId, agentId, versionId, userId }) => {
  const [agent, version] = await Promise.all([
    Agent.findOne({ _id: agentId, organizationId }),
    AgentVersion.findOne({ _id: versionId, agentId, organizationId }).lean(),
  ]);

  if (!agent) {
    throw new AppError('Agent not found', 404, 'NOT_FOUND');
  }

  if (!version) {
    throw new AppError('Agent version not found', 404, 'NOT_FOUND');
  }

  if (agent.status === 'archived') {
    throw new AppError('Cannot restore version on an archived agent', 400, 'INVALID_STATE');
  }

  // Deep clone configuration from frozen snapshot into working draft
  agent.draftConfiguration = JSON.parse(JSON.stringify(version.configuration));
  agent.updatedBy = userId;
  await agent.save();

  return {
    message: `Restored Version ${version.versionNumber} configuration to draft canvas`,
    agent,
  };
};

module.exports = {
  listAgents,
  getAgentById,
  createAgent,
  updateAgentDraft,
  publishAgent,
  duplicateAgent,
  archiveAgent,
  restoreAgent,
  listAgentVersions,
  getAgentVersionById,
  restoreVersionToDraft,
};
