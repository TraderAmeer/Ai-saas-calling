const asyncHandler = require('../utils/asyncHandler');
const { orchestratorService } = require('../services/ai/orchestrator.service');

/**
 * Starts a new conversation session
 */
const createSession = asyncHandler(async (req, res) => {
  const { agentId, channel, contextVariables } = req.body;

  const result = await orchestratorService.startSession({
    organizationId: req.auth.organizationId,
    userId: req.auth.userId,
    agentId,
    channel,
    contextVariables,
  });

  res.status(201).json({
    success: true,
    data: result,
  });
});

/**
 * Submits a synchronous message turn
 */
const submitMessage = asyncHandler(async (req, res) => {
  const { id: sessionId } = req.params;
  const { message, idempotencyKey } = req.body;

  const result = await orchestratorService.processTurn({
    organizationId: req.auth.organizationId,
    sessionId,
    userMessage: message,
    idempotencyKey,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

/**
 * Submits a message turn and streams response using Server-Sent Events (SSE)
 */
const streamMessage = asyncHandler(async (req, res) => {
  const { id: sessionId } = req.params;
  const { message, idempotencyKey } = req.body;

  // Set SSE HTTP response headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const controller = new AbortController();

  // Attach client disconnect listener for immediate abort propagation
  req.on('close', () => {
    controller.abort();
  });

  try {
    const stream = orchestratorService.processTurnStream({
      organizationId: req.auth.organizationId,
      sessionId,
      userMessage: message,
      idempotencyKey,
      signal: controller.signal,
    });

    for await (const chunk of stream) {
      if (controller.signal.aborted) break;
      res.write(`event: ${chunk.event}\ndata: ${JSON.stringify(chunk.data)}\n\n`);
    }

    res.write('event: done\ndata: {}\n\n');
    res.end();
  } catch (err) {
    if (!res.writableEnded) {
      res.write(`event: error\ndata: ${JSON.stringify({ error: err.message, code: err.code })}\n\n`);
      res.end();
    }
  }
});

/**
 * Retrieves conversation history for a session
 */
const getSessionHistory = asyncHandler(async (req, res) => {
  const { id: sessionId } = req.params;
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 50;

  const result = await orchestratorService.getSessionHistory({
    organizationId: req.auth.organizationId,
    sessionId,
    page,
    limit,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

/**
 * Lists organization conversation sessions
 */
const listSessions = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const { agentId, status } = req.query;

  const result = await orchestratorService.listSessions({
    organizationId: req.auth.organizationId,
    agentId,
    status,
    page,
    limit,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

module.exports = {
  createSession,
  submitMessage,
  streamMessage,
  getSessionHistory,
  listSessions,
};
