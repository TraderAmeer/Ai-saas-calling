const mongoose = require('mongoose');
const TrainingJob = require('./src/models/TrainingJob');
const CustomModel = require('./src/models/CustomModel');
const env = require('./src/config/env');

async function check() {
  await mongoose.connect(env.MONGODB_URI);
  const jobs = await TrainingJob.find().sort({ createdAt: -1 }).limit(5);
  console.log('--- RECENT TRAINING JOBS ---');
  console.log(JSON.stringify(jobs, null, 2));
  await mongoose.disconnect();
}

check().catch(console.error);
