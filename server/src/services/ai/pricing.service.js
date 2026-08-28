const ModelPricing = require('../../models/ModelPricing');
const logger = require('../../utils/logger');

// Fallback pricing catalog used for seeding and in-memory cache
const DEFAULT_PRICING_CATALOG = [
  {
    provider: 'openai',
    model: 'gpt-4o',
    version: '2024-08-01',
    inputCostPerMillionTokensCents: 250, // $2.50 / 1M tokens
    outputCostPerMillionTokensCents: 1000, // $10.00 / 1M tokens
    currency: 'USD',
    effectiveFrom: new Date('2024-08-01T00:00:00.000Z'),
  },
  {
    provider: 'openai',
    model: 'gpt-4o-mini',
    version: '2024-08-01',
    inputCostPerMillionTokensCents: 15, // $0.15 / 1M tokens
    outputCostPerMillionTokensCents: 60, // $0.60 / 1M tokens
    currency: 'USD',
    effectiveFrom: new Date('2024-08-01T00:00:00.000Z'),
  },
  {
    provider: 'anthropic',
    model: 'claude-3-5-sonnet-20241022',
    version: '2024-10-22',
    inputCostPerMillionTokensCents: 300, // $3.00 / 1M tokens
    outputCostPerMillionTokensCents: 1500, // $15.00 / 1M tokens
    currency: 'USD',
    effectiveFrom: new Date('2024-10-22T00:00:00.000Z'),
  },
  {
    provider: 'anthropic',
    model: 'claude-3-haiku-20240307',
    version: '2024-03-07',
    inputCostPerMillionTokensCents: 25, // $0.25 / 1M tokens
    outputCostPerMillionTokensCents: 125, // $1.25 / 1M tokens
    currency: 'USD',
    effectiveFrom: new Date('2024-03-07T00:00:00.000Z'),
  },
  {
    provider: 'groq',
    model: 'llama-3.3-70b-versatile',
    version: '2024-11-01',
    inputCostPerMillionTokensCents: 59, // $0.59 / 1M tokens
    outputCostPerMillionTokensCents: 79, // $0.79 / 1M tokens
    currency: 'USD',
    effectiveFrom: new Date('2024-11-01T00:00:00.000Z'),
  },
  {
    provider: 'mock',
    model: 'mock-model',
    version: '2024-01-01',
    inputCostPerMillionTokensCents: 10,
    outputCostPerMillionTokensCents: 10,
    currency: 'USD',
    effectiveFrom: new Date('2024-01-01T00:00:00.000Z'),
  },
];

/**
 * Ensures default versioned pricing records exist in database
 */
const seedDefaultPricingRecords = async () => {
  for (const item of DEFAULT_PRICING_CATALOG) {
    await ModelPricing.findOneAndUpdate(
      { provider: item.provider, model: item.model, version: item.version },
      { $setOnInsert: item },
      { upsert: true, new: true }
    ).catch((err) => {
      logger.warn(`Failed to seed pricing for ${item.provider}/${item.model}: ${err.message}`);
    });
  }
};

/**
 * Retrieves the effective pricing record for a given provider, model and timestamp
 */
const getActivePricing = async (provider, model, timestamp = new Date()) => {
  const normProvider = (provider || 'openai').toLowerCase().trim();
  const normModel = (model || 'gpt-4o').toLowerCase().trim();

  // 1. Query database for pricing record effective at the requested execution timestamp
  const record = await ModelPricing.findOne({
    provider: normProvider,
    model: normModel,
    effectiveFrom: { $lte: timestamp },
    $or: [{ effectiveTo: null }, { effectiveTo: { $gt: timestamp } }],
  })
    .sort({ effectiveFrom: -1 })
    .lean();

  if (record) {
    return record;
  }

  // 2. Fallback to default in-memory catalog
  const foundDefault = DEFAULT_PRICING_CATALOG.find(
    (p) => p.provider === normProvider && p.model === normModel
  );

  if (foundDefault) {
    return foundDefault;
  }

  // 3. Generic fallback record
  return {
    provider: normProvider,
    model: normModel,
    version: 'default-v1',
    inputCostPerMillionTokensCents: 100,
    outputCostPerMillionTokensCents: 300,
    currency: 'USD',
  };
};

/**
 * Calculates exact cost in USD cents based on immutable versioned pricing
 */
const calculateCost = async ({ provider, model, inputTokens = 0, outputTokens = 0, timestamp = new Date() }) => {
  const pricing = await getActivePricing(provider, model, timestamp);

  const inputCost = (inputTokens / 1_000_000) * pricing.inputCostPerMillionTokensCents;
  const outputCost = (outputTokens / 1_000_000) * pricing.outputCostPerMillionTokensCents;
  const totalCostCents = Math.round((inputCost + outputCost) * 10000) / 10000;

  return {
    costUsdCents: totalCostCents,
    pricingVersion: pricing.version || 'default-v1',
    currency: pricing.currency || 'USD',
  };
};

module.exports = {
  seedDefaultPricingRecords,
  getActivePricing,
  calculateCost,
  DEFAULT_PRICING_CATALOG,
};
