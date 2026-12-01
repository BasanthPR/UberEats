const mongoose = require('mongoose');
require('dotenv').config();

// Use the configured MongoDB connection string or the local development database
const mongoURI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/uber_eats_db';

const connectDB = async () => {
  try {
    await mongoose.connect(mongoURI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log('MongoDB connected successfully');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
};

module.exports = { connectDB }; 