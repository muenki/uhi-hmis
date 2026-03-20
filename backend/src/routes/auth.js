const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../config/database');
const { ok, fail, asyncHandler } = require('../middleware/response');
const { authenticate } = require('../middleware/auth');

const JWT_SECRET = process.env.JWT_SECRET || 'uhi_hmis_secret_key_2025';
const JWT_EXPIRES = process.env.JWT_EXPIRES_IN || '8h';

// POST /api/auth/login
router.post('/login', asyncHandler(async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return fail(res, 'Username and password are required');
  }

  const result = await query(
    `SELECT u.id, u.username, u.password_hash, u.role, u.is_active,
            u.failed_attempts, u.locked_until,
            s.id as staff_id, s.first_name, s.last_name, s.title,
            s.designation, s.department_id, s.photo_url
     FROM users u
     LEFT JOIN staff s ON s.id = u.staff_id
     WHERE u.username = $1`,
    [username]
  );

  if (!result.rows.length) {
    return fail(res, 'Invalid username or password', 401);
  }

  const user = result.rows[0];

  // Check if locked
  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    return fail(res, 'Account is temporarily locked. Please try again later.', 403);
  }

  if (!user.is_active) {
    return fail(res, 'Your account has been deactivated. Contact HR.', 403);
  }

  const passwordMatch = await bcrypt.compare(password, user.password_hash);

  if (!passwordMatch) {
    // Increment failed attempts
    const attempts = user.failed_attempts + 1;
    const lockUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
    await query(
      'UPDATE users SET failed_attempts = $1, locked_until = $2 WHERE id = $3',
      [attempts, lockUntil, user.id]
    );
    return fail(res, 'Invalid username or password', 401);
  }

  // Reset failed attempts, update last login
  await query(
    'UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login = NOW() WHERE id = $1',
    [user.id]
  );

  // Fetch department name
  let departmentName = null;
  if (user.department_id) {
    const dept = await query('SELECT name FROM departments WHERE id = $1', [user.department_id]);
    departmentName = dept.rows[0]?.name;
  }

  const payload = { userId: user.id, username: user.username, role: user.role };
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES });
  const refreshToken = jwt.sign({ userId: user.id }, process.env.JWT_REFRESH_SECRET || JWT_SECRET, { expiresIn: '7d' });

  // Store refresh token
  await query(
    `INSERT INTO refresh_tokens (user_id, token, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '7 days')`,
    [user.id, refreshToken]
  );

  return ok(res, {
    token,
    refreshToken,
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      name: `${user.title || ''} ${user.first_name || ''} ${user.last_name || ''}`.trim(),
      firstName: user.first_name,
      lastName: user.last_name,
      designation: user.designation,
      departmentId: user.department_id,
      departmentName,
    }
  }, 'Login successful');
}));

// POST /api/auth/refresh
router.post('/refresh', asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return fail(res, 'Refresh token required');

  const secret = process.env.JWT_REFRESH_SECRET || JWT_SECRET;
  const decoded = jwt.verify(refreshToken, secret);

  const result = await query(
    'SELECT * FROM refresh_tokens WHERE user_id = $1 AND token = $2 AND expires_at > NOW()',
    [decoded.userId, refreshToken]
  );

  if (!result.rows.length) return fail(res, 'Invalid or expired refresh token', 401);

  const userResult = await query(
    `SELECT u.id, u.username, u.role, s.first_name, s.last_name
     FROM users u LEFT JOIN staff s ON s.id = u.staff_id WHERE u.id = $1`,
    [decoded.userId]
  );

  const user = userResult.rows[0];
  const token = jwt.sign({ userId: user.id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES });

  return ok(res, { token }, 'Token refreshed');
}));

// POST /api/auth/logout
router.post('/logout', authenticate, asyncHandler(async (req, res) => {
  await query('DELETE FROM refresh_tokens WHERE user_id = $1', [req.user.id]);
  return ok(res, null, 'Logged out successfully');
}));

// GET /api/auth/me
router.get('/me', authenticate, asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT u.id, u.username, u.role, u.last_login,
            s.id as staff_id, s.title, s.first_name, s.last_name,
            s.designation, s.phone, s.email,
            d.name as department_name
     FROM users u
     LEFT JOIN staff s ON s.id = u.staff_id
     LEFT JOIN departments d ON d.id = s.department_id
     WHERE u.id = $1`,
    [req.user.id]
  );
  return ok(res, result.rows[0]);
}));

// POST /api/auth/change-password
router.post('/change-password', authenticate, asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return fail(res, 'Both current and new password are required');
  }
  if (newPassword.length < 8) {
    return fail(res, 'New password must be at least 8 characters');
  }

  const result = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  const match = await bcrypt.compare(currentPassword, result.rows[0].password_hash);

  if (!match) return fail(res, 'Current password is incorrect', 401);

  const hash = await bcrypt.hash(newPassword, 12);
  await query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [hash, req.user.id]);

  return ok(res, null, 'Password changed successfully');
}));

module.exports = router;
