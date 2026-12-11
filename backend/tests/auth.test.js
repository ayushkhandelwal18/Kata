const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

const app = require('../src/app');
const User = require('../src/models/User');

describe('Auth API (/api/auth)', () => {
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

  describe('POST /api/auth/register', () => {
    it('registers a new user, hashes password with bcrypt, and returns a JWT token', async () => {
      const payload = {
        name: 'Alice Smith',
        email: 'alice@example.com',
        password: 'Password123!',
      };

      const res = await request(app).post('/api/auth/register').send(payload);

      expect(res.status).toBe(201);
      expect(res.body.token).toBeTruthy();
      expect(res.body.user).toEqual({
        id: expect.any(String),
        name: 'Alice Smith',
        email: 'alice@example.com',
        role: 'user',
      });
      expect(res.body.user.password).toBeUndefined();
      expect(res.body.user.passwordHash).toBeUndefined();

      const savedUser = await User.findOne({ email: 'alice@example.com' });
      expect(savedUser).not.toBeNull();
      expect(savedUser.passwordHash).not.toBe('Password123!');
      const passwordMatches = await bcrypt.compare('Password123!', savedUser.passwordHash);
      expect(passwordMatches).toBe(true);

      const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
      expect(decoded.id).toBe(res.body.user.id);
      expect(decoded.role).toBe('user');
    });

    it('ignores any role provided in request body and always assigns standard user role', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Mallory',
        email: 'mallory@example.com',
        password: 'Password123!',
        role: 'admin',
      });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('user');

      const savedUser = await User.findOne({ email: 'mallory@example.com' });
      expect(savedUser.role).toBe('user');

      const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
      expect(decoded.role).toBe('user');
    });

    it('normalizes email and rejects duplicate registrations case-insensitively', async () => {
      const firstRes = await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: '  Alice@Example.COM  ',
        password: 'Password123!',
      });
      expect(firstRes.status).toBe(201);
      expect(firstRes.body.user.email).toBe('alice@example.com');

      const duplicateRes = await request(app).post('/api/auth/register').send({
        name: 'Alice Duplicate',
        email: 'alice@example.com',
        password: 'Password123!',
      });
      expect(duplicateRes.status).toBe(409);
      expect(duplicateRes.body.error).toMatch(/already/i);
    });

    it('rejects missing required fields with 400', async () => {
      const res = await request(app).post('/api/auth/register').send({
        email: 'noname@example.com',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeTruthy();
    });

    it('rejects invalid email format with 400', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Bad Email',
        email: 'not-an-email',
        password: 'Password123!',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/email/i);
    });

    it('rejects short passwords under 6 characters with 400', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Short Pass',
        email: 'short@example.com',
        password: '12345',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/password/i);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      const passwordHash = await bcrypt.hash('UserPass123!', 10);
      await User.create({
        name: 'Bob User',
        email: 'bob@example.com',
        passwordHash,
        role: 'user',
      });

      const adminHash = await bcrypt.hash('AdminPass123!', 10);
      await User.create({
        name: 'Site Admin',
        email: 'admin@example.com',
        passwordHash: adminHash,
        role: 'admin',
      });
    });

    it('logs in a valid user and returns JWT token and sanitized user info', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'UserPass123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeTruthy();
      expect(res.body.user).toEqual({
        id: expect.any(String),
        name: 'Bob User',
        email: 'bob@example.com',
        role: 'user',
      });
      expect(res.body.user.passwordHash).toBeUndefined();

      const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
      expect(decoded.id).toBe(res.body.user.id);
      expect(decoded.role).toBe('user');
    });

    it('matches email case-insensitively with whitespace trimmed', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: '  BOB@Example.COM ',
        password: 'UserPass123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe('bob@example.com');
    });

    it('returns admin role in response and JWT for admin users', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'admin@example.com',
        password: 'AdminPass123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.user.role).toBe('admin');

      const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
      expect(decoded.role).toBe('admin');
    });

    it('rejects unknown email with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'unknown@example.com',
        password: 'UserPass123!',
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/invalid/i);
    });

    it('rejects wrong password with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'WrongPassword!',
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/invalid/i);
    });

    it('rejects missing email or password with 400', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeTruthy();
    });
  });
});
