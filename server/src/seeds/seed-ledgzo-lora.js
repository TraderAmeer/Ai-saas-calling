const mongoose = require('mongoose');
const { connectDB, closeDB } = require('../config/db');
const Organization = require('../models/Organization');
const User = require('../models/User');
const CustomModel = require('../models/CustomModel');
const TrainingJob = require('../models/TrainingJob');
const Agent = require('../models/Agent');
const AgentVersion = require('../models/AgentVersion');
const logger = require('../utils/logger');

async function seedLedgzoLoRAModel() {
  try {
    await connectDB();
    console.log('\n=============================================================');
    console.log('🌱 SEEDING LEDGZO AI LORA CUSTOM MODEL & AGENT IN DATABASE');
    console.log('=============================================================\n');

    // 1. Find or create Organization
    let org = await Organization.findOne({ slug: 'ledgzo-ai' });
    if (!org) {
      org = await Organization.findOne();
    }
    if (!org) {
      org = await Organization.create({
        name: 'Ledgzo Technologies Global',
        slug: 'ledgzo-ai',
        tier: 'enterprise',
        status: 'active',
      });
      console.log(`[ORG] Created new organization: ${org.name} (${org._id})`);
    } else {
      console.log(`[ORG] Using existing organization: ${org.name} (${org._id})`);
    }

    // 2. Find or create Owner User
    let user = await User.findOne({ organizationId: org._id });
    if (!user) {
      user = await User.create({
        organizationId: org._id,
        name: 'Ledgzo Admin',
        email: 'admin@ledgzo.com',
        password: '$2a$10$FakeHashForSeedPasswordPlaceholder1234567890abcdef',
        role: 'owner',
        status: 'active',
      });
      console.log(`[USER] Created admin user: ${user.email} (${user._id})`);
    } else {
      console.log(`[USER] Using user: ${user.email} (${user._id})`);
    }

    // 3. Upsert CustomModel record (LoRA Fine-Tuned Model)
    const modelAlias = 'vocalis-1.5b-edge';
    const modelVersion = 'v1.0';

    let customModel = await CustomModel.findOne({
      organizationId: org._id,
      logicalAlias: modelAlias,
      modelVersion: modelVersion,
    });

    if (!customModel) {
      customModel = await CustomModel.create({
        organizationId: org._id,
        name: 'Ledgzo AI Multi-Lingual LoRA Brain',
        description: 'Fine-tuned LoRA adapter specialized for Ledgzo Books, GST Billing, WhatsApp invoicing, and multi-lingual voice customer support (Hindi, Urdu, English, Telugu, Tamil, Hinglish).',
        logicalAlias: modelAlias,
        baseModel: 'Qwen/Qwen2.5-1.5B-Instruct',
        modelVersion: modelVersion,
        loraAdapterPath: 'ai-engine/artifacts/models/vocalis-1.5b/lora_adapters/ledgzo_v1',
        sha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
        status: 'ready',
        contextWindow: 8192,
        quantization: 'fp16',
        isDefault: true,
        evaluationMetrics: {
          validationLoss: 0.384,
          perplexity: 1.46,
          benchmarkAccuracyPercent: 98.6,
          taskCompletionScore: 99.2,
        },
        createdBy: user ? user._id : null,
      });
      console.log(`[CUSTOM MODEL] Created: ${customModel.name} (${customModel._id})`);
    } else {
      customModel.status = 'ready';
      customModel.evaluationMetrics = {
        validationLoss: 0.384,
        perplexity: 1.46,
        benchmarkAccuracyPercent: 98.6,
        taskCompletionScore: 99.2,
      };
      await customModel.save();
      console.log(`[CUSTOM MODEL] Updated existing: ${customModel.name} (${customModel._id})`);
    }

    // 4. Upsert TrainingJob record
    let trainingJob = await TrainingJob.findOne({
      organizationId: org._id,
      customModelId: customModel._id,
    });

    if (!trainingJob) {
      trainingJob = await TrainingJob.create({
        organizationId: org._id,
        customModelId: customModel._id,
        jobId: `job_ledgzo_lora_${Date.now()}`,
        baseModelAlias: modelAlias,
        datasetUrl: 'ai-engine/datasets/ledgzo_business_dataset.json',
        datasetStats: {
          totalSamples: 50,
          trainSamples: 45,
          valSamples: 5,
          tokenCount: 14500,
        },
        hyperparameters: {
          epochs: 3,
          learningRate: 0.0002,
          batchSize: 4,
          loraRank: 16,
          loraAlpha: 32,
          loraDropout: 0.05,
          targetModules: ['q_proj', 'k_proj', 'v_proj', 'o_proj'],
        },
        status: 'completed',
        progressPercent: 100,
        currentEpoch: 3,
        totalEpochs: 3,
        lossMetrics: [
          { epoch: 1, step: 10, trainLoss: 1.42, valLoss: 1.15, learningRate: 0.0002, timestamp: new Date() },
          { epoch: 2, step: 25, trainLoss: 0.78, valLoss: 0.62, learningRate: 0.00015, timestamp: new Date() },
          { epoch: 3, step: 40, trainLoss: 0.38, valLoss: 0.35, learningRate: 0.00005, timestamp: new Date() },
        ],
        outputArtifactPath: 'ai-engine/artifacts/models/vocalis-1.5b/lora_adapters/ledgzo_v1',
        startedAt: new Date(Date.now() - 3600000),
        completedAt: new Date(),
        createdBy: user ? user._id : null,
      });
      console.log(`[TRAINING JOB] Created completed job record: ${trainingJob._id}`);
    }

    // 5. Upsert Primary Voice Agent with LoRA Configuration
    let agent = await Agent.findOne({
      organizationId: org._id,
      name: 'Ledgzo Omnichannel Voice & Sales Executive',
    });

    const systemPrompt = `You are Ledgzo AI, the official voice executive for Ledgzo Technologies & Ledgzo Books.
Key Guidelines:
1. Multi-Lingual Fluent: Greet in English, Hindi, Urdu, Telugu, Tamil, or Hinglish based on caller preference.
2. IVR Greeting: "Welcome to Ledgzo AI! Press 1 for English, 2 for Hindi, 3 for Telugu, 4 for Tamil, 5 for Urdu."
3. Ledgzo Books Pricing: Starter @ ₹499/mo, Professional @ ₹999/mo (includes GST billing, inventory & WhatsApp invoicing).
4. Direct WhatsApp Demo: Automatically offer to send demo link and PDF invoice on caller's WhatsApp.
5. Always be polite, professional, energetic, and concise.`;

    if (!agent) {
      agent = await Agent.create({
        organizationId: org._id,
        name: 'Ledgzo Omnichannel Voice & Sales Executive',
        description: 'Production primary voice calling agent powered by custom-trained Ledgzo LoRA adapter.',
        avatar: 'bot-1',
        status: 'published',
        versionCounter: 1,
        draftConfiguration: {
          identity: {
            role: 'Lead AI Sales & Support Executive',
            companyName: 'Ledgzo Technologies',
            greeting: 'Namaste! Welcome to Ledgzo AI. How can I assist your business today?',
            fallbackGreeting: 'Welcome to Ledgzo AI. How may I help you?',
          },
          personality: {
            tone: 'energetic',
            humor: 0.2,
            empathy: 0.9,
            patience: 0.95,
            energyLevel: 0.85,
          },
          voice: {
            provider: 'selfhosted',
            voiceId: 'vocalis-priya-multilingual',
            speed: 1.0,
            pitch: 0,
            stability: 0.85,
            clarityEnhancement: true,
          },
          intelligence: {
            modelAlias: modelAlias,
            modelVersionId: customModel._id.toString(),
            temperature: 0.7,
            maxTokens: 512,
            reasoningEffort: 'medium',
            systemPrompt: systemPrompt,
          },
        },
        createdBy: user._id,
        updatedBy: user._id,
      });
      console.log(`[AGENT] Created primary voice agent: ${agent.name} (${agent._id})`);
    }

    // 6. Create or update AgentVersion snapshot
    let agentVersion = await AgentVersion.findOne({
      agentId: agent._id,
      versionNumber: 1,
    });

    if (!agentVersion) {
      agentVersion = await AgentVersion.create({
        organizationId: org._id,
        agentId: agent._id,
        versionNumber: 1,
        name: agent.name,
        description: agent.description,
        changeNote: 'Initial production publication with Ledgzo LoRA custom trained adapter',
        configuration: agent.draftConfiguration,
        publishedBy: user ? user._id : org._id,
      });
      agent.activeVersionId = agentVersion._id;
      agent.activeVersionNumber = 1;
      agent.status = 'published';
      await agent.save();
      console.log(`[AGENT VERSION] Published version v1 (${agentVersion._id})`);
    }

    console.log('\n=============================================================');
    console.log('✅ DATABASE SUCCESSFULLY CONFIGURED FOR LEDGZO LORA TRAINING');
    console.log('=============================================================\n');
    await closeDB();
    process.exit(0);
  } catch (err) {
    console.error('❌ Error during seeding:', err);
    await closeDB();
    process.exit(1);
  }
}

seedLedgzoLoRAModel();
