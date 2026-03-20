require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const authRoutes      = require('./routes/auth');
const patientRoutes   = require('./routes/patients');
const encounterRoutes = require('./routes/encounters');
const billingRoutes   = require('./routes/billing');
const {
  labRouter, pharmacyRouter, ipdRouter, otRouter,
  hrRouter, inventoryRouter, reportsRouter
} = require('./routes/modules');

const { errorHandler, notFound } = require('./middleware/response');
const { pool } = require('./config/database');

const app = express();

// ─── SECURITY ──────────────────────────────────────────────
app.use(helmet());
app.set('trust proxy', 1);

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500,
  message: { success: false, message: 'Too many requests, please try again later.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: 'Too many login attempts.' }
});

app.use('/api/', limiter);
app.use('/api/auth/login', authLimiter);

// ─── MIDDLEWARE ─────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// ─── HEALTH CHECK ───────────────────────────────────────────
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'UHI HMIS API',
      version: '1.0.0',
      hospital: 'Uganda Heart Institute',
      database: 'connected',
    });
  } catch (err) {
    res.status(503).json({ status: 'error', database: 'disconnected', error: err.message });
  }
});

// ─── API ROUTES ─────────────────────────────────────────────
app.use('/api/auth',         authRoutes);
app.use('/api/patients',     patientRoutes);
app.use('/api/encounters',   encounterRoutes);
app.use('/api/billing',      billingRoutes);
app.use('/api/lab',          labRouter);
app.use('/api/pharmacy',     pharmacyRouter);
app.use('/api/ipd',          ipdRouter);
app.use('/api/ot',           otRouter);
app.use('/api/hr',           hrRouter);
app.use('/api/inventory',    inventoryRouter);
app.use('/api/reports',      reportsRouter);

// Reference / lookup routes
app.get('/api/departments', async (req, res) => {
  const { query } = require('./config/database');
  const result = await query('SELECT id, code, name, location FROM departments WHERE is_active=TRUE ORDER BY name');
  res.json({ success: true, data: result.rows });
});

app.get('/api/staff/doctors', async (req, res) => {
  const { query } = require('./config/database');
  const result = await query(
    `SELECT s.id, s.title, s.first_name, s.last_name, s.designation, s.specialization, d.name as dept_name
     FROM staff s LEFT JOIN departments d ON d.id = s.department_id
     WHERE s.status = 'Active' ORDER BY s.first_name`
  );
  res.json({ success: true, data: result.rows });
});

app.get('/api/icd-codes', async (req, res) => {
  const { query } = require('./config/database');
  const { search } = req.query;
  const params = search ? [`%${search}%`] : [];
  const where = search ? 'WHERE code ILIKE $1 OR description ILIKE $1' : '';
  const result = await query(`SELECT id, code, description, category FROM icd_codes ${where} ORDER BY code LIMIT 50`, params);
  res.json({ success: true, data: result.rows });
});

// ─── ERROR HANDLERS ─────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ─── START ───────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════╗
║       Uganda Heart Institute HMIS API             ║
║       Server running on port ${PORT}                 ║
║       Environment: ${(process.env.NODE_ENV || 'development').padEnd(15)}            ║
╚═══════════════════════════════════════════════════╝
  `);
});

module.exports = app;
