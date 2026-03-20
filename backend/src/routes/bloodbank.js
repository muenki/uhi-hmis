const express = require('express');
const router  = express.Router();
const { query, withTransaction } = require('../config/database');
const { ok, created, paginated, fail, asyncHandler } = require('../middleware/response');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

// ── GET /api/blood/inventory — current blood stock
router.get('/inventory', asyncHandler(async (req, res) => {
  const { bloodGroup, component, status } = req.query;
  const params = [];
  const conditions = [];

  if (bloodGroup) { params.push(bloodGroup); conditions.push(`b.blood_group = $${params.length}`); }
  if (component)  { params.push(component);  conditions.push(`b.component = $${params.length}`); }
  if (status)     { params.push(status);     conditions.push(`b.status = $${params.length}`); }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

  const result = await query(
    `SELECT b.*,
            d.full_name as donor_name,
            p.first_name || ' ' || p.last_name as cross_matched_patient
     FROM blood_inventory b
     LEFT JOIN blood_donors d ON d.id = b.donor_id
     LEFT JOIN patients p ON p.id = b.cross_matched_for
     ${where}
     ORDER BY b.expiry_date ASC`,
    params
  );
  return ok(res, result.rows);
}));

// ── GET /api/blood/summary — stock summary by group
router.get('/summary', asyncHandler(async (req, res) => {
  const [byGroup, expiringSoon, issued] = await Promise.all([
    query(`
      SELECT blood_group, component,
             COUNT(*) FILTER (WHERE status = 'Available') as available,
             COUNT(*) FILTER (WHERE status = 'Cross-matched') as cross_matched,
             COUNT(*) FILTER (WHERE status = 'Expired' OR (expiry_date < NOW() AND status = 'Available')) as expired,
             COUNT(*) FILTER (WHERE status = 'Issued') as issued_total
      FROM blood_inventory
      GROUP BY blood_group, component
      ORDER BY blood_group, component`),
    query(`
      SELECT bag_number, blood_group, component, expiry_date, status
      FROM blood_inventory
      WHERE status = 'Available' AND expiry_date BETWEEN NOW() AND NOW() + INTERVAL '3 days'
      ORDER BY expiry_date`),
    query(`
      SELECT COUNT(*) as count FROM blood_issues WHERE issued_at::date = CURRENT_DATE`),
  ]);

  return ok(res, {
    byGroup: byGroup.rows,
    expiringSoon: expiringSoon.rows,
    issuedToday: parseInt(issued.rows[0]?.count || 0),
  });
}));

// ── GET /api/blood/donors — donor list
router.get('/donors', asyncHandler(async (req, res) => {
  const { search, bloodGroup } = req.query;
  const params = [];
  const conditions = [];

  if (search) {
    params.push(`%${search}%`);
    conditions.push(`(d.full_name ILIKE $${params.length} OR d.donor_number ILIKE $${params.length})`);
  }
  if (bloodGroup) { params.push(bloodGroup); conditions.push(`d.blood_group = $${params.length}`); }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

  const result = await query(
    `SELECT d.*,
            COUNT(bi.id) as total_donations
     FROM blood_donors d
     LEFT JOIN blood_inventory bi ON bi.donor_id = d.id
     ${where}
     GROUP BY d.id ORDER BY d.full_name`,
    params
  );
  return ok(res, result.rows);
}));

// ── POST /api/blood/donors — register new donor
router.post('/donors', asyncHandler(async (req, res) => {
  const { fullName, bloodGroup, phone, dateOfBirth, gender } = req.body;
  if (!fullName || !bloodGroup) return fail(res, 'Name and blood group are required');

  const year = new Date().getFullYear();
  const countRes = await query(`SELECT COUNT(*) FROM blood_donors WHERE donor_number LIKE $1`, [`DON/${year}/%`]);
  const donorNumber = `DON/${year}/${String(parseInt(countRes.rows[0].count) + 1).padStart(4, '0')}`;

  const result = await query(
    `INSERT INTO blood_donors (donor_number, full_name, blood_group, phone, date_of_birth, gender)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [donorNumber, fullName, bloodGroup, phone, dateOfBirth||null, gender]
  );
  return created(res, result.rows[0], `Donor ${donorNumber} registered`);
}));

// ── POST /api/blood/inventory — add blood unit (after donation/receipt)
router.post('/inventory', asyncHandler(async (req, res) => {
  const { donorId, bloodGroup, component, collectionDate, expiryDate, volumeMl, notes } = req.body;
  if (!bloodGroup || !expiryDate) return fail(res, 'Blood group and expiry date are required');

  const year = new Date().getFullYear();
  const countRes = await query(`SELECT COUNT(*) FROM blood_inventory WHERE bag_number LIKE $1`, [`BAG/${year}/%`]);
  const bagNumber = `BAG/${year}/${String(parseInt(countRes.rows[0].count) + 1).padStart(5, '0')}`;

  const result = await query(
    `INSERT INTO blood_inventory
       (bag_number, blood_group, component, donor_id, collection_date, expiry_date, volume_ml, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [bagNumber, bloodGroup, component||'Whole Blood', donorId||null,
     collectionDate||null, expiryDate, volumeMl||450, notes]
  );
  return created(res, result.rows[0], `Blood unit ${bagNumber} added to inventory`);
}));

// ── POST /api/blood/crossmatch — mark a unit as cross-matched
router.post('/crossmatch', asyncHandler(async (req, res) => {
  const { bagId, patientId, crossMatchResult } = req.body;
  if (!bagId || !patientId) return fail(res, 'Bag ID and patient ID required');

  const bagCheck = await query('SELECT status FROM blood_inventory WHERE id = $1', [bagId]);
  if (!bagCheck.rows.length) return fail(res, 'Blood unit not found', 404);
  if (bagCheck.rows[0].status !== 'Available') return fail(res, `Unit is ${bagCheck.rows[0].status} — not available`);

  const result = await query(
    `UPDATE blood_inventory
     SET status = 'Cross-matched', cross_matched_for = $1
     WHERE id = $2 RETURNING *`,
    [patientId, bagId]
  );

  return ok(res, result.rows[0], `Unit cross-matched — result: ${crossMatchResult || 'Compatible'}`);
}));

// ── POST /api/blood/issue — issue blood to patient
router.post('/issue', asyncHandler(async (req, res) => {
  const { bagId, patientId, encounterId, requestedBy } = req.body;
  if (!bagId || !patientId) return fail(res, 'Bag ID and patient ID required');

  const bagCheck = await query('SELECT * FROM blood_inventory WHERE id = $1', [bagId]);
  if (!bagCheck.rows.length) return fail(res, 'Blood unit not found', 404);
  const bag = bagCheck.rows[0];
  if (!['Available', 'Cross-matched'].includes(bag.status)) {
    return fail(res, `Unit cannot be issued — current status: ${bag.status}`);
  }

  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO blood_issues
         (bag_id, patient_id, encounter_id, requested_by, issued_by, cross_match_result, status)
       VALUES ($1,$2,$3,$4,$5,'Compatible','Issued')`,
      [bagId, patientId, encounterId||null, requestedBy||null, req.user.staff_id]
    );
    await client.query(`UPDATE blood_inventory SET status='Issued' WHERE id=$1`, [bagId]);
  });

  return ok(res, {
    bagNumber: bag.bag_number,
    bloodGroup: bag.blood_group,
    component: bag.component,
  }, `Blood unit ${bag.bag_number} issued to patient`);
}));

// ── GET /api/blood/issues — issue history
router.get('/issues', asyncHandler(async (req, res) => {
  const { patientId, date } = req.query;
  const params = [];
  const conditions = [];

  if (patientId) { params.push(patientId); conditions.push(`bi2.patient_id = $${params.length}`); }
  if (date)      { params.push(date);      conditions.push(`bi2.issued_at::date = $${params.length}`); }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

  const result = await query(
    `SELECT bi2.*,
            b.bag_number, b.blood_group, b.component,
            p.first_name || ' ' || p.last_name as patient_name,
            p.patient_number
     FROM blood_issues bi2
     JOIN blood_inventory b ON b.id = bi2.bag_id
     JOIN patients p ON p.id = bi2.patient_id
     ${where}
     ORDER BY bi2.issued_at DESC LIMIT 50`,
    params
  );
  return ok(res, result.rows);
}));

// ── PATCH /api/blood/issues/:id/transfusion — record transfusion outcome
router.patch('/issues/:id/transfusion', asyncHandler(async (req, res) => {
  const { transfusionStarted, transfusionEnded, transfusionReaction } = req.body;

  const result = await query(
    `UPDATE blood_issues
     SET transfusion_started = $1, transfusion_ended = $2,
         transfusion_reaction = $3, status = 'Transfused'
     WHERE id = $4 RETURNING *`,
    [transfusionStarted||null, transfusionEnded||null, transfusionReaction, req.params.id]
  );
  if (!result.rows.length) return fail(res, 'Issue record not found', 404);
  return ok(res, result.rows[0], 'Transfusion recorded');
}));

// ── GET /api/blood/expiring — units expiring in next 7 days
router.get('/expiring', asyncHandler(async (req, res) => {
  const result = await query(`
    SELECT bag_number, blood_group, component, expiry_date,
           EXTRACT(DAY FROM expiry_date - NOW()) as days_left
    FROM blood_inventory
    WHERE status = 'Available' AND expiry_date BETWEEN NOW() AND NOW() + INTERVAL '7 days'
    ORDER BY expiry_date`
  );
  return ok(res, result.rows);
}));

module.exports = router;
