const express = require('express');
const router = express.Router();
const { query, withTransaction } = require('../config/database');
const { ok, created, paginated, fail, asyncHandler } = require('../middleware/response');
const { authenticate, authorize } = require('../middleware/auth');
const { nextPatientNumber } = require('../utils/numbering');

// All routes require auth
router.use(authenticate);

// GET /api/patients — list with search, filter, pagination
router.get('/', asyncHandler(async (req, res) => {
  const { search, status, gender, page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;
  const params = [];
  const conditions = [];

  if (search) {
    params.push(`%${search}%`);
    const idx = params.length;
    conditions.push(`(
      p.first_name ILIKE $${idx} OR p.last_name ILIKE $${idx} OR
      p.patient_number ILIKE $${idx} OR p.phone ILIKE $${idx} OR
      p.national_id ILIKE $${idx}
    )`);
  }
  if (status)  { params.push(status);  conditions.push(`p.status = $${params.length}`); }
  if (gender)  { params.push(gender);  conditions.push(`p.gender = $${params.length}`); }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

  const countResult = await query(`SELECT COUNT(*) FROM patients p ${where}`, params);
  const total = parseInt(countResult.rows[0].count);

  params.push(parseInt(limit), offset);
  const dataResult = await query(
    `SELECT p.id, p.patient_number, p.title, p.first_name, p.last_name,
            p.date_of_birth, p.gender, p.phone, p.national_id,
            p.district, p.blood_group, p.status, p.created_at,
            EXTRACT(YEAR FROM AGE(p.date_of_birth)) as age
     FROM patients p
     ${where}
     ORDER BY p.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return paginated(res, dataResult.rows, total, page, limit);
}));

// GET /api/patients/:id — single patient with full details
router.get('/:id', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT p.*,
            EXTRACT(YEAR FROM AGE(p.date_of_birth)) as age,
            u.username as created_by_username,
            s.first_name || ' ' || s.last_name as created_by_name
     FROM patients p
     LEFT JOIN users u ON u.id = p.created_by
     LEFT JOIN staff s ON s.id = u.staff_id
     WHERE p.id = $1`,
    [req.params.id]
  );

  if (!result.rows.length) return fail(res, 'Patient not found', 404);

  const patient = result.rows[0];

  // Get kin
  const kin = await query('SELECT * FROM patient_kin WHERE patient_id = $1', [req.params.id]);
  patient.kin = kin.rows;

  // Get allergies
  const allergies = await query(
    `SELECT a.*, s.first_name || ' ' || s.last_name as noted_by_name
     FROM patient_allergies a LEFT JOIN staff s ON s.id = a.noted_by
     WHERE a.patient_id = $1`,
    [req.params.id]
  );
  patient.allergies = allergies.rows;

  // Recent encounters
  const encounters = await query(
    `SELECT e.id, e.encounter_number, e.encounter_type, e.encounter_date, e.status,
            s.first_name || ' ' || s.last_name as doctor_name, d.name as dept_name
     FROM encounters e
     LEFT JOIN staff s ON s.id = e.doctor_id
     LEFT JOIN departments d ON d.id = e.department_id
     WHERE e.patient_id = $1
     ORDER BY e.encounter_date DESC LIMIT 5`,
    [req.params.id]
  );
  patient.recentEncounters = encounters.rows;

  return ok(res, patient);
}));

// POST /api/patients — register new patient
router.post('/', asyncHandler(async (req, res) => {
  const {
    title, firstName, lastName, otherNames, dateOfBirth, gender, nationalId,
    phone, altPhone, email, religion, maritalStatus, occupation, nationality,
    district, subCounty, village, address, bloodGroup,
    // Kin
    kinName, kinRelationship, kinPhone, kinEmail, kinAddress,
  } = req.body;

  if (!firstName || !lastName || !gender || !phone) {
    return fail(res, 'First name, last name, gender, and phone are required');
  }

  const patientNumber = await nextPatientNumber();

  const result = await withTransaction(async (client) => {
    const patientResult = await client.query(
      `INSERT INTO patients (
        patient_number, title, first_name, last_name, other_names,
        date_of_birth, gender, national_id, phone, alt_phone, email,
        religion, marital_status, occupation, nationality,
        district, sub_county, village, address, blood_group, created_by
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
      RETURNING *`,
      [patientNumber, title, firstName, lastName, otherNames,
       dateOfBirth || null, gender, nationalId, phone, altPhone, email,
       religion, maritalStatus, occupation, nationality || 'Ugandan',
       district, subCounty, village, address, bloodGroup, req.user.id]
    );

    const patient = patientResult.rows[0];

    // Add kin if provided
    if (kinName) {
      await client.query(
        `INSERT INTO patient_kin (patient_id, kin_name, relationship, phone, email, address, is_primary)
         VALUES ($1,$2,$3,$4,$5,$6,TRUE)`,
        [patient.id, kinName, kinRelationship, kinPhone, kinEmail, kinAddress]
      );
    }

    return patient;
  });

  return created(res, result, `Patient ${patientNumber} registered successfully`);
}));

// PUT /api/patients/:id — update patient
router.put('/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const existing = await query('SELECT id FROM patients WHERE id = $1', [id]);
  if (!existing.rows.length) return fail(res, 'Patient not found', 404);

  const {
    title, firstName, lastName, otherNames, dateOfBirth, gender,
    nationalId, phone, altPhone, email, religion, maritalStatus,
    occupation, nationality, district, subCounty, village, address, bloodGroup
  } = req.body;

  const result = await query(
    `UPDATE patients SET
      title=$1, first_name=$2, last_name=$3, other_names=$4, date_of_birth=$5,
      gender=$6, national_id=$7, phone=$8, alt_phone=$9, email=$10,
      religion=$11, marital_status=$12, occupation=$13, nationality=$14,
      district=$15, sub_county=$16, village=$17, address=$18, blood_group=$19,
      updated_at=NOW()
     WHERE id=$20 RETURNING *`,
    [title, firstName, lastName, otherNames, dateOfBirth || null, gender,
     nationalId, phone, altPhone, email, religion, maritalStatus, occupation,
     nationality, district, subCounty, village, address, bloodGroup, id]
  );

  return ok(res, result.rows[0], 'Patient updated');
}));

// POST /api/patients/:id/allergies
router.post('/:id/allergies', asyncHandler(async (req, res) => {
  const { allergen, type, reaction, severity } = req.body;
  if (!allergen) return fail(res, 'Allergen name required');

  const result = await query(
    `INSERT INTO patient_allergies (patient_id, allergen, type, reaction, severity, noted_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [req.params.id, allergen, type, reaction, severity, req.user.staff_id]
  );

  return created(res, result.rows[0]);
}));

// GET /api/patients/:id/vitals
router.get('/:id/vitals', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT v.*, s.first_name || ' ' || s.last_name as recorded_by_name
     FROM patient_vitals_history v
     LEFT JOIN staff s ON s.id = v.recorded_by
     WHERE v.patient_id = $1
     ORDER BY v.recorded_at DESC LIMIT 10`,
    [req.params.id]
  );
  return ok(res, result.rows);
}));

module.exports = router;
