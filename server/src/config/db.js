const mongoose = require('mongoose');
const logger = require('../utils/logger');
const env = require('./env');

const connectDB = async () => {
  const uri = env.MONGODB_URI;

  mongoose.connection.on('connected', () => {
    logger.info('MongoDB connection established successfully');
  });

  mongoose.connection.on('error', (err) => {
    logger.error('MongoDB connection error:', { error: err.message });
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected');
  });

  const options = {
    serverSelectionTimeoutMS: 5000,
    maxPoolSize: 20,
    minPoolSize: 5,
    socketTimeoutMS: 45000,
  };

  try {
    await mongoose.connect(uri, options);
  } catch (error) {
    logger.error('Failed to connect to MongoDB initially:', { error: error.message });
    throw error;
  }
};

const closeDB = async () => {
  try {
    await mongoose.connection.close();
    logger.info('MongoDB connection closed successfully');
  } catch (error) {
    logger.error('Error closing MongoDB connection:', { error: error.message });
    throw error;
  }
};

module.exports = {
  connectDB,
  closeDB,
};
