const mongoose = require('mongoose');
const AppError = require('./AppError');

function validateObjectId(id, label = 'ID') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label}`, 400);
  }
}

function requireNonEmptyString(value, fieldName) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new AppError(`${fieldName} is required`, 400);
  }
  return value.trim();
}

function parseValidDate(value, fieldName) {
  if (value === null || value === undefined || value === '') {
    throw new AppError(`${fieldName} is required`, 400);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new AppError(`${fieldName} must be a valid date`, 400);
  }
  return date;
}

function parseNonNegativeNumber(value, fieldName) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new AppError(`${fieldName} must be a non-negative number`, 400);
  }
  return value;
}

function parseIntegerWithMin(value, fieldName, minValue) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < minValue) {
    throw new AppError(`${fieldName} must be a whole number of at least ${minValue}`, 400);
  }
  return value;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  validateObjectId,
  requireNonEmptyString,
  parseValidDate,
  parseNonNegativeNumber,
  parseIntegerWithMin,
  escapeRegex,
};
