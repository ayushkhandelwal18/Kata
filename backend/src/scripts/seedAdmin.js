const { connectDB, disconnectDB } = require('../config/db');
const { getMongoUri, getAdminCredentials } = require('../config/env');
const { seedAdmin } = require('../services/seedService');

async function runSeed() {
  await connectDB(getMongoUri());
  try {
    const credentials = getAdminCredentials();
    const result = await seedAdmin(credentials);
    if (result.created) {
      console.log('Admin user created successfully.');
    } else {
      console.log('Admin user already exists.');
    }
  } finally {
    await disconnectDB();
  }
}

if (require.main === module) {
  runSeed().catch((err) => {
    console.error('Admin seed failed:', err.message);
    process.exit(1);
  });
}

module.exports = { runSeed };
