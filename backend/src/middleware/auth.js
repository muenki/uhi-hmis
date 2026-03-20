const jwt = require('jsonwebtoken');
const { query } = require('../config/database');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'uhi_hmis_secret_key_2025');

    // Fetch fresh user from DB
    const result = await query(
      `SELECT u.id, u.username, u.role, u.is_active,
              s.first_name, s.last_name, s.title, s.department_id, s.designation
       FROM users u
       LEFT JOIN staff s ON s.id = u.staff_id
       WHERE u.id = $1`,
      [decoded.userId]
    );

    if (!result.rows.length || !result.rows[0].is_active) {
      return res.status(401).json({ success: false, message: 'User not found or inactive' });
    }

    req.user = result.rows[0];
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token expired' });
    }
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

// Role-based authorization
const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: `Access denied. Required role: ${roles.join(' or ')}`
    });
  }
  next();
};

// Audit logger
const logAction = (action, entity) => async (req, res, next) => {
  res.on('finish', async () => {
    if (res.statusCode < 400) {
      try {
        await query(
          `INSERT INTO audit_logs (user_id, action, entity, entity_id, ip_address, user_agent)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [req.user?.id, action, entity, req.params?.id || res.locals?.createdId,
           req.ip, req.get('user-agent')]
        );
      } catch (e) { /* non-blocking */ }
    }
  });
  next();
};

module.exports = { authenticate, authorize, logAction };
