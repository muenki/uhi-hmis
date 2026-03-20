const dayjs = require('dayjs');

/**
 * SMS Service via Africa's Talking
 * Docs: https://developers.africastalking.com/docs/sms/sending
 *
 * Set in .env:
 *   AT_API_KEY=your_api_key
 *   AT_USERNAME=your_username (use 'sandbox' for testing)
 *   AT_SENDER_ID=UHI          (optional short code / sender ID)
 */

let atClient = null;

const getClient = () => {
  if (atClient) return atClient;

  const apiKey   = process.env.AT_API_KEY;
  const username = process.env.AT_USERNAME || 'sandbox';

  if (!apiKey || apiKey === 'your_api_key_here') {
    console.warn('[SMS] Africa\'s Talking not configured — SMS disabled.');
    return null;
  }

  try {
    const AfricasTalking = require('africastalking');
    const at = AfricasTalking({ apiKey, username });
    atClient = at.SMS;
    console.log(`[SMS] Africa's Talking initialised (username: ${username})`);
    return atClient;
  } catch (e) {
    console.warn('[SMS] Failed to initialise Africa\'s Talking:', e.message);
    return null;
  }
};

/**
 * Send a raw SMS. Returns { sent: true } or { sent: false, reason }.
 */
const sendSMS = async (to, message) => {
  const sms = getClient();
  if (!sms) return { sent: false, reason: 'SMS not configured' };

  // Normalise Uganda number to international format
  const phone = normaliseUgandaNumber(to);
  if (!phone) return { sent: false, reason: `Invalid phone number: ${to}` };

  try {
    const result = await sms.send({
      to: [phone],
      message,
      from: process.env.AT_SENDER_ID || 'UHI',
    });
    const recipient = result?.SMSMessageData?.Recipients?.[0];
    if (recipient?.status === 'Success') {
      console.log(`[SMS] Sent to ${phone}: "${message.substring(0, 40)}..."`);
      return { sent: true, phone, messageId: recipient.messageId };
    } else {
      console.warn(`[SMS] Failed to ${phone}:`, recipient?.status);
      return { sent: false, reason: recipient?.status || 'Unknown error' };
    }
  } catch (err) {
    console.error('[SMS] Error:', err.message);
    return { sent: false, reason: err.message };
  }
};

/**
 * Normalise a Ugandan phone number to +256XXXXXXXXX
 */
const normaliseUgandaNumber = (raw) => {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');

  if (digits.startsWith('256') && digits.length === 12) return `+${digits}`;
  if (digits.startsWith('0') && digits.length === 10)   return `+256${digits.slice(1)}`;
  if (digits.length === 9)                               return `+256${digits}`;

  return null;
};

// ── Pre-built SMS templates ────────────────────────────────────

const SMS = {
  /**
   * Appointment reminder sent night before
   */
  appointmentReminder: async ({ patientName, patientPhone, doctorName, date, time, department }) => {
    const dateStr = dayjs(date).format('ddd D MMM YYYY');
    const message =
      `Dear ${patientName}, this is a reminder of your appointment at Uganda Heart Institute.\n` +
      `Doctor: ${doctorName}\nDept: ${department}\nDate: ${dateStr} at ${time}\n` +
      `Please arrive 15 min early. Bring your ID & previous records.\nQueries: +256 414 230 222`;
    return sendSMS(patientPhone, message);
  },

  /**
   * Appointment confirmation immediately after booking
   */
  appointmentConfirmation: async ({ patientName, patientPhone, refNumber, doctorName, date, time }) => {
    const dateStr = dayjs(date).format('D MMM YYYY');
    const message =
      `Appointment Confirmed - Uganda Heart Institute\n` +
      `Ref: ${refNumber}\nDoctor: ${doctorName}\nDate: ${dateStr} at ${time}\n` +
      `This is your reference number. Tel: +256 414 230 222`;
    return sendSMS(patientPhone, message);
  },

  /**
   * Lab results ready notification
   */
  labResultsReady: async ({ patientName, patientPhone, testNames, orderNumber }) => {
    const tests = Array.isArray(testNames) ? testNames.join(', ') : testNames;
    const message =
      `Dear ${patientName}, your lab results are ready at Uganda Heart Institute.\n` +
      `Tests: ${tests}\nOrder No: ${orderNumber}\n` +
      `Collect from Lab or ask your doctor. Tel: +256 414 230 222`;
    return sendSMS(patientPhone, message);
  },

  /**
   * Discharge notification
   */
  dischargeNotification: async ({ patientName, patientPhone, admissionNumber, followUpDate }) => {
    const followUp = followUpDate
      ? `Follow-up: ${dayjs(followUpDate).format('D MMM YYYY')}.`
      : 'Contact us to book a follow-up.';
    const message =
      `Dear ${patientName}, you have been discharged from Uganda Heart Institute.\n` +
      `Admission No: ${admissionNumber}. ${followUp}\n` +
      `Queries: +256 414 230 222`;
    return sendSMS(patientPhone, message);
  },

  /**
   * Critical lab result alert to doctor
   */
  criticalLabAlert: async ({ doctorPhone, doctorName, patientName, testName, resultValue }) => {
    const message =
      `CRITICAL LAB ALERT - UHI HMIS\n` +
      `Dr. ${doctorName}: ${patientName}'s ${testName} result is CRITICAL: ${resultValue}.\n` +
      `Please review immediately in the EMR.`;
    return sendSMS(doctorPhone, message);
  },

  /**
   * Bill payment receipt
   */
  paymentReceipt: async ({ patientName, patientPhone, receiptNumber, amount, balance }) => {
    const paid = parseFloat(amount).toLocaleString();
    const message =
      `Payment received - Uganda Heart Institute\n` +
      `Receipt: ${receiptNumber}\nAmount: UGX ${paid}\n` +
      (parseFloat(balance) > 0 ? `Balance: UGX ${parseFloat(balance).toLocaleString()}\n` : 'Bill fully settled.\n') +
      `Thank you. Tel: +256 414 230 222`;
    return sendSMS(patientPhone, message);
  },
};

module.exports = { sendSMS, SMS, normaliseUgandaNumber };
