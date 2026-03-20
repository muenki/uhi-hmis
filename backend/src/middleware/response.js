// Standard API response helpers
const ok = (res, data, message = 'Success', statusCode = 200) =>
  res.status(statusCode).json({ success: true, message, data });

const created = (res, data, message = 'Created successfully') =>
  res.status(201).json({ success: true, message, data });

const paginated = (res, data, total, page, limit) =>
  res.status(200).json({
    success: true,
    data,
    pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) }
  });

const fail = (res, message, statusCode = 400, errors = null) =>
  res.status(statusCode).json({ success: false, message, errors });

// Global error handler
const errorHandler = (err, req, res, next) => {
  console.error(`[ERROR] ${req.method} ${req.path}:`, err.message);

  if (err.code === '23505') { // Postgres unique violation
    return fail(res, 'A record with this value already exists', 409);
  }
  if (err.code === '23503') { // Foreign key violation
    return fail(res, 'Referenced record does not exist', 400);
  }
  if (err.code === '22P02') { // Invalid UUID
    return fail(res, 'Invalid ID format', 400);
  }

  return res.status(500).json({
    success: false,
    message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message
  });
};

// 404 handler
const notFound = (req, res) =>
  fail(res, `Route ${req.method} ${req.path} not found`, 404);

// Async wrapper to catch promise rejections
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { ok, created, paginated, fail, errorHandler, notFound, asyncHandler };
