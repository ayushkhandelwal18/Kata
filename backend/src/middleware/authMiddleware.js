const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const AppError = require('../utils/AppError');
const { getJwtSecret } = require('../config/env');

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Authentication token is required', 401));
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return next(new AppError('Authentication token is required', 401));
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded || !decoded.id || !mongoose.Types.ObjectId.isValid(decoded.id) || !decoded.role) {
      return next(new AppError('Invalid authentication token', 401));
    }

    req.user = {
      id: decoded.id,
      role: decoded.role,
    };
    return next();
  } catch (error) {
    return next(new AppError('Invalid or expired authentication token', 401));
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return next(new AppError('Admin access required', 403));
  }
  return next();
}

module.exports = {
  authenticate,
  requireAdmin,
};
