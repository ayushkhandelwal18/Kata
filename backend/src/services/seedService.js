const bcrypt = require('bcrypt');

const User = require('../models/User');
const AppError = require('../utils/AppError');
const {
  normalizeEmail,
  formatUser,
  SALT_ROUNDS,
  MIN_PASSWORD_LENGTH,
  EMAIL_REGEX,
} = require('./authService');

async function seedAdmin({ email, password, name = 'Admin' }) {
  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    throw new AppError('A valid admin email is required', 400);
  }
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(`Admin password must be at least ${MIN_PASSWORD_LENGTH} characters`, 400);
  }

  const normalizedEmail = normalizeEmail(email);
  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    if (existingUser.role !== 'admin') {
      existingUser.role = 'admin';
      await existingUser.save();
    }
    return {
      created: false,
      user: formatUser(existingUser),
    };
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const adminUser = await User.create({
    name: typeof name === 'string' && name.trim() ? name.trim() : 'Admin',
    email: normalizedEmail,
    passwordHash,
    role: 'admin',
  });

  return {
    created: true,
    user: formatUser(adminUser),
  };
}

module.exports = { seedAdmin };
