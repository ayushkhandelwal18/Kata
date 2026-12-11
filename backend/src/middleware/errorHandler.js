const AppError = require('../utils/AppError');

function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  if (err && err.name === 'ValidationError') {
    return res.status(400).json({ error: err.message });
  }

  if (err && err.code === 11000) {
    return res.status(409).json({ error: 'Duplicate value violates unique constraint' });
  }

  return res.status(500).json({ error: 'Internal server error' });
}

module.exports = errorHandler;
