const express = require('express');
const router = express.Router();
const { query, withTransaction } = require('../config/database');
const { ok, created, paginated, fail, asyncHandler } = require('../middleware/response');
const { authenticate } = require('../middleware/auth');
const { nextOPDNumber, nextRxNumber } = require('../utils/numbering');

router.use(authenticate);

// ─── APPOINTMENTS ──────────────────────────────────────────────────────────

// GET /api/encounters/appointments
router.get('/appointments', asyncHandler(async (req, res) => {
  const { date, doctorId, status, page = 1, limit = 30 } = req.query;
  const params = [];
  const conditions = [];
  const offset = (page - 1) * limit;

  if (date) { params.push(date); conditions.push(`a.appointment_date = $${params.length}`); }
  if (doctorId) { params.push(doctorId); conditions.push(`a.doctor_id = $${params.length}`); }
  if (status) { params.push(status); conditions.push(`a.status = $${params.length}`); }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

  const count = await query(`SELECT COUNT(*) FROM appointments a ${where}`, params);
  params.push(parseInt(limit), offset);

  const result = await query(
    `SELECT a.*,
            p.first_name || ' ' || p.last_name as patient_name, p.patient_number, p.phone,
            s.title || ' ' || s.first_name || ' ' || s.last_name as doctor_name,
            d.name as dept_name
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     JOIN staff s ON s.id = a.doctor_id
     LEFT JOIN departments d ON d.id = a.department_id
     ${where}
     ORDER BY a.appointment_date, a.appointment_time
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return paginated(res, result.rows, parseInt(count.rows[0].count), page, limit);
}));

// POST /api/encounters/appointments
router.post('/appointments', asyncHandler(async (req, res) => {
  const { patientId, doctorId, departmentId, appointmentDate, appointmentTime,
          durationMins, encounterType, reason } = req.body;

  if (!patientId || !doctorId || !appointmentDate || !appointmentTime) {
    return fail(res, 'Patient, doctor, date and time are required');
  }

  const result = await query(
    `INSERT INTO appointments (patient_id, doctor_id, department_id, appointment_date,
      appointment_time, duration_mins, encounter_type, reason, booked_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [patientId, doctorId, departmentId, appointmentDate, appointmentTime,
     durationMins || 20, encounterType || 'OPD', reason, req.user.id]
  );

  return created(res, result.rows[0]);
}));

// PATCH /api/encounters/appointments/:id/status
router.patch('/appointments/:id/status', asyncHandler(async (req, res) => {
  const { status } = req.body;
  const result = await query(
    'UPDATE appointments SET status=$1, updated_at=NOW() WHERE id=$2 RETURNING *',
    [status, req.params.id]
  );
  if (!result.rows.length) return fail(res, 'Appointment not found', 404);
  return ok(res, result.rows[0]);
}));

// ─── ENCOUNTERS (VISITS) ───────────────────────────────────────────────────

// GET /api/encounters — list
router.get('/', asyncHandler(async (req, res) => {
  const { patientId, doctorId, type, date, status, page = 1, limit = 20 } = req.query;
  const params = [];
  const conditions = [];
  const offset = (page - 1) * limit;

  if (patientId) { params.push(patientId); conditions.push(`e.patient_id = $${params.length}`); }
  if (doctorId)  { params.push(doctorId);  conditions.push(`e.doctor_id = $${params.length}`); }
  if (type)      { params.push(type);      conditions.push(`e.encounter_type = $${params.length}`); }
  if (status)    { params.push(status);    conditions.push(`e.status = $${params.length}`); }
  if (date)      { params.push(date);      conditions.push(`e.encounter_date::date = $${params.length}`); }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const count = await query(`SELECT COUNT(*) FROM encounters e ${where}`, params);
  params.push(parseInt(limit), offset);

  const result = await query(
    `SELECT e.*,
            p.first_name || ' ' || p.last_name as patient_name, p.patient_number,
            s.title || ' ' || s.first_name || ' ' || s.last_name as doctor_name,
            d.name as dept_name
     FROM encounters e
     JOIN patients p ON p.id = e.patient_id
     LEFT JOIN staff s ON s.id = e.doctor_id
     LEFT JOIN departments d ON d.id = e.department_id
     ${where}
     ORDER BY e.encounter_date DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return paginated(res, result.rows, parseInt(count.rows[0].count), page, limit);
}));

// POST /api/encounters — open new encounter
router.post('/', asyncHandler(async (req, res) => {
  const { patientId, appointmentId, encounterType, departmentId, doctorId,
          isEmergency, triageLevel, chiefComplaint, referredBy } = req.body;

  if (!patientId || !encounterType) return fail(res, 'Patient and encounter type required');

  const encounterNumber = await nextOPDNumber();

  const result = await query(
    `INSERT INTO encounters (
       encounter_number, patient_id, appointment_id, encounter_type,
       department_id, doctor_id, is_emergency, triage_level,
       chief_complaint, referred_by, created_by
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [encounterNumber, patientId, appointmentId || null, encounterType,
     departmentId, doctorId, isEmergency || false, triageLevel,
     chiefComplaint, referredBy, req.user.id]
  );

  return created(res, result.rows[0]);
}));

// GET /api/encounters/:id — full encounter detail
router.get('/:id', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT e.*,
            p.first_name || ' ' || p.last_name as patient_name, p.patient_number,
            p.date_of_birth, p.gender, p.blood_group, p.phone,
            s.title || ' ' || s.first_name || ' ' || s.last_name as doctor_name,
            d.name as dept_name
     FROM encounters e
     JOIN patients p ON p.id = e.patient_id
     LEFT JOIN staff s ON s.id = e.doctor_id
     LEFT JOIN departments d ON d.id = e.department_id
     WHERE e.id = $1`,
    [req.params.id]
  );

  if (!result.rows.length) return fail(res, 'Encounter not found', 404);
  const encounter = result.rows[0];

  // Diagnoses
  const diagnoses = await query(
    `SELECT d.*, ic.code as icd_code_ref, ic.description as icd_description,
             s.first_name || ' ' || s.last_name as noted_by_name
     FROM diagnoses d
     LEFT JOIN icd_codes ic ON ic.id = d.icd_id
     LEFT JOIN staff s ON s.id = d.noted_by
     WHERE d.encounter_id = $1`,
    [req.params.id]
  );
  encounter.diagnoses = diagnoses.rows;

  // Vitals
  const vitals = await query(
    `SELECT * FROM patient_vitals_history WHERE encounter_id = $1 ORDER BY recorded_at DESC LIMIT 1`,
    [req.params.id]
  );
  encounter.vitals = vitals.rows[0] || null;

  // Prescriptions
  const rxResult = await query(
    `SELECT rx.*, 
            s.title || ' ' || s.first_name || ' ' || s.last_name as prescribed_by_name
     FROM prescriptions rx
     LEFT JOIN staff s ON s.id = rx.prescribed_by
     WHERE rx.encounter_id = $1`,
    [req.params.id]
  );

  for (const rx of rxResult.rows) {
    const items = await query(
      `SELECT ri.*, dm.generic_name, dm.formulation, dm.strength
       FROM prescription_items ri
       JOIN drug_master dm ON dm.id = ri.drug_id
       WHERE ri.prescription_id = $1`,
      [rx.id]
    );
    rx.items = items.rows;
  }
  encounter.prescriptions = rxResult.rows;

  // Clinical notes
  const notes = await query(
    `SELECT n.*, s.first_name || ' ' || s.last_name as written_by_name
     FROM clinical_notes n
     LEFT JOIN staff s ON s.id = n.written_by
     WHERE n.encounter_id = $1 ORDER BY n.created_at`,
    [req.params.id]
  );
  encounter.notes = notes.rows;

  // Lab orders
  const labOrders = await query(
    `SELECT lo.*, 
      json_agg(json_build_object(
        'id', li.id, 'test_name', tc.name, 'status', li.status,
        'result_value', li.result_value, 'flag', li.flag, 'result_unit', li.result_unit
      )) as items
     FROM lab_orders lo
     JOIN lab_order_items li ON li.lab_order_id = lo.id
     JOIN lab_test_catalog tc ON tc.id = li.test_id
     WHERE lo.encounter_id = $1
     GROUP BY lo.id`,
    [req.params.id]
  );
  encounter.labOrders = labOrders.rows;

  return ok(res, encounter);
}));

// PUT /api/encounters/:id — update clinical info
router.put('/:id', asyncHandler(async (req, res) => {
  const { chiefComplaint, presentingComplaint, hopi, reviewOfSystems,
          pastMedicalHistory, familyHistory, socialHistory, status } = req.body;

  const result = await query(
    `UPDATE encounters SET
       chief_complaint=$1, presenting_complaint=$2, hopi=$3,
       review_of_systems=$4, past_medical_history=$5, family_history=$6,
       social_history=$7, status=COALESCE($8, status), updated_at=NOW()
     WHERE id=$9 RETURNING *`,
    [chiefComplaint, presentingComplaint, hopi, reviewOfSystems,
     pastMedicalHistory, familyHistory, socialHistory, status, req.params.id]
  );

  if (!result.rows.length) return fail(res, 'Encounter not found', 404);
  return ok(res, result.rows[0]);
}));

// POST /api/encounters/:id/vitals
router.post('/:id/vitals', asyncHandler(async (req, res) => {
  const { bpSystolic, bpDiastolic, pulse, temperature, respRate,
          spo2, weightKg, heightCm } = req.body;

  const bmi = weightKg && heightCm
    ? (weightKg / Math.pow(heightCm / 100, 2)).toFixed(1)
    : null;

  const encResult = await query('SELECT patient_id FROM encounters WHERE id = $1', [req.params.id]);
  if (!encResult.rows.length) return fail(res, 'Encounter not found', 404);

  const result = await query(
    `INSERT INTO patient_vitals_history
       (patient_id, encounter_id, bp_systolic, bp_diastolic, pulse, temperature,
        resp_rate, spo2, weight_kg, height_cm, bmi, recorded_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [encResult.rows[0].patient_id, req.params.id, bpSystolic, bpDiastolic,
     pulse, temperature, respRate, spo2, weightKg, heightCm, bmi, req.user.staff_id]
  );

  return created(res, result.rows[0]);
}));

// POST /api/encounters/:id/diagnoses
router.post('/:id/diagnoses', asyncHandler(async (req, res) => {
  const { icdId, icdCode, description, diagType, status } = req.body;
  if (!description) return fail(res, 'Diagnosis description required');

  const result = await query(
    `INSERT INTO diagnoses (encounter_id, icd_id, icd_code, description, diag_type, status, noted_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [req.params.id, icdId || null, icdCode, description, diagType || 'Primary',
     status || 'Provisional', req.user.staff_id]
  );

  return created(res, result.rows[0]);
}));

// POST /api/encounters/:id/notes
router.post('/:id/notes', asyncHandler(async (req, res) => {
  const { noteType, noteText, isFinalized } = req.body;
  if (!noteText) return fail(res, 'Note text required');

  const result = await query(
    `INSERT INTO clinical_notes (encounter_id, note_type, note_text, is_finalized, written_by)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [req.params.id, noteType || 'Progress', noteText, isFinalized || false, req.user.staff_id]
  );

  return created(res, result.rows[0]);
}));

// POST /api/encounters/:id/prescriptions
router.post('/:id/prescriptions', asyncHandler(async (req, res) => {
  const { notes, items } = req.body; // items: [{drugId, dose, route, frequency, duration, quantity, instructions}]
  if (!items?.length) return fail(res, 'At least one drug item required');

  const encResult = await query('SELECT patient_id FROM encounters WHERE id = $1', [req.params.id]);
  if (!encResult.rows.length) return fail(res, 'Encounter not found', 404);

  const rxNumber = await nextRxNumber();

  const rx = await withTransaction(async (client) => {
    const rxResult = await client.query(
      `INSERT INTO prescriptions (rx_number, encounter_id, patient_id, prescribed_by, notes)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [rxNumber, req.params.id, encResult.rows[0].patient_id, req.user.staff_id, notes]
    );

    const prescription = rxResult.rows[0];

    for (const item of items) {
      // Fetch drug name
      const drug = await client.query('SELECT generic_name, formulation, strength FROM drug_master WHERE id = $1', [item.drugId]);
      const drugName = drug.rows[0]
        ? `${drug.rows[0].generic_name} ${drug.rows[0].strength || ''} ${drug.rows[0].formulation || ''}`.trim()
        : item.drugId;

      await client.query(
        `INSERT INTO prescription_items
           (prescription_id, drug_id, drug_name, dose, route, frequency, duration, quantity, instructions)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [prescription.id, item.drugId, drugName, item.dose, item.route,
         item.frequency, item.duration, item.quantity, item.instructions]
      );
    }

    return prescription;
  });

  return created(res, rx, `Prescription ${rxNumber} created`);
}));

module.exports = router;
