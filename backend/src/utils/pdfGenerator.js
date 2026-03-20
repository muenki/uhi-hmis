const PDFDocument = require('pdfkit');
const dayjs = require('dayjs');

// ─── Colour palette ────────────────────────────────────────────
const NAVY   = '#0D2137';
const BLUE   = '#1D5FA6';
const TEAL   = '#007B70';
const GRAY   = '#4A5568';
const LGRAY  = '#F7FAFC';
const LINE   = '#CBD5E0';

/**
 * Generate a UHI Discharge Summary PDF.
 * Returns a Buffer.
 *
 * @param {Object} opts
 * @param {Object} opts.admission   - admission record with patient join
 * @param {Object} opts.patient     - patient record (with allergies, kin)
 * @param {Object} opts.encounter   - encounter record (diagnoses, notes, prescriptions)
 * @param {Array}  opts.vitals      - latest vitals array
 * @param {Array}  opts.labResults  - completed lab order items
 */
async function generateDischargeSummary(opts) {
  const { admission, patient, encounter, vitals = [], labResults = [] } = opts;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 50, bottom: 50, left: 55, right: 55 },
      info: {
        Title: `Discharge Summary — ${patient.patient_number}`,
        Author: 'Uganda Heart Institute HMIS',
        Subject: 'Patient Discharge Summary',
      }
    });

    const chunks = [];
    doc.on('data', c => chunks.push(c));
    doc.on('end',  () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const W = doc.page.width - 110; // usable width
    const L = 55;                   // left margin

    // ── Helper: horizontal rule ──────────────────────────────
    const hr = (y, color = LINE, thickness = 0.5) => {
      doc.save().strokeColor(color).lineWidth(thickness).moveTo(L, y).lineTo(L + W, y).stroke().restore();
    };

    // ── Helper: two-column label + value ─────────────────────
    const field = (label, value, x, y, colW = 230) => {
      doc.font('Helvetica-Bold').fontSize(8).fillColor(GRAY).text(label, x, y, { width: colW });
      doc.font('Helvetica').fontSize(9).fillColor('#1A202C').text(value || '—', x, y + 11, { width: colW });
      return y + 28;
    };

    // ── HEADER ────────────────────────────────────────────────
    // Left: UHI logo block
    doc.rect(L, 50, 6, 60).fill(BLUE);
    doc.font('Helvetica-Bold').fontSize(18).fillColor(NAVY)
       .text('Uganda Heart Institute', L + 14, 52);
    doc.font('Helvetica').fontSize(9).fillColor(GRAY)
       .text('Plot 7 Lower Kololo Terrace, Mulago Hill, Kampala, Uganda', L + 14, 73)
       .text('Tel: +256 414 230 222  ·  Email: info@uhi.go.ug  ·  uhi.go.ug', L + 14, 85);

    // Right: Document title box
    doc.rect(L + W - 130, 48, 130, 64).fill(BLUE);
    doc.font('Helvetica-Bold').fontSize(11).fillColor('white')
       .text('DISCHARGE', L + W - 120, 60, { width: 110, align: 'center' })
       .text('SUMMARY', L + W - 120, 76, { width: 110, align: 'center' });
    doc.font('Helvetica').fontSize(8).fillColor('white')
       .text(dayjs().format('DD MMM YYYY'), L + W - 120, 94, { width: 110, align: 'center' });

    let y = 128;
    hr(y, BLUE, 1.5);
    y += 8;

    // ── PATIENT IDENTITY BAR ─────────────────────────────────
    doc.rect(L, y, W, 34).fill(LGRAY);
    doc.font('Helvetica-Bold').fontSize(13).fillColor(NAVY)
       .text(`${patient.title || ''} ${patient.first_name} ${patient.last_name}`.trim(), L + 10, y + 8);

    const idLine = [
      `ID: ${patient.patient_number}`,
      `IP No: ${admission.admission_number}`,
      `Age: ${patient.age || '—'}y`,
      `Sex: ${patient.gender}`,
      `Blood Gp: ${patient.blood_group || 'Unknown'}`,
    ].join('   ·   ');
    doc.font('Helvetica').fontSize(8).fillColor(GRAY).text(idLine, L + 10, y + 24);
    y += 46;

    // ── ADMISSION DETAILS ─────────────────────────────────────
    doc.font('Helvetica-Bold').fontSize(10).fillColor(BLUE).text('ADMISSION DETAILS', L, y);
    y += 16;
    hr(y - 2, LINE);

    const adm_date  = admission.admitted_at  ? dayjs(admission.admitted_at).format('DD MMM YYYY, HH:mm')  : '—';
    const dis_date  = admission.discharged_at ? dayjs(admission.discharged_at).format('DD MMM YYYY, HH:mm') : dayjs().format('DD MMM YYYY, HH:mm');
    const days_stay = admission.admitted_at && admission.discharged_at
      ? dayjs(admission.discharged_at).diff(dayjs(admission.admitted_at), 'day')
      : dayjs().diff(dayjs(admission.admitted_at), 'day');

    const col1x = L, col2x = L + W / 2;

    field('Date Admitted',      adm_date,                              col1x, y);
    field('Admitting Doctor',   admission.doctor_name || '—',          col2x, y);
    y += 30;
    field('Date Discharged',    dis_date,                              col1x, y);
    field('Ward / Bed',         `${admission.ward_name || '—'} · ${admission.bed_number || '—'}`, col2x, y);
    y += 30;
    field('Length of Stay',     `${days_stay} day(s)`,                 col1x, y);
    field('Discharge Type',     admission.discharge_type || 'Normal',  col2x, y);
    field('Condition at Discharge', admission.discharge_condition || '—', col1x, y + 28);
    field('Referring Entity',   admission.referring_entity || '—',     col2x, y + 28);
    y += 68;

    // ── DIAGNOSIS ─────────────────────────────────────────────
    doc.font('Helvetica-Bold').fontSize(10).fillColor(BLUE).text('DIAGNOSES', L, y);
    y += 16;
    hr(y - 2, LINE);

    const diagnoses = encounter?.diagnoses || [];
    if (diagnoses.length) {
      diagnoses.forEach((d, i) => {
        const primary = d.diag_type === 'Primary';
        if (primary) doc.rect(L, y, W, 18).fill('#EBF8FF');
        doc.font('Helvetica-Bold').fontSize(8).fillColor(GRAY)
           .text(`${d.diag_type?.toUpperCase() || 'DIAGNOSIS'}`, L + 6, y + 4, { width: 80 });
        doc.font(primary ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).fillColor(NAVY)
           .text(d.description, L + 90, y + 4, { width: W - 180 });
        if (d.icd_code || d.icd_code_ref) {
          doc.font('Helvetica').fontSize(8).fillColor(TEAL)
             .text(d.icd_code || d.icd_code_ref, L + W - 60, y + 4, { width: 55, align: 'right' });
        }
        y += 20;
      });
    } else {
      doc.font('Helvetica').fontSize(9).fillColor(GRAY).text('No diagnoses recorded.', L + 6, y + 4);
      y += 20;
    }
    y += 8;

    // ── CLINICAL SUMMARY ──────────────────────────────────────
    if (admission.discharge_summary) {
      doc.font('Helvetica-Bold').fontSize(10).fillColor(BLUE).text('CLINICAL SUMMARY', L, y);
      y += 16;
      hr(y - 2, LINE);
      doc.font('Helvetica').fontSize(9).fillColor('#2D3748')
         .text(admission.discharge_summary, L, y, { width: W, lineGap: 3 });
      y += doc.heightOfString(admission.discharge_summary, { width: W, lineGap: 3 }) + 16;
    }

    // ── VITALS ON DISCHARGE ───────────────────────────────────
    const v = vitals[0];
    if (v) {
      doc.font('Helvetica-Bold').fontSize(10).fillColor(BLUE).text('VITALS ON DISCHARGE', L, y);
      y += 16;
      hr(y - 2, LINE);

      const vitalFields = [
        ['Blood Pressure', v.bp_systolic && v.bp_diastolic ? `${v.bp_systolic}/${v.bp_diastolic} mmHg` : '—'],
        ['Pulse Rate',     v.pulse ? `${v.pulse} bpm` : '—'],
        ['Temperature',    v.temperature ? `${v.temperature}°C` : '—'],
        ['SpO2',           v.spo2 ? `${v.spo2}%` : '—'],
        ['Resp. Rate',     v.resp_rate ? `${v.resp_rate}/min` : '—'],
        ['Weight',         v.weight_kg ? `${v.weight_kg} kg` : '—'],
      ];
      let vx = L, vy = y;
      vitalFields.forEach(([lbl, val], i) => {
        field(lbl, val, vx, vy, 120);
        vx += 130;
        if ((i + 1) % 4 === 0) { vx = L; vy += 32; }
      });
      y = vy + 40;
    }

    // ── KEY LAB RESULTS ───────────────────────────────────────
    if (labResults.length) {
      doc.font('Helvetica-Bold').fontSize(10).fillColor(BLUE).text('KEY INVESTIGATION RESULTS', L, y);
      y += 16;
      hr(y - 2, LINE);

      // Table header
      doc.rect(L, y, W, 16).fill(NAVY);
      ['Test', 'Result', 'Unit', 'Ref. Range', 'Flag'].forEach((h, i) => {
        const xs = [L+4, L+160, L+260, L+330, L+430];
        doc.font('Helvetica-Bold').fontSize(8).fillColor('white').text(h, xs[i], y + 4, { width: 100 });
      });
      y += 17;

      labResults.slice(0, 12).forEach((item, i) => {
        if (i % 2 === 0) doc.rect(L, y, W, 15).fill(LGRAY);
        const flagColor = ['critical_low','critical_high'].includes(item.flag) ? '#C53030' :
                         ['low','high'].includes(item.flag) ? '#C47700' : GRAY;
        const xs = [L+4, L+160, L+260, L+330, L+430];
        const vals = [
          item.test_name || item.test || '—',
          item.result_value || '—',
          item.result_unit || '—',
          item.reference_range || '—',
          item.flag ? item.flag.replace('_', ' ') : 'normal',
        ];
        vals.forEach((v, j) => {
          const c = j === 4 ? flagColor : '#2D3748';
          const bold = j === 4 && c !== GRAY;
          doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8).fillColor(c)
             .text(v, xs[j], y + 3, { width: 95 });
        });
        y += 16;
      });
      y += 10;
    }

    // ── MEDICATIONS ON DISCHARGE ──────────────────────────────
    const allRx = (encounter?.prescriptions || []).flatMap(rx => rx.items || []);
    if (allRx.length) {
      // Page break check
      if (y > 680) { doc.addPage(); y = 50; }
      doc.font('Helvetica-Bold').fontSize(10).fillColor(BLUE).text('MEDICATIONS ON DISCHARGE', L, y);
      y += 16;
      hr(y - 2, LINE);

      doc.rect(L, y, W, 16).fill(NAVY);
      ['Drug', 'Dose', 'Route', 'Frequency', 'Duration', 'Instructions'].forEach((h, i) => {
        const xs = [L+4, L+160, L+210, L+265, L+330, L+390];
        doc.font('Helvetica-Bold').fontSize(8).fillColor('white').text(h, xs[i], y + 4, { width: 80 });
      });
      y += 17;

      allRx.slice(0, 10).forEach((item, i) => {
        if (i % 2 === 0) doc.rect(L, y, W, 15).fill(LGRAY);
        const xs = [L+4, L+160, L+210, L+265, L+330, L+390];
        const vals = [item.drug_name||'—', item.dose||'—', item.route||'—', item.frequency||'—', item.duration||'—', item.instructions||'—'];
        vals.forEach((v, j) => {
          doc.font('Helvetica').fontSize(8).fillColor('#2D3748').text(v, xs[j], y + 3, { width: 80, ellipsis: true });
        });
        y += 16;
      });
      y += 10;
    }

    // ── ALLERGIES REMINDER ────────────────────────────────────
    const allergies = patient.allergies || [];
    if (allergies.length) {
      doc.rect(L, y, W, 22).fill('#FFF5F5').strokeColor('#FC8181').lineWidth(0.5).rect(L, y, W, 22).stroke();
      doc.font('Helvetica-Bold').fontSize(9).fillColor('#C53030')
         .text('⚠  KNOWN ALLERGIES:', L + 8, y + 7);
      doc.font('Helvetica').fontSize(9).fillColor('#C53030')
         .text(allergies.map(a => `${a.allergen} (${a.severity})`).join(', '), L + 120, y + 7, { width: W - 130 });
      y += 30;
    }

    // ── FOLLOW-UP ─────────────────────────────────────────────
    if (y > 680) { doc.addPage(); y = 50; }
    doc.font('Helvetica-Bold').fontSize(10).fillColor(BLUE).text('FOLLOW-UP INSTRUCTIONS', L, y);
    y += 16;
    hr(y - 2, LINE);

    const followUpDate = admission.follow_up_date
      ? dayjs(admission.follow_up_date).format('dddd, DD MMMM YYYY')
      : '— (to be arranged)';
    field('Follow-up Date', followUpDate, L, y);
    if (admission.follow_up_notes) {
      doc.font('Helvetica').fontSize(9).fillColor('#2D3748')
         .text(admission.follow_up_notes, L, y + 30, { width: W, lineGap: 3 });
      y += doc.heightOfString(admission.follow_up_notes, { width: W }) + 46;
    } else {
      y += 46;
    }

    // ── SIGNATURE BLOCK ───────────────────────────────────────
    if (y > 720) { doc.addPage(); y = 50; }
    y = Math.max(y, 680); // push to near bottom
    hr(y, LINE);
    y += 12;

    const sigCols = [L, L + W/3, L + (2*W)/3];
    const sigLabels = ['Discharging Doctor', 'Nursing Officer', 'Patient / Guardian'];
    sigCols.forEach((sx, i) => {
      doc.font('Helvetica').fontSize(8).fillColor(GRAY).text(sigLabels[i], sx, y + 28, { width: W/3 - 10, align: 'center' });
      doc.moveTo(sx + 10, y + 24).lineTo(sx + W/3 - 20, y + 24).strokeColor(LINE).lineWidth(0.5).stroke();
    });

    // ── FOOTER ────────────────────────────────────────────────
    doc.fontSize(7).fillColor(GRAY)
       .text(
         `Uganda Heart Institute HMIS  ·  Document generated ${dayjs().format('DD MMM YYYY HH:mm')}  ·  This document is confidential and intended for the named patient only.`,
         L, doc.page.height - 30, { width: W, align: 'center' }
       );

    doc.end();
  });
}

module.exports = { generateDischargeSummary };
