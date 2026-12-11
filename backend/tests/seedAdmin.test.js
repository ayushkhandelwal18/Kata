const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const app = require('../src/app');
const User = require('../src/models/User');
const { seedAdmin } = require('../src/services/seedService');

describe('Admin Seed Service', () => {
  beforeAll(async () => {
    if (!process.env.MONGODB_TEST_URI) {
      throw new Error('MONGODB_TEST_URI must be configured in backend/.env');
    }
    if (process.env.MONGODB_TEST_URI === process.env.MONGODB_URI) {
      throw new Error('MONGODB_TEST_URI must be separate from MONGODB_URI');
    }
    await mongoose.connect(process.env.MONGODB_TEST_URI);
  });

  beforeEach(async () => {
    await User.deleteMany({});
  });

  afterAll(async () => {
    await User.deleteMany({});
    await mongoose.connection.close();
  });

  it('creates an admin user with hashed password and allows login as admin', async () => {
    const result = await seedAdmin({
      email: '  SeedAdmin@Example.com ',
      password: 'AdminSeedPassword123!',
      name: 'System Admin',
    });

    expect(result.created).toBe(true);
    expect(result.user).toEqual({
      id: expect.any(String),
      name: 'System Admin',
      email: 'seedadmin@example.com',
      role: 'admin',
    });

    const savedAdmin = await User.findOne({ email: 'seedadmin@example.com' });
    expect(savedAdmin).not.toBeNull();
    expect(savedAdmin.role).toBe('admin');
    expect(savedAdmin.passwordHash).not.toBe('AdminSeedPassword123!');
    expect(await bcrypt.compare('AdminSeedPassword123!', savedAdmin.passwordHash)).toBe(true);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'seedadmin@example.com',
      password: 'AdminSeedPassword123!',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.role).toBe('admin');
    const decoded = jwt.verify(loginRes.body.token, process.env.JWT_SECRET);
    expect(decoded.role).toBe('admin');
  });

  it('is idempotent when called multiple times for the same admin email', async () => {
    const first = await seedAdmin({
      email: 'admin@example.com',
      password: 'AdminSeedPassword123!',
    });
    expect(first.created).toBe(true);

    const second = await seedAdmin({
      email: 'ADMIN@example.com',
      password: 'AdminSeedPassword123!',
    });
    expect(second.created).toBe(false);
    expect(second.user.role).toBe('admin');

    const count = await User.countDocuments({ email: 'admin@example.com' });
    expect(count).toBe(1);
  });

  it('throws an error when admin email or password is missing', async () => {
    await expect(seedAdmin({ email: '', password: 'AdminSeedPassword123!' })).rejects.toThrow(/email/i);
    await expect(seedAdmin({ email: 'admin@example.com', password: '' })).rejects.toThrow(/password/i);
  });
});
