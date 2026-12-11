const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function requireEnv(name) {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value.trim();
}

module.exports = {
  getPort: () => Number(process.env.PORT) || 5000,
  getMongoUri: () => requireEnv('MONGODB_URI'),
  getMongoTestUri: () => requireEnv('MONGODB_TEST_URI'),
  getJwtSecret: () => requireEnv('JWT_SECRET'),
  getJwtExpiresIn: () => process.env.JWT_EXPIRES_IN || '7d',
  getAdminCredentials: () => ({
    email: requireEnv('ADMIN_EMAIL'),
    password: requireEnv('ADMIN_PASSWORD'),
    name: process.env.ADMIN_NAME ? process.env.ADMIN_NAME.trim() : 'Admin',
  }),
  getSeedUserPassword: () => requireEnv('SEED_USER_PASSWORD'),
  getCorsOrigins: () => {
    const raw = process.env.CORS_ORIGIN || 'http://localhost:5173';
    return raw
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);
  },
};
