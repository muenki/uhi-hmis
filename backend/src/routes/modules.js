const express = require('express');
const { query, withTransaction } = require('../config/database');
const { ok, created, paginated, fail, asyncHandler } = require('../middleware/response');
const { authenticate } = require('../middleware/auth');
const { nextLabNumber, nextCaseNumber, nextPONumber } = require('../utils/numbering');

// ═══════════════════════════════════════════════════════════
// LABORATORY
// ═══════════════════════════════════════════════════════════
const labRouter = express.Router();
labRouter.use(authenticate);

labRouter.get('/tests', asyncHandler(async (req, res) => {
  const { category, search } = req.query;
  const conditions = ['is_active = TRUE'];
  const params = [];
  if (category) { params.push(category); conditions.push(`category = $${params.length}`); }
  if (search)   { params.push(`%${search}%`); conditions.push(`name ILIKE $${params.length}`); }
  const result = await query(`SELECT * FROM lab_test_catalog WHERE ${conditions.join(' AND ')} ORDER BY category, name`, params);
  return ok(res, result.rows);
}));

labRouter.get('/orders', asyncHandler(async (req, res) => {
  const { patientId, status, priority, date, page = 1, limit = 25 } = req.query;
  const offset = (page - 1) * limit;
  const params = [];
  const conditions = [];

  if (patientId) { params.push(patientId); conditions.push(`lo.patient_id = $${params.length}`); }
  if (date)      { params.push(date);      conditions.push(`lo.ordered_at::date = $${params.length}`); }
  if (priority)  { params.push(priority);  conditions.push(`lo.priority = $${params.length}`); }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const count = await query(`SELECT COUNT(*) FROM lab_orders lo ${where}`, params);
  params.push(parseInt(limit), offset);

  const result = await query(
    `SELECT lo.*,
            p.first_name || ' ' || p.last_name as patient_name, p.patient_number,
            s.title || ' ' || s.first_name || ' ' || s.last_name as ordered_by_name,
            (SELECT json_agg(json_build_object('id', li.id, 'test', tc.name,
               'status', li.status, 'flag', li.flag, 'result', li.result_value))
             FROM lab_order_items li JOIN lab_test_catalog tc ON tc.id = li.test_id
             WHERE li.lab_order_id = lo.id) as items
     FROM lab_orders lo
     JOIN patients p ON p.id = lo.patient_id
     LEFT JOIN staff s ON s.id = lo.ordered_by
     ${where}
     ORDER BY
       CASE lo.priority WHEN 'Critical' THEN 1 WHEN 'Urgent' THEN 2 ELSE 3 END,
       lo.ordered_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return paginated(res, result.rows, parseInt(count.rows[0].count), page, limit);
}));

labRouter.post('/orders', asyncHandler(async (req, res) => {
  const { encounterId, patientId, orderedBy, priority, clinicalNotes, tests } = req.body;
  if (!patientId || !tests?.length) return fail(res, 'Patient and tests required');

  const orderNumber = await nextLabNumber();
  const order = await withTransaction(async (client) => {
    const orderRes = await client.query(
      `INSERT INTO lab_orders (order_number, encounter_id, patient_id, ordered_by, priority, clinical_notes)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [orderNumber, encounterId || null, patientId, orderedBy || req.user.staff_id,
       priority || 'Routine', clinicalNotes]
    );
    const order = orderRes.rows[0];
    for (const testId of tests) {
      await client.query(
        'INSERT INTO lab_order_items (lab_order_id, test_id) VALUES ($1,$2)',
        [order.id, testId]
      );
    }
    return order;
  });
  return created(res, order, `Lab order ${orderNumber} created`);
}));

labRouter.patch('/items/:itemId/result', asyncHandler(async (req, res) => {
  const { resultValue, resultUnit, referenceRange, flag, resultNotes } = req.body;
  const result = await query(
    `UPDATE lab_order_items SET
       result_value=$1, result_unit=$2, reference_range=$3, flag=$4,
       result_notes=$5, status='Completed', result_at=NOW(), verified_by=$6, reported_at=NOW()
     WHERE id=$7 RETURNING *`,
    [resultValue, resultUnit, referenceRange, flag, resultNotes, req.user.staff_id, req.params.itemId]
  );
  if (!result.rows.length) return fail(res, 'Lab item not found', 404);
  return ok(res, result.rows[0]);
}));

labRouter.get('/dashboard', asyncHandler(async (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const [stats, pending, critical] = await Promise.all([
    query(`SELECT
             COUNT(*) FILTER (WHERE ordered_at::date = $1) as today_orders,
             COUNT(*) FILTER (WHERE status = 'Ordered') as pending,
             COUNT(*) FILTER (WHERE status = 'Processing') as processing
           FROM lab_orders WHERE ordered_at::date = $1`, [today]),
    query(`SELECT li.id, tc.name as test_name, li.status, lo.priority,
                  p.first_name || ' ' || p.last_name as patient_name
           FROM lab_order_items li
           JOIN lab_orders lo ON lo.id = li.lab_order_id
           JOIN lab_test_catalog tc ON tc.id = li.test_id
           JOIN patients p ON p.id = lo.patient_id
           WHERE li.status NOT IN ('Completed','Cancelled')
           ORDER BY CASE lo.priority WHEN 'Critical' THEN 1 WHEN 'Urgent' THEN 2 ELSE 3 END
           LIMIT 15`),
    query(`SELECT li.id, tc.name, li.result_value, li.flag, p.first_name || ' ' || p.last_name as patient
           FROM lab_order_items li
           JOIN lab_orders lo ON lo.id = li.lab_order_id
           JOIN lab_test_catalog tc ON tc.id = li.test_id
           JOIN patients p ON p.id = lo.patient_id
           WHERE li.flag IN ('critical_low','critical_high') AND li.result_at::date = $1`, [today]),
  ]);
  return ok(res, { stats: stats.rows[0], pendingTests: pending.rows, criticalResults: critical.rows });
}));

// ═══════════════════════════════════════════════════════════
// PHARMACY
// ═══════════════════════════════════════════════════════════
const pharmacyRouter = express.Router();
pharmacyRouter.use(authenticate);

pharmacyRouter.get('/drugs', asyncHandler(async (req, res) => {
  const { search, category } = req.query;
  const params = [];
  const conditions = ['dm.is_active = TRUE'];
  if (search)   { params.push(`%${search}%`); conditions.push(`dm.generic_name ILIKE $${params.length}`); }
  if (category) { params.push(category); conditions.push(`dm.category = $${params.length}`); }
  const result = await query(
    `SELECT dm.*, COALESCE(SUM(ps.quantity),0) as current_stock
     FROM drug_master dm
     LEFT JOIN pharmacy_stock ps ON ps.drug_id = dm.id
     WHERE ${conditions.join(' AND ')}
     GROUP BY dm.id ORDER BY dm.generic_name`,
    params
  );
  return ok(res, result.rows);
}));

pharmacyRouter.get('/stock', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT dm.id, dm.generic_name, dm.formulation, dm.strength, dm.category,
            dm.reorder_level,
            COALESCE(SUM(ps.quantity),0) as current_stock,
            MIN(ps.expiry_date) as earliest_expiry,
            CASE WHEN COALESCE(SUM(ps.quantity),0) = 0 THEN 'Out'
                 WHEN COALESCE(SUM(ps.quantity),0) <= dm.reorder_level THEN 'Low'
                 ELSE 'OK' END as stock_status
     FROM drug_master dm
     LEFT JOIN pharmacy_stock ps ON ps.drug_id = dm.id AND ps.quantity > 0
     WHERE dm.is_active = TRUE
     GROUP BY dm.id ORDER BY dm.generic_name`
  );
  return ok(res, result.rows);
}));

pharmacyRouter.get('/prescriptions', asyncHandler(async (req, res) => {
  const { status, date, page = 1, limit = 25 } = req.query;
  const offset = (page - 1) * limit;
  const params = [];
  const conditions = [];
  if (status) { params.push(status); conditions.push(`rx.status = $${params.length}`); }
  if (date)   { params.push(date);   conditions.push(`rx.prescribed_at::date = $${params.length}`); }
  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const count = await query(`SELECT COUNT(*) FROM prescriptions rx ${where}`, params);
  params.push(parseInt(limit), offset);

  const result = await query(
    `SELECT rx.*,
            p.first_name || ' ' || p.last_name as patient_name, p.patient_number,
            s.title || ' ' || s.first_name || ' ' || s.last_name as doctor_name,
            (SELECT json_agg(json_build_object('id',ri.id,'drug_name',ri.drug_name,
               'dose',ri.dose,'route',ri.route,'frequency',ri.frequency,
               'quantity',ri.quantity,'dispensed',ri.dispensed_qty,'status',ri.status))
             FROM prescription_items ri WHERE ri.prescription_id = rx.id) as items
     FROM prescriptions rx
     JOIN patients p ON p.id = rx.patient_id
     LEFT JOIN staff s ON s.id = rx.prescribed_by
     ${where}
     ORDER BY rx.prescribed_at DESC
     LIMIT $${params.length-1} OFFSET $${params.length}`,
    params
  );
  return paginated(res, result.rows, parseInt(count.rows[0].count), page, limit);
}));

pharmacyRouter.patch('/prescriptions/:rxId/dispense', asyncHandler(async (req, res) => {
  // Dispense all items in prescription
  await withTransaction(async (client) => {
    const items = await client.query(
      'SELECT * FROM prescription_items WHERE prescription_id = $1', [req.params.rxId]
    );
    for (const item of items.rows) {
      await client.query(
        `UPDATE prescription_items SET dispensed_qty = quantity, status = 'Dispensed' WHERE id = $1`,
        [item.id]
      );
      // Deduct from stock (FIFO: oldest batch first)
      let remaining = item.quantity;
      const batches = await client.query(
        `SELECT id, quantity FROM pharmacy_stock WHERE drug_id = $1 AND quantity > 0 ORDER BY expiry_date`,
        [item.drug_id]
      );
      for (const batch of batches.rows) {
        if (remaining <= 0) break;
        const deduct = Math.min(remaining, batch.quantity);
        await client.query('UPDATE pharmacy_stock SET quantity = quantity - $1 WHERE id = $2', [deduct, batch.id]);
        remaining -= deduct;
      }
    }
    await client.query(`UPDATE prescriptions SET status = 'Dispensed' WHERE id = $1`, [req.params.rxId]);
  });
  return ok(res, null, 'Prescription dispensed');
}));

// ═══════════════════════════════════════════════════════════
// IPD / BED MANAGEMENT
// ═══════════════════════════════════════════════════════════
const ipdRouter = express.Router();
ipdRouter.use(authenticate);

ipdRouter.get('/wards', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT w.*,
            d.name as dept_name,
            COUNT(b.id) as total_beds,
            COUNT(b.id) FILTER (WHERE b.status = 'occupied') as occupied,
            COUNT(b.id) FILTER (WHERE b.status = 'available') as available,
            COUNT(b.id) FILTER (WHERE b.status = 'maintenance') as maintenance
     FROM wards w
     LEFT JOIN departments d ON d.id = w.department_id
     LEFT JOIN beds b ON b.ward_id = w.id
     WHERE w.is_active = TRUE
     GROUP BY w.id, d.name ORDER BY w.name`
  );
  return ok(res, result.rows);
}));

ipdRouter.get('/beds', asyncHandler(async (req, res) => {
  const { wardId, status } = req.query;
  const params = [];
  const conditions = [];
  if (wardId) { params.push(wardId); conditions.push(`b.ward_id = $${params.length}`); }
  if (status) { params.push(status); conditions.push(`b.status = $${params.length}`); }
  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

  const result = await query(
    `SELECT b.*, w.name as ward_name,
            a.id as admission_id,
            p.first_name || ' ' || p.last_name as patient_name,
            p.patient_number,
            a.admitted_at,
            s.title || ' ' || s.first_name || ' ' || s.last_name as doctor_name,
            a.diagnosis_on_admission
     FROM beds b
     JOIN wards w ON w.id = b.ward_id
     LEFT JOIN admissions a ON a.bed_id = b.id AND a.discharged_at IS NULL
     LEFT JOIN patients p ON p.id = a.patient_id
     LEFT JOIN staff s ON s.id = a.admitting_doctor
     ${where}
     ORDER BY w.name, b.bed_number`,
    params
  );
  return ok(res, result.rows);
}));

ipdRouter.post('/admit', asyncHandler(async (req, res) => {
  const { patientId, encounterId, bedId, admittingDoctorId, diagnosisOnAdmission, referringEntity } = req.body;
  if (!patientId || !bedId) return fail(res, 'Patient and bed are required');

  // Check bed is available
  const bedCheck = await query('SELECT id, ward_id, status FROM beds WHERE id = $1', [bedId]);
  if (!bedCheck.rows.length) return fail(res, 'Bed not found', 404);
  if (bedCheck.rows[0].status !== 'available') return fail(res, 'Bed is not available');

  const year = new Date().getFullYear();
  const countRes = await query(`SELECT COUNT(*) FROM admissions WHERE admission_number LIKE $1`, [`IPD/${year}/%`]);
  const admNumber = `IPD/${year}/${String(parseInt(countRes.rows[0].count) + 1).padStart(5, '0')}`;

  const admission = await withTransaction(async (client) => {
    const admRes = await client.query(
      `INSERT INTO admissions (admission_number, patient_id, encounter_id, bed_id, ward_id,
         admitting_doctor, diagnosis_on_admission, referring_entity, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [admNumber, patientId, encounterId || null, bedId, bedCheck.rows[0].ward_id,
       admittingDoctorId, diagnosisOnAdmission, referringEntity, req.user.id]
    );
    await client.query(`UPDATE beds SET status = 'occupied', updated_at = NOW() WHERE id = $1`, [bedId]);
    await client.query(`UPDATE patients SET status = 'Admitted' WHERE id = $1`, [patientId]);
    return admRes.rows[0];
  });

  return created(res, admission, `Patient admitted — ${admNumber}`);
}));

ipdRouter.post('/admissions/:id/discharge', asyncHandler(async (req, res) => {
  const { dischargeType, dischargeSummary, dischargeCondition, followUpDate, followUpNotes } = req.body;
  const admResult = await query('SELECT * FROM admissions WHERE id = $1', [req.params.id]);
  if (!admResult.rows.length) return fail(res, 'Admission not found', 404);
  const admission = admResult.rows[0];

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE admissions SET discharged_at=NOW(), discharge_type=$1, discharge_summary=$2,
         discharge_condition=$3, follow_up_date=$4, follow_up_notes=$5
       WHERE id=$6`,
      [dischargeType || 'Normal', dischargeSummary, dischargeCondition, followUpDate, followUpNotes, req.params.id]
    );
    await client.query(`UPDATE beds SET status='available', updated_at=NOW() WHERE id=$1`, [admission.bed_id]);
    await client.query(`UPDATE patients SET status='Active' WHERE id=$1`, [admission.patient_id]);
  });

  return ok(res, null, 'Patient discharged successfully');
}));

// ═══════════════════════════════════════════════════════════
// OPERATION THEATRE
// ═══════════════════════════════════════════════════════════
const otRouter = express.Router();
otRouter.use(authenticate);

otRouter.get('/schedule', asyncHandler(async (req, res) => {
  const { date, otId, status } = req.query;
  const today = date || new Date().toISOString().split('T')[0];
  const params = [today];
  const conditions = ['os.scheduled_date = $1'];
  if (otId)   { params.push(otId);   conditions.push(`os.ot_id = $${params.length}`); }
  if (status) { params.push(status); conditions.push(`os.status = $${params.length}`); }

  const result = await query(
    `SELECT os.*,
            p.first_name || ' ' || p.last_name as patient_name, p.patient_number,
            ot.name as ot_name,
            surgeon.title || ' ' || surgeon.first_name || ' ' || surgeon.last_name as surgeon_name,
            anaes.title || ' ' || anaes.first_name || ' ' || anaes.last_name as anaesthetist_name
     FROM ot_schedules os
     JOIN patients p ON p.id = os.patient_id
     JOIN operation_theatres ot ON ot.id = os.ot_id
     LEFT JOIN staff surgeon ON surgeon.id = os.surgeon_id
     LEFT JOIN staff anaes ON anaes.id = os.anaesthetist_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY os.scheduled_time`,
    params
  );
  return ok(res, result.rows);
}));

otRouter.post('/schedule', asyncHandler(async (req, res) => {
  const { patientId, encounterId, admissionId, otId, scheduledDate, scheduledTime,
          estimatedDuration, procedureName, surgeonId, anaesthetistId, scrubNurseId, anaesthesiaType } = req.body;

  if (!patientId || !otId || !scheduledDate || !procedureName || !surgeonId) {
    return fail(res, 'Patient, OT, date, procedure and surgeon are required');
  }

  const caseNumber = await nextCaseNumber();
  const result = await query(
    `INSERT INTO ot_schedules (case_number, patient_id, encounter_id, admission_id, ot_id,
       scheduled_date, scheduled_time, estimated_duration_mins, procedure_name,
       surgeon_id, anaesthetist_id, scrub_nurse_id, anaesthesia_type, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
    [caseNumber, patientId, encounterId||null, admissionId||null, otId,
     scheduledDate, scheduledTime, estimatedDuration||120, procedureName,
     surgeonId, anaesthetistId||null, scrubNurseId||null, anaesthesiaType, req.user.id]
  );
  return created(res, result.rows[0], `OT case ${caseNumber} scheduled`);
}));

otRouter.patch('/schedule/:id/status', asyncHandler(async (req, res) => {
  const { status, startTime, endTime, intraopNotes, postopNotes, complications } = req.body;
  const result = await query(
    `UPDATE ot_schedules SET status=$1, start_time=COALESCE($2,start_time), end_time=COALESCE($3,end_time),
       intraop_notes=COALESCE($4,intraop_notes), postop_notes=COALESCE($5,postop_notes),
       complications=COALESCE($6,complications), updated_at=NOW()
     WHERE id=$7 RETURNING *`,
    [status, startTime||null, endTime||null, intraopNotes||null, postopNotes||null, complications||null, req.params.id]
  );
  if (!result.rows.length) return fail(res, 'OT schedule not found', 404);
  return ok(res, result.rows[0]);
}));

otRouter.get('/theatres', asyncHandler(async (req, res) => {
  const result = await query('SELECT * FROM operation_theatres WHERE is_active = TRUE ORDER BY name');
  return ok(res, result.rows);
}));

// ═══════════════════════════════════════════════════════════
// HR
// ═══════════════════════════════════════════════════════════
const hrRouter = express.Router();
hrRouter.use(authenticate);

hrRouter.get('/staff', asyncHandler(async (req, res) => {
  const { search, departmentId, status, page = 1, limit = 25 } = req.query;
  const offset = (page - 1) * limit;
  const params = [];
  const conditions = [];
  if (search) { params.push(`%${search}%`); conditions.push(`(s.first_name ILIKE $${params.length} OR s.last_name ILIKE $${params.length} OR s.staff_number ILIKE $${params.length})`); }
  if (departmentId) { params.push(departmentId); conditions.push(`s.department_id = $${params.length}`); }
  if (status) { params.push(status); conditions.push(`s.status = $${params.length}`); }
  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const count = await query(`SELECT COUNT(*) FROM staff s ${where}`, params);
  params.push(parseInt(limit), offset);

  const result = await query(
    `SELECT s.*, d.name as dept_name, u.role, u.last_login
     FROM staff s LEFT JOIN departments d ON d.id = s.department_id LEFT JOIN users u ON u.staff_id = s.id
     ${where} ORDER BY s.first_name, s.last_name
     LIMIT $${params.length-1} OFFSET $${params.length}`,
    params
  );
  return paginated(res, result.rows, parseInt(count.rows[0].count), page, limit);
}));

hrRouter.get('/staff/:id', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT s.*, d.name as dept_name,
            (SELECT json_agg(k) FROM staff_kin k WHERE k.staff_id = s.id) as kin
     FROM staff s LEFT JOIN departments d ON d.id = s.department_id
     WHERE s.id = $1`, [req.params.id]
  );
  if (!result.rows.length) return fail(res, 'Staff not found', 404);
  return ok(res, result.rows[0]);
}));

hrRouter.get('/leave', asyncHandler(async (req, res) => {
  const { status, staffId } = req.query;
  const params = [];
  const conditions = [];
  if (status)  { params.push(status);  conditions.push(`lr.status = $${params.length}`); }
  if (staffId) { params.push(staffId); conditions.push(`lr.staff_id = $${params.length}`); }
  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

  const result = await query(
    `SELECT lr.*, s.first_name || ' ' || s.last_name as staff_name,
            s.department_id, d.name as dept_name, lt.name as leave_type_name
     FROM leave_requests lr
     JOIN staff s ON s.id = lr.staff_id
     JOIN leave_types lt ON lt.id = lr.leave_type_id
     LEFT JOIN departments d ON d.id = s.department_id
     ${where} ORDER BY lr.created_at DESC`, params
  );
  return ok(res, result.rows);
}));

hrRouter.post('/leave', asyncHandler(async (req, res) => {
  const { staffId, leaveTypeId, startDate, endDate, reason } = req.body;
  if (!staffId || !leaveTypeId || !startDate || !endDate) return fail(res, 'All fields required');
  const days = Math.ceil((new Date(endDate) - new Date(startDate)) / (1000*60*60*24)) + 1;
  const result = await query(
    `INSERT INTO leave_requests (staff_id, leave_type_id, start_date, end_date, days_requested, reason)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [staffId, leaveTypeId, startDate, endDate, days, reason]
  );
  return created(res, result.rows[0]);
}));

hrRouter.patch('/leave/:id/approve', asyncHandler(async (req, res) => {
  const { status, notes } = req.body; // Approved or Rejected
  const result = await query(
    `UPDATE leave_requests SET status=$1, approved_by=$2, approved_at=NOW(), notes=$3
     WHERE id=$4 RETURNING *`,
    [status, req.user.staff_id, notes, req.params.id]
  );
  return ok(res, result.rows[0]);
}));

// ═══════════════════════════════════════════════════════════
// INVENTORY
// ═══════════════════════════════════════════════════════════
const inventoryRouter = express.Router();
inventoryRouter.use(authenticate);

inventoryRouter.get('/items', asyncHandler(async (req, res) => {
  const { category, search, lowStock } = req.query;
  const params = [];
  const conditions = ['i.is_active = TRUE'];
  if (search)   { params.push(`%${search}%`); conditions.push(`i.name ILIKE $${params.length}`); }
  if (category) { params.push(category); conditions.push(`i.category = $${params.length}`); }
  if (lowStock === 'true') conditions.push(`i.current_stock <= i.reorder_level`);

  const result = await query(
    `SELECT i.*,
            CASE WHEN i.current_stock = 0 THEN 'Out'
                 WHEN i.current_stock <= i.reorder_level THEN 'Low'
                 ELSE 'OK' END as stock_status
     FROM inventory_items i
     WHERE ${conditions.join(' AND ')}
     ORDER BY i.category, i.name`,
    params
  );
  return ok(res, result.rows);
}));

inventoryRouter.get('/purchase-orders', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT po.*, s.name as supplier_name, u.username as requested_by
     FROM purchase_orders po
     JOIN suppliers s ON s.id = po.supplier_id
     LEFT JOIN users u ON u.id = po.requested_by
     ORDER BY po.created_at DESC LIMIT 50`
  );
  return ok(res, result.rows);
}));

// ═══════════════════════════════════════════════════════════
// MIS REPORTS
// ═══════════════════════════════════════════════════════════
const reportsRouter = express.Router();
reportsRouter.use(authenticate);

reportsRouter.get('/dashboard', asyncHandler(async (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const thisMonth = today.substring(0, 7);

  const [opdToday, ipdCurrent, labToday, revenueToday, revenueMonth,
         bedSummary, deptActivity] = await Promise.all([
    query(`SELECT COUNT(*) as count FROM encounters WHERE encounter_date::date = $1`, [today]),
    query(`SELECT COUNT(*) as count FROM admissions WHERE discharged_at IS NULL`),
    query(`SELECT COUNT(*) as count FROM lab_orders WHERE ordered_at::date = $1`, [today]),
    query(`SELECT COALESCE(SUM(amount),0) as total FROM payments WHERE payment_date::date = $1`, [today]),
    query(`SELECT COALESCE(SUM(amount),0) as total FROM payments WHERE payment_date::text LIKE $1`, [thisMonth + '%']),
    query(`SELECT
             COUNT(*) as total,
             COUNT(*) FILTER (WHERE status='occupied') as occupied,
             COUNT(*) FILTER (WHERE status='available') as available,
             COUNT(*) FILTER (WHERE status='maintenance') as maintenance
           FROM beds`),
    query(`SELECT d.name, COUNT(e.id) as visits
           FROM encounters e JOIN departments d ON d.id = e.department_id
           WHERE e.encounter_date::date = $1
           GROUP BY d.name ORDER BY visits DESC LIMIT 8`, [today]),
  ]);

  const monthlyRevenue = await query(
    `SELECT TO_CHAR(payment_date, 'Mon') as month,
            EXTRACT(MONTH FROM payment_date) as month_num,
            SUM(amount) as total
     FROM payments
     WHERE payment_date >= NOW() - INTERVAL '6 months'
     GROUP BY month, month_num ORDER BY month_num`
  );

  const monthlyOPD = await query(
    `SELECT TO_CHAR(encounter_date, 'Mon') as month,
            EXTRACT(MONTH FROM encounter_date) as month_num,
            COUNT(*) as count
     FROM encounters
     WHERE encounter_date >= NOW() - INTERVAL '6 months'
     GROUP BY month, month_num ORDER BY month_num`
  );

  return ok(res, {
    today: {
      opd: parseInt(opdToday.rows[0].count),
      ipd: parseInt(ipdCurrent.rows[0].count),
      lab: parseInt(labToday.rows[0].count),
      revenue: parseFloat(revenueToday.rows[0].total),
    },
    monthRevenue: parseFloat(revenueMonth.rows[0].total),
    beds: bedSummary.rows[0],
    deptActivity: deptActivity.rows,
    monthlyRevenue: monthlyRevenue.rows,
    monthlyOPD: monthlyOPD.rows,
  });
}));

reportsRouter.get('/opd-summary', asyncHandler(async (req, res) => {
  const { dateFrom, dateTo } = req.query;
  const from = dateFrom || new Date().toISOString().split('T')[0];
  const to = dateTo || from;

  const result = await query(
    `SELECT d.name as department, e.encounter_type,
            COUNT(*) as total,
            COUNT(*) FILTER (WHERE e.is_emergency) as emergency
     FROM encounters e JOIN departments d ON d.id = e.department_id
     WHERE e.encounter_date::date BETWEEN $1 AND $2
     GROUP BY d.name, e.encounter_type ORDER BY total DESC`,
    [from, to]
  );
  return ok(res, result.rows);
}));

module.exports = { labRouter, pharmacyRouter, ipdRouter, otRouter, hrRouter, inventoryRouter, reportsRouter };
