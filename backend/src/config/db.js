const mongoose = require('mongoose');

async function connectDB(uri) {
  if (!uri) {
    throw new Error('Database connection URI is required');
  }
  await mongoose.connect(uri);
  return mongoose.connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
}

module.exports = { connectDB, disconnectDB };
