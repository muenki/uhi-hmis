const express = require('express');
const router  = express.Router();
const { query, withTransaction } = require('../config/database');
const { ok, created, paginated, fail, asyncHandler } = require('../middleware/response');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

// ════════════════════════════════════════════════════════════
// NHIF / INSURANCE CLAIMS
// ════════════════════════════════════════════════════════════

// GET /api/claims — list all insurance claims
router.get('/', asyncHandler(async (req, res) => {
  const { status, insuranceId, dateFrom, dateTo, page = 1, limit = 25 } = req.query;
  const offset = (page - 1) * limit;
  const params = [];
  const conditions = ["b.status IN ('Billed','Partial')"];

  if (insuranceId) { params.push(insuranceId); conditions.push(`ic.id = $${params.length}`); }
  if (status)      { params.push(status);      conditions.push(`b.status = $${params.length}`); }
  if (dateFrom)    { params.push(dateFrom);     conditions.push(`b.bill_date >= $${params.length}`); }
  if (dateTo)      { params.push(dateTo);       conditions.push(`b.bill_date <= $${params.length}`); }

  const where = 'WHERE ' + conditions.join(' AND ');
  const count = await query(
    `SELECT COUNT(*) FROM bills b
     LEFT JOIN patient_sponsors ps ON ps.id = b.sponsor_id
     LEFT JOIN insurance_companies ic ON ic.id = ps.insurance_company_id
     ${where}`, params
  );

  params.push(parseInt(limit), offset);
  const result = await query(
    `SELECT b.id, b.bill_number, b.bill_date, b.total, b.amount_paid, b.balance, b.status,
            p.first_name || ' ' || p.last_name as patient_name, p.patient_number,
            ps.policy_number, ps.claim_number, ps.sponsor_type,
            ic.name as insurer_name, ic.code as insurer_code
     FROM bills b
     JOIN patients p ON p.id = b.patient_id
     LEFT JOIN patient_sponsors ps ON ps.id = b.sponsor_id
     LEFT JOIN insurance_companies ic ON ic.id = ps.insurance_company_id
     ${where}
     ORDER BY b.bill_date DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return paginated(res, result.rows, parseInt(count.rows[0].count), page, limit);
}));

// GET /api/claims/summary — claims dashboard
router.get('/summary', asyncHandler(async (req, res) => {
  const [outstanding, byInsurer, recentPayments] = await Promise.all([
    query(`
      SELECT ic.name as insurer, ic.code,
             COUNT(b.id) as claim_count,
             SUM(b.balance) as outstanding_amount,
             SUM(b.total) as billed_amount
      FROM bills b
      LEFT JOIN patient_sponsors ps ON ps.id = b.sponsor_id
      LEFT JOIN insurance_companies ic ON ic.id = ps.insurance_company_id
      WHERE b.status IN ('Billed','Partial') AND ic.id IS NOT NULL
      GROUP BY ic.id, ic.name, ic.code
      ORDER BY outstanding_amount DESC`),
    query(`SELECT SUM(balance) as total_outstanding FROM bills WHERE status IN ('Billed','Partial')`),
    query(`
      SELECT pay.payment_date, pay.amount, pay.payment_method, pay.claim_number,
             p.first_name || ' ' || p.last_name as patient_name, b.bill_number
      FROM payments pay
      JOIN bills b ON b.id = pay.bill_id
      JOIN patients p ON p.id = b.patient_id
      WHERE pay.payment_method = 'Insurance'
      ORDER BY pay.payment_date DESC LIMIT 10`),
  ]);

  return ok(res, {
    totalOutstanding: parseFloat(outstanding.rows[0]?.total_outstanding || 0),
    byInsurer: outstanding.rows,
    recentInsurancePayments: recentPayments.rows,
  });
}));

// POST /api/claims/:billId/submit — mark claim as submitted to insurer
router.post('/:billId/submit', asyncHandler(async (req, res) => {
  const { claimNumber, submittedTo, submissionDate, notes } = req.body;

  // Update the sponsor record with claim number
  const billResult = await query('SELECT sponsor_id FROM bills WHERE id = $1', [req.params.billId]);
  if (!billResult.rows.length) return fail(res, 'Bill not found', 404);

  if (billResult.rows[0].sponsor_id) {
    await query(
      'UPDATE patient_sponsors SET claim_number = $1 WHERE id = $2',
      [claimNumber, billResult.rows[0].sponsor_id]
    );
  }

  // Log in audit
  await query(
    `INSERT INTO audit_logs (user_id, action, entity, entity_id, new_data)
     VALUES ($1, 'CLAIM_SUBMITTED', 'bills', $2, $3)`,
    [req.user.id, req.params.billId,
     JSON.stringify({ claimNumber, submittedTo, submissionDate, notes })]
  );

  return ok(res, { claimNumber }, `Claim ${claimNumber} submitted to ${submittedTo}`);
}));

// POST /api/claims/:billId/preauth — pre-authorisation request
router.post('/:billId/preauth', asyncHandler(async (req, res) => {
  const { authCode, approvedAmount, approvedServices, expiryDate } = req.body;

  await query(
    `INSERT INTO audit_logs (user_id, action, entity, entity_id, new_data)
     VALUES ($1, 'PREAUTH_RECEIVED', 'bills', $2, $3)`,
    [req.user.id, req.params.billId,
     JSON.stringify({ authCode, approvedAmount, approvedServices, expiryDate })]
  );

  return ok(res, { authCode, approvedAmount }, `Pre-auth ${authCode} recorded. Approved: UGX ${parseFloat(approvedAmount).toLocaleString()}`);
}));

// GET /api/claims/insurers — list insurers with credit balance
router.get('/insurers', asyncHandler(async (req, res) => {
  const result = await query(`
    SELECT ic.*,
           COUNT(b.id) FILTER (WHERE b.status IN ('Billed','Partial')) as open_claims,
           COALESCE(SUM(b.balance) FILTER (WHERE b.status IN ('Billed','Partial')), 0) as outstanding
    FROM insurance_companies ic
    LEFT JOIN patient_sponsors ps ON ps.insurance_company_id = ic.id
    LEFT JOIN bills b ON b.sponsor_id = ps.id
    WHERE ic.is_active = TRUE
    GROUP BY ic.id ORDER BY ic.name`
  );
  return ok(res, result.rows);
}));


// ════════════════════════════════════════════════════════════
// CSSD — Central Sterile Services Department
// ════════════════════════════════════════════════════════════

// Inline schema for CSSD (creates tables on first run if needed)
const initCssd = async () => {
  await query(`
    CREATE TABLE IF NOT EXISTS cssd_instrument_sets (
      id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      set_code    VARCHAR(30) UNIQUE NOT NULL,
      set_name    VARCHAR(200) NOT NULL,
      description TEXT,
      item_count  INT DEFAULT 0,
      is_active   BOOLEAN DEFAULT TRUE,
      created_at  TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS cssd_cycles (
      id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      set_id          UUID NOT NULL REFERENCES cssd_instrument_sets(id),
      cycle_number    VARCHAR(50) NOT NULL,
      status          VARCHAR(30) DEFAULT 'Received', -- Received, Decontaminated, Packed, Sterilised, Dispatched
      received_at     TIMESTAMPTZ DEFAULT NOW(),
      decontam_at     TIMESTAMPTZ,
      packed_at       TIMESTAMPTZ,
      sterilised_at   TIMESTAMPTZ,
      dispatched_at   TIMESTAMPTZ,
      dispatched_to   VARCHAR(200),
      autoclave_id    VARCHAR(50),
      cycle_temp      NUMERIC(5,1),
      cycle_pressure  NUMERIC(5,2),
      cycle_duration  INT,
      biological_indicator VARCHAR(20),
      processed_by    UUID REFERENCES staff(id),
      notes           TEXT,
      created_at      TIMESTAMPTZ DEFAULT NOW()
    );
  `);
};

// GET /api/cssd/sets
router.get('/cssd/sets', asyncHandler(async (req, res) => {
  await initCssd();
  const result = await query('SELECT * FROM cssd_instrument_sets WHERE is_active = TRUE ORDER BY set_name');
  return ok(res, result.rows);
}));

// POST /api/cssd/sets
router.post('/cssd/sets', asyncHandler(async (req, res) => {
  await initCssd();
  const { setName, description, itemCount } = req.body;
  if (!setName) return fail(res, 'Set name required');
  const year = new Date().getFullYear();
  const countRes = await query(`SELECT COUNT(*) FROM cssd_instrument_sets WHERE set_code LIKE $1`, [`CSSD/${year}/%`]);
  const setCode = `CSSD/${year}/${String(parseInt(countRes.rows[0].count)+1).padStart(3,'0')}`;
  const result = await query(
    'INSERT INTO cssd_instrument_sets (set_code, set_name, description, item_count) VALUES ($1,$2,$3,$4) RETURNING *',
    [setCode, setName, description, itemCount || 0]
  );
  return created(res, result.rows[0]);
}));

// GET /api/cssd/cycles
router.get('/cssd/cycles', asyncHandler(async (req, res) => {
  await initCssd();
  const { status } = req.query;
  const where = status ? 'WHERE c.status = $1' : '';
  const result = await query(
    `SELECT c.*, s.set_name, s.set_code
     FROM cssd_cycles c JOIN cssd_instrument_sets s ON s.id = c.set_id
     ${where} ORDER BY c.created_at DESC LIMIT 50`,
    status ? [status] : []
  );
  return ok(res, result.rows);
}));

// POST /api/cssd/cycles — start new sterilisation cycle
router.post('/cssd/cycles', asyncHandler(async (req, res) => {
  await initCssd();
  const { setId, autoclaveId, cycleTemp, cyclePressure, cycleDuration, dispatchedTo } = req.body;
  if (!setId) return fail(res, 'Instrument set required');
  const year = new Date().getFullYear();
  const countRes = await query(`SELECT COUNT(*) FROM cssd_cycles WHERE cycle_number LIKE $1`, [`CYC/${year}/%`]);
  const cycleNumber = `CYC/${year}/${String(parseInt(countRes.rows[0].count)+1).padStart(4,'0')}`;
  const result = await query(
    `INSERT INTO cssd_cycles (set_id, cycle_number, autoclave_id, cycle_temp, cycle_pressure, cycle_duration, dispatched_to, processed_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [setId, cycleNumber, autoclaveId, cycleTemp, cyclePressure, cycleDuration, dispatchedTo, req.user.staff_id]
  );
  return created(res, result.rows[0], `Cycle ${cycleNumber} started`);
}));

// PATCH /api/cssd/cycles/:id/status — advance status
router.patch('/cssd/cycles/:id/status', asyncHandler(async (req, res) => {
  await initCssd();
  const { status } = req.body;
  const validStatuses = ['Received','Decontaminated','Packed','Sterilised','Dispatched'];
  if (!validStatuses.includes(status)) return fail(res, `Invalid status. Must be one of: ${validStatuses.join(', ')}`);

  const timeField = {
    Decontaminated: 'decontam_at',
    Packed:         'packed_at',
    Sterilised:     'sterilised_at',
    Dispatched:     'dispatched_at',
  }[status];

  const result = await query(
    `UPDATE cssd_cycles SET status = $1 ${timeField ? `, ${timeField} = NOW()` : ''} WHERE id = $2 RETURNING *`,
    [status, req.params.id]
  );
  if (!result.rows.length) return fail(res, 'Cycle not found', 404);
  return ok(res, result.rows[0], `Status updated to ${status}`);
}));


// ════════════════════════════════════════════════════════════
// EQUIPMENT / ASSET MANAGEMENT
// ════════════════════════════════════════════════════════════

const initAssets = async () => {
  await query(`
    CREATE TABLE IF NOT EXISTS assets (
      id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      asset_number    VARCHAR(30) UNIQUE NOT NULL,
      name            VARCHAR(200) NOT NULL,
      category        VARCHAR(100),
      brand           VARCHAR(100),
      model           VARCHAR(100),
      serial_number   VARCHAR(100),
      department_id   UUID REFERENCES departments(id),
      location        VARCHAR(200),
      purchase_date   DATE,
      purchase_cost   NUMERIC(14,2),
      current_value   NUMERIC(14,2),
      condition       VARCHAR(30) DEFAULT 'Good',
      status          VARCHAR(30) DEFAULT 'Active',
      warranty_expiry DATE,
      last_service    DATE,
      next_service    DATE,
      notes           TEXT,
      created_at      TIMESTAMPTZ DEFAULT NOW(),
      updated_at      TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS asset_maintenance (
      id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      asset_id     UUID NOT NULL REFERENCES assets(id),
      maint_type   VARCHAR(50),
      description  TEXT,
      cost         NUMERIC(12,2),
      performed_by VARCHAR(200),
      performed_at DATE DEFAULT CURRENT_DATE,
      next_due     DATE,
      status       VARCHAR(30) DEFAULT 'Completed',
      created_at   TIMESTAMPTZ DEFAULT NOW()
    );
  `);
};

router.get('/assets', asyncHandler(async (req, res) => {
  await initAssets();
  const { department, status, search } = req.query;
  const params = [];
  const conditions = [];
  if (search)     { params.push(`%${search}%`); conditions.push(`a.name ILIKE $${params.length}`); }
  if (department) { params.push(department);    conditions.push(`a.department_id = $${params.length}`); }
  if (status)     { params.push(status);        conditions.push(`a.status = $${params.length}`); }
  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const result = await query(
    `SELECT a.*, d.name as dept_name FROM assets a LEFT JOIN departments d ON d.id = a.department_id ${where} ORDER BY a.name`,
    params
  );
  return ok(res, result.rows);
}));

router.post('/assets', asyncHandler(async (req, res) => {
  await initAssets();
  const { name, category, brand, model, serialNumber, departmentId, location,
          purchaseDate, purchaseCost, warrantyExpiry, nextService } = req.body;
  if (!name) return fail(res, 'Asset name required');
  const year = new Date().getFullYear();
  const countRes = await query(`SELECT COUNT(*) FROM assets WHERE asset_number LIKE $1`, [`ASSET/${year}/%`]);
  const assetNumber = `ASSET/${year}/${String(parseInt(countRes.rows[0].count)+1).padStart(4,'0')}`;
  const result = await query(
    `INSERT INTO assets (asset_number, name, category, brand, model, serial_number, department_id,
       location, purchase_date, purchase_cost, current_value, warranty_expiry, next_service)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10,$11,$12) RETURNING *`,
    [assetNumber, name, category, brand, model, serialNumber, departmentId||null,
     location, purchaseDate||null, purchaseCost||0, warrantyExpiry||null, nextService||null]
  );
  return created(res, result.rows[0], `Asset ${assetNumber} registered`);
}));

router.post('/assets/:id/maintenance', asyncHandler(async (req, res) => {
  await initAssets();
  const { maintType, description, cost, performedBy, nextDue } = req.body;
  const result = await query(
    `INSERT INTO asset_maintenance (asset_id, maint_type, description, cost, performed_by, next_due)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [req.params.id, maintType||'Scheduled', description, cost||0, performedBy, nextDue||null]
  );
  // Update last_service and next_service on asset
  await query(
    'UPDATE assets SET last_service = CURRENT_DATE, next_service = $1, updated_at = NOW() WHERE id = $2',
    [nextDue||null, req.params.id]
  );
  return created(res, result.rows[0]);
}));

router.get('/assets/:id/maintenance', asyncHandler(async (req, res) => {
  await initAssets();
  const result = await query(
    'SELECT * FROM asset_maintenance WHERE asset_id = $1 ORDER BY performed_at DESC',
    [req.params.id]
  );
  return ok(res, result.rows);
}));


// ════════════════════════════════════════════════════════════
// PAYROLL PROCESSING
// ════════════════════════════════════════════════════════════

// GET /api/payroll/runs
router.get('/payroll/runs', asyncHandler(async (req, res) => {
  const result = await query(`
    SELECT pr.*,
           u.username as prepared_by_name,
           COUNT(pi2.id) as staff_count
    FROM payroll_runs pr
    LEFT JOIN users u ON u.id = pr.prepared_by
    LEFT JOIN payroll_items pi2 ON pi2.payroll_run_id = pr.id
    GROUP BY pr.id, u.username
    ORDER BY pr.period_year DESC, pr.period_month DESC`
  );
  return ok(res, result.rows);
}));

// POST /api/payroll/runs — initiate new payroll run
router.post('/payroll/runs', authorize('admin','hr','finance'), asyncHandler(async (req, res) => {
  const { month, year } = req.body;
  if (!month || !year) return fail(res, 'Month and year required');

  // Check no existing run
  const existing = await query(
    'SELECT id FROM payroll_runs WHERE period_month = $1 AND period_year = $2',
    [month, year]
  );
  if (existing.rows.length) return fail(res, `Payroll run for ${month}/${year} already exists`);

  const run = await withTransaction(async (client) => {
    const runRes = await client.query(
      'INSERT INTO payroll_runs (period_month, period_year, prepared_by) VALUES ($1,$2,$3) RETURNING *',
      [month, year, req.user.id]
    );
    const payrollRun = runRes.rows[0];

    // Load all active staff and compute salary
    const staff = await client.query(
      `SELECT s.id, s.basic_salary, s.first_name, s.last_name
       FROM staff s WHERE s.status = 'Active' AND s.basic_salary IS NOT NULL`
    );

    let totalGross = 0, totalDed = 0, totalNet = 0;

    for (const emp of staff.rows) {
      const basic   = parseFloat(emp.basic_salary || 0);
      const gross   = basic; // Can add allowances here

      // Uganda PAYE (simplified progressive rates 2024/25)
      // Monthly: 0-235,000: 0%, 235,001-335,000: 10%, 335,001-410,000: 20%, >410,000: 30%
      let paye = 0;
      if (gross > 410000)      paye = (gross - 410000) * 0.30 + (410000-335000)*0.20 + (335000-235000)*0.10;
      else if (gross > 335000) paye = (gross - 335000) * 0.20 + (335000-235000)*0.10;
      else if (gross > 235000) paye = (gross - 235000) * 0.10;

      const nssf = Math.min(gross * 0.05, 100000); // 5% employee contribution, capped
      const lst  = 9000; // Local Service Tax (flat monthly approximation)
      const totalDeductions = paye + nssf + lst;
      const net  = gross - totalDeductions;

      await client.query(
        `INSERT INTO payroll_items (payroll_run_id, staff_id, basic_salary, gross_salary, paye_tax, nssf, lst, net_salary)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [payrollRun.id, emp.id, basic, gross, Math.round(paye), Math.round(nssf), lst, Math.round(net)]
      );

      totalGross += gross;
      totalDed   += totalDeductions;
      totalNet   += net;
    }

    await client.query(
      `UPDATE payroll_runs SET total_gross=$1, total_deductions=$2, total_net=$3, status='Calculated' WHERE id=$4`,
      [Math.round(totalGross), Math.round(totalDed), Math.round(totalNet), payrollRun.id]
    );

    return { ...payrollRun, staff_count: staff.rows.length, total_gross: totalGross, total_net: totalNet };
  });

  return created(res, run, `Payroll for ${month}/${year} calculated for ${run.staff_count} staff`);
}));

// GET /api/payroll/runs/:id/items — payroll slips
router.get('/payroll/runs/:id/items', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT pi2.*, s.first_name, s.last_name, s.title, s.staff_number, s.designation,
            d.name as dept_name
     FROM payroll_items pi2
     JOIN staff s ON s.id = pi2.staff_id
     LEFT JOIN departments d ON d.id = s.department_id
     WHERE pi2.payroll_run_id = $1
     ORDER BY s.last_name`,
    [req.params.id]
  );
  return ok(res, result.rows);
}));

// PATCH /api/payroll/runs/:id/approve — HR or Finance approval
router.patch('/payroll/runs/:id/approve', authorize('admin','hr','finance'), asyncHandler(async (req, res) => {
  const { action } = req.body; // 'verify_hr' | 'verify_audit' | 'approve'
  const statusMap = {
    verify_hr:    'Verified_HR',
    verify_audit: 'Verified_Audit',
    approve:      'Approved',
  };
  if (!statusMap[action]) return fail(res, 'Invalid action');

  const result = await query(
    `UPDATE payroll_runs SET status = $1, approved_by = $2 WHERE id = $3 RETURNING *`,
    [statusMap[action], req.user.id, req.params.id]
  );
  if (!result.rows.length) return fail(res, 'Payroll run not found', 404);
  return ok(res, result.rows[0], `Payroll ${statusMap[action]}`);
}));

module.exports = router;
