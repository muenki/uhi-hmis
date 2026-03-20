const { query } = require('../config/database');
const dayjs = require('dayjs');

// Generate next sequential number for a given prefix pattern
// Pattern: PREFIX/YEAR/NNNNN
async function generateNumber(prefix, table, column) {
  const year = dayjs().year();
  const pattern = `${prefix}/${year}/%`;

  const result = await query(
    `SELECT ${column} FROM ${table}
     WHERE ${column} LIKE $1
     ORDER BY ${column} DESC LIMIT 1`,
    [pattern]
  );

  let nextNum = 1;
  if (result.rows.length) {
    const last = result.rows[0][column];
    const parts = last.split('/');
    nextNum = parseInt(parts[parts.length - 1]) + 1;
  }

  return `${prefix}/${year}/${String(nextNum).padStart(5, '0')}`;
}

const nextPatientNumber  = () => generateNumber('UHI',      'patients',     'patient_number');
const nextOPDNumber      = () => generateNumber('OPD',      'encounters',   'encounter_number');
const nextIPDNumber      = () => generateNumber('IPD',      'admissions',   'admission_number');
const nextBillNumber     = () => generateNumber('BILL',     'bills',        'bill_number');
const nextLabNumber      = () => generateNumber('LAB',      'lab_orders',   'order_number');
const nextRxNumber       = () => generateNumber('RX',       'prescriptions','rx_number');
const nextCaseNumber     = () => generateNumber('OTC',      'ot_schedules', 'case_number');
const nextPONumber       = () => generateNumber('PO',       'purchase_orders','po_number');
const nextReceiptNumber  = () => generateNumber('RCPT',     'payments',     'receipt_number');
const nextRadNumber      = () => generateNumber('RAD',      'radiology_orders','order_number');

module.exports = {
  nextPatientNumber, nextOPDNumber, nextIPDNumber, nextBillNumber,
  nextLabNumber, nextRxNumber, nextCaseNumber, nextPONumber,
  nextReceiptNumber, nextRadNumber,
};
