const express = require('express');
const router  = express.Router();
const { query, withTransaction } = require('../config/database');
const { ok, created, fail, asyncHandler } = require('../middleware/response');
const { authenticate } = require('../middleware/auth');
const { generateDischargeSummary } = require('../utils/pdfGenerator');
const { SMS } = require('../utils/smsService');

router.use(authenticate);

// ── GET /api/discharge/admissions/:id — full admission detail for discharge form
router.get('/admissions/:id', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT a.*,
            p.first_name, p.last_name, p.title, p.patient_number, p.phone,
            p.date_of_birth, p.gender, p.blood_group,
            EXTRACT(YEAR FROM AGE(p.date_of_birth)) as age,
            b.bed_number, w.name as ward_name,
            s.title || ' ' || s.first_name || ' ' || s.last_name as doctor_name
     FROM admissions a
     JOIN patients p ON p.id = a.patient_id
     JOIN beds b ON b.id = a.bed_id
     JOIN wards w ON w.id = a.ward_id
     LEFT JOIN staff s ON s.id = a.admitting_doctor
     WHERE a.id = $1`,
    [req.params.id]
  );
  if (!result.rows.length) return fail(res, 'Admission not found', 404);

  const admission = result.rows[0];

  // Patient allergies
  const allergies = await query(
    'SELECT allergen, severity, reaction FROM patient_allergies WHERE patient_id = $1',
    [admission.patient_id]
  );
  admission.allergies = allergies.rows;

  // Patient kin
  const kin = await query(
    'SELECT * FROM patient_kin WHERE patient_id = $1 AND is_primary = TRUE LIMIT 1',
    [admission.patient_id]
  );
  admission.primaryKin = kin.rows[0] || null;

  // Most recent encounter for this admission
  if (admission.encounter_id) {
    const encResult = await query(
      `SELECT e.*,
              (SELECT json_agg(json_build_object('description',d.description,'diag_type',d.diag_type,
                 'icd_code',d.icd_code,'status',d.status)) FROM diagnoses d WHERE d.encounter_id = e.id) as diagnoses,
              (SELECT json_agg(json_build_object('id',rx.id,'rx_number',rx.rx_number,
                 'items',(SELECT json_agg(json_build_object('drug_name',ri.drug_name,'dose',ri.dose,
                   'route',ri.route,'frequency',ri.frequency,'duration',ri.duration,'instructions',ri.instructions))
                   FROM prescription_items ri WHERE ri.prescription_id = rx.id))) FROM prescriptions rx WHERE rx.encounter_id = e.id) as prescriptions
       FROM encounters e WHERE e.id = $1`,
      [admission.encounter_id]
    );
    admission.encounter = encResult.rows[0] || null;
  }

  // Latest vitals
  const vitals = await query(
    `SELECT * FROM nursing_vitals WHERE admission_id = $1 ORDER BY recorded_at DESC LIMIT 1`,
    [admission.id]
  );
  admission.latestVitals = vitals.rows[0] || null;

  return ok(res, admission);
}));

// ── POST /api/discharge/admissions/:id/summary — update discharge summary fields
router.post('/admissions/:id/summary', asyncHandler(async (req, res) => {
  const {
    dischargeSummary, dischargeType, dischargeCondition,
    followUpDate, followUpNotes, referringEntity, referringDoctor
  } = req.body;

  const result = await query(
    `UPDATE admissions SET
       discharge_summary = $1,
       discharge_type = COALESCE($2, discharge_type),
       discharge_condition = COALESCE($3, discharge_condition),
       follow_up_date = $4,
       follow_up_notes = $5,
       referring_entity = COALESCE($6, referring_entity),
       referring_doctor = COALESCE($7, referring_doctor)
     WHERE id = $8 RETURNING *`,
    [dischargeSummary, dischargeType, dischargeCondition,
     followUpDate || null, followUpNotes, referringEntity, referringDoctor, req.params.id]
  );

  if (!result.rows.length) return fail(res, 'Admission not found', 404);
  return ok(res, result.rows[0], 'Discharge summary saved');
}));

// ── GET /api/discharge/admissions/:id/pdf — generate and stream PDF
router.get('/admissions/:id/pdf', asyncHandler(async (req, res) => {
  // Fetch full data needed for PDF
  const admResult = await query(
    `SELECT a.*,
            p.first_name, p.last_name, p.title, p.patient_number,
            p.date_of_birth, p.gender, p.blood_group, p.phone,
            EXTRACT(YEAR FROM AGE(p.date_of_birth)) as age,
            b.bed_number, w.name as ward_name,
            s.title || ' ' || s.first_name || ' ' || s.last_name as doctor_name
     FROM admissions a
     JOIN patients p ON p.id = a.patient_id
     JOIN beds b ON b.id = a.bed_id
     JOIN wards w ON w.id = a.ward_id
     LEFT JOIN staff s ON s.id = a.admitting_doctor
     WHERE a.id = $1`,
    [req.params.id]
  );
  if (!admResult.rows.length) return fail(res, 'Admission not found', 404);

  const admission = admResult.rows[0];

  // Patient data
  const patResult = await query(
    `SELECT p.*,
            EXTRACT(YEAR FROM AGE(p.date_of_birth)) as age,
            (SELECT json_agg(json_build_object('allergen',a.allergen,'severity',a.severity,'reaction',a.reaction))
             FROM patient_allergies a WHERE a.patient_id = p.id) as allergies
     FROM patients p WHERE p.id = $1`,
    [admission.patient_id]
  );
  const patient = patResult.rows[0];

  // Encounter data
  let encounter = null;
  if (admission.encounter_id) {
    const encResult = await query(
      `SELECT e.*,
              (SELECT json_agg(json_build_object('description',d.description,'diag_type',d.diag_type,
                 'icd_code',d.icd_code,'icd_code_ref',d.icd_code,'status',d.status))
               FROM diagnoses d WHERE d.encounter_id = e.id) as diagnoses
       FROM encounters e WHERE e.id = $1`,
      [admission.encounter_id]
    );
    encounter = encResult.rows[0];

    if (encounter) {
      // Prescriptions
      const rxResult = await query(
        `SELECT rx.rx_number,
                (SELECT json_agg(json_build_object('drug_name',ri.drug_name,'dose',ri.dose,
                  'route',ri.route,'frequency',ri.frequency,'duration',ri.duration,'instructions',ri.instructions))
                 FROM prescription_items ri WHERE ri.prescription_id = rx.id) as items
         FROM prescriptions rx WHERE rx.encounter_id = $1`,
        [admission.encounter_id]
      );
      encounter.prescriptions = rxResult.rows;
    }
  }

  // Latest vitals
  const vitalsResult = await query(
    `SELECT * FROM nursing_vitals WHERE admission_id = $1 ORDER BY recorded_at DESC LIMIT 3`,
    [admission.id]
  );

  // Lab results
  const labResult = await query(
    `SELECT li.result_value, li.result_unit, li.reference_range, li.flag,
            tc.name as test_name
     FROM lab_order_items li
     JOIN lab_orders lo ON lo.id = li.lab_order_id
     JOIN lab_test_catalog tc ON tc.id = li.test_id
     WHERE lo.patient_id = $1 AND li.status = 'Completed'
     ORDER BY li.reported_at DESC LIMIT 20`,
    [admission.patient_id]
  );

  // Generate PDF
  const pdfBuffer = await generateDischargeSummary({
    admission,
    patient,
    encounter,
    vitals: vitalsResult.rows,
    labResults: labResult.rows,
  });

  const filename = `UHI_Discharge_${patient.patient_number}_${admission.admission_number}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', pdfBuffer.length);
  res.send(pdfBuffer);
}));

// ── POST /api/discharge/admissions/:id/discharge — full discharge with PDF + SMS
router.post('/admissions/:id/discharge', asyncHandler(async (req, res) => {
  const {
    dischargeType, dischargeSummary, dischargeCondition,
    followUpDate, followUpNotes, referringEntity, referringDoctor,
    sendSmsToPatient = true
  } = req.body;

  const admResult = await query(
    `SELECT a.*, p.phone, p.first_name, p.last_name
     FROM admissions a JOIN patients p ON p.id = a.patient_id
     WHERE a.id = $1`,
    [req.params.id]
  );
  if (!admResult.rows.length) return fail(res, 'Admission not found', 404);

  const admission = admResult.rows[0];
  if (admission.discharged_at) return fail(res, 'Patient already discharged');

  await withTransaction(async (client) => {
    // Update admission record
    await client.query(
      `UPDATE admissions SET
         discharged_at = NOW(),
         discharge_type = $1,
         discharge_summary = $2,
         discharge_condition = $3,
         follow_up_date = $4,
         follow_up_notes = $5,
         referring_entity = $6,
         referring_doctor = $7
       WHERE id = $8`,
      [dischargeType||'Normal', dischargeSummary, dischargeCondition||'Improved',
       followUpDate||null, followUpNotes, referringEntity, referringDoctor, req.params.id]
    );
    // Free the bed
    await client.query(`UPDATE beds SET status='available', updated_at=NOW() WHERE id=$1`, [admission.bed_id]);
    // Update patient status
    await client.query(`UPDATE patients SET status='Active' WHERE id=$1`, [admission.patient_id]);
  });

  // Send SMS notification
  let smsResult = { sent: false, reason: 'SMS not requested' };
  if (sendSmsToPatient && admission.phone) {
    smsResult = await SMS.dischargeNotification({
      patientName: `${admission.first_name} ${admission.last_name}`,
      patientPhone: admission.phone,
      admissionNumber: admission.admission_number,
      followUpDate: followUpDate,
    });
  }

  return ok(res, {
    admissionNumber: admission.admission_number,
    dischargeType,
    sms: smsResult,
    pdfUrl: `/api/discharge/admissions/${req.params.id}/pdf`,
  }, 'Patient discharged successfully');
}));

// ── POST /api/discharge/sms/appointment-reminder — batch reminder job
router.post('/sms/appointment-reminder', asyncHandler(async (req, res) => {
  // Find all appointments for tomorrow
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  const appts = await query(
    `SELECT a.id, a.appointment_time, a.encounter_type,
            p.first_name, p.last_name, p.phone as patient_phone,
            s.first_name as doc_first, s.last_name as doc_last, s.title as doc_title,
            d.name as dept_name
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     JOIN staff s ON s.id = a.doctor_id
     LEFT JOIN departments d ON d.id = a.department_id
     WHERE a.appointment_date = $1 AND a.status = 'Confirmed'`,
    [tomorrowStr]
  );

  const results = [];
  for (const appt of appts.rows) {
    if (!appt.patient_phone) continue;
    const r = await SMS.appointmentReminder({
      patientName:  `${appt.first_name} ${appt.last_name}`,
      patientPhone: appt.patient_phone,
      doctorName:   `${appt.doc_title||''} ${appt.doc_first} ${appt.doc_last}`.trim(),
      date:         tomorrowStr,
      time:         appt.appointment_time?.slice(0,5),
      department:   appt.dept_name,
    });
    results.push({ appointment: appt.id, phone: appt.patient_phone, ...r });
  }

  return ok(res, {
    date: tomorrowStr,
    total: appts.rows.length,
    sent: results.filter(r => r.sent).length,
    failed: results.filter(r => !r.sent).length,
    results,
  }, `Sent ${results.filter(r=>r.sent).length} of ${appts.rows.length} reminders`);
}));

// ── POST /api/discharge/sms/lab-results — notify patient lab results ready
router.post('/sms/lab-results/:orderId', asyncHandler(async (req, res) => {
  const orderResult = await query(
    `SELECT lo.order_number,
            p.first_name, p.last_name, p.phone,
            json_agg(tc.name) as test_names
     FROM lab_orders lo
     JOIN patients p ON p.id = lo.patient_id
     JOIN lab_order_items li ON li.lab_order_id = lo.id
     JOIN lab_test_catalog tc ON tc.id = li.test_id
     WHERE lo.id = $1 AND li.status = 'Completed'
     GROUP BY lo.id, lo.order_number, p.first_name, p.last_name, p.phone`,
    [req.params.orderId]
  );

  if (!orderResult.rows.length) return fail(res, 'Lab order not found or no completed results', 404);

  const order = orderResult.rows[0];
  if (!order.phone) return fail(res, 'No phone number for this patient', 400);

  const smsResult = await SMS.labResultsReady({
    patientName:  `${order.first_name} ${order.last_name}`,
    patientPhone: order.phone,
    testNames:    order.test_names || [],
    orderNumber:  order.order_number,
  });

  return ok(res, smsResult);
}));

module.exports = router;
