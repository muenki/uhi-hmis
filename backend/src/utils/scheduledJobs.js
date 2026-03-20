const cron = require('node-cron');
const { query } = require('../config/database');
const { SMS } = require('./smsService');
const dayjs = require('dayjs');

let jobsStarted = false;

function startScheduledJobs() {
  if (jobsStarted) return;
  jobsStarted = true;

  // ── Every day at 8:00 AM: Send appointment reminders for tomorrow
  cron.schedule('0 8 * * *', async () => {
    console.log('[CRON] Running appointment SMS reminders...');
    try {
      const tomorrow = dayjs().add(1, 'day').format('YYYY-MM-DD');
      const appts = await query(
        `SELECT a.appointment_time,
                p.first_name, p.last_name, p.phone,
                s.title || ' ' || s.first_name || ' ' || s.last_name as doctor_name,
                d.name as dept_name
         FROM appointments a
         JOIN patients p ON p.id = a.patient_id
         JOIN staff s ON s.id = a.doctor_id
         LEFT JOIN departments d ON d.id = a.department_id
         WHERE a.appointment_date = $1 AND a.status = 'Confirmed' AND p.phone IS NOT NULL`,
        [tomorrow]
      );

      let sent = 0;
      for (const appt of appts.rows) {
        const result = await SMS.appointmentReminder({
          patientName:  `${appt.first_name} ${appt.last_name}`,
          patientPhone: appt.phone,
          doctorName:   appt.doctor_name,
          date:         tomorrow,
          time:         appt.appointment_time?.slice(0, 5),
          department:   appt.dept_name,
        });
        if (result.sent) sent++;
      }
      console.log(`[CRON] Appointment reminders: sent ${sent}/${appts.rows.length}`);
    } catch (err) {
      console.error('[CRON] Appointment reminders failed:', err.message);
    }
  });

  // ── Every hour: Check pharmacy stock, raise alerts for low/out items
  cron.schedule('0 * * * *', async () => {
    try {
      const lowStock = await query(`
        SELECT dm.generic_name, dm.strength, COALESCE(SUM(ps.quantity),0) as stock, dm.reorder_level
        FROM drug_master dm
        LEFT JOIN pharmacy_stock ps ON ps.drug_id = dm.id
        WHERE dm.is_active = TRUE
        GROUP BY dm.id, dm.generic_name, dm.strength, dm.reorder_level
        HAVING COALESCE(SUM(ps.quantity),0) <= dm.reorder_level`
      );

      for (const drug of lowStock.rows) {
        const existing = await query(
          `SELECT id FROM system_alerts WHERE entity = 'pharmacy_stock' AND category = 'Pharmacy'
           AND title LIKE $1 AND is_read = FALSE AND created_at > NOW() - INTERVAL '24 hours'`,
          [`%${drug.generic_name}%`]
        );
        if (!existing.rows.length) {
          await query(
            `INSERT INTO system_alerts (priority, category, title, message, entity, target_role)
             VALUES ($1,'Pharmacy',$2,$3,'pharmacy_stock','pharmacist')`,
            [
              drug.stock === 0 ? 'critical' : 'warning',
              `${drug.stock === 0 ? 'OUT OF STOCK' : 'Low Stock'}: ${drug.generic_name} ${drug.strength || ''}`,
              `Current stock: ${drug.stock}. Reorder level: ${drug.reorder_level}. Please raise a purchase request.`
            ]
          );
        }
      }
      if (lowStock.rows.length) console.log(`[CRON] Stock alerts: ${lowStock.rows.length} items below reorder level`);
    } catch (err) {
      console.error('[CRON] Stock check failed:', err.message);
    }
  });

  // ── Every day at 7 AM: Alert for blood units expiring within 3 days
  cron.schedule('0 7 * * *', async () => {
    try {
      const expiring = await query(`
        SELECT bag_number, blood_group, component, expiry_date,
               EXTRACT(DAY FROM expiry_date - NOW())::int as days_left
        FROM blood_inventory
        WHERE status = 'Available' AND expiry_date BETWEEN NOW() AND NOW() + INTERVAL '3 days'`
      );

      for (const unit of expiring.rows) {
        await query(
          `INSERT INTO system_alerts (priority, category, title, message, entity, target_role)
           VALUES ('critical','Blood Bank',$1,$2,'blood_inventory','lab_tech')
           ON CONFLICT DO NOTHING`,
          [
            `Blood unit expiring: ${unit.bag_number} (${unit.blood_group})`,
            `${unit.component} expires in ${unit.days_left} day(s) on ${dayjs(unit.expiry_date).format('DD MMM YYYY')}. Action required.`
          ]
        );
      }
      if (expiring.rows.length) console.log(`[CRON] Blood expiry alerts: ${expiring.rows.length} units`);
    } catch (err) {
      console.error('[CRON] Blood expiry check failed:', err.message);
    }
  });

  // ── Every day at 6 AM: Flag staff with contract ending in < 90 days
  cron.schedule('0 6 * * *', async () => {
    try {
      const expiring = await query(`
        SELECT first_name, last_name, staff_number, contract_end_date,
               EXTRACT(DAY FROM contract_end_date - NOW())::int as days_left
        FROM staff
        WHERE term_of_employment != 'Permanent'
          AND contract_end_date BETWEEN NOW() AND NOW() + INTERVAL '90 days'
          AND status = 'Active'`
      );

      for (const emp of expiring.rows) {
        await query(
          `INSERT INTO system_alerts (priority, category, title, message, target_role)
           VALUES ($1,'HR',$2,$3,'hr')`,
          [
            emp.days_left <= 30 ? 'critical' : 'warning',
            `Contract expiring: ${emp.first_name} ${emp.last_name} (${emp.staff_number})`,
            `Contract ends in ${emp.days_left} day(s) on ${dayjs(emp.contract_end_date).format('DD MMM YYYY')}. Review renewal or separation.`
          ]
        );
      }
      if (expiring.rows.length) console.log(`[CRON] Contract expiry alerts: ${expiring.rows.length}`);
    } catch (err) {
      console.error('[CRON] Contract check failed:', err.message);
    }
  });

  // ── Every day at 6:30 AM: Equipment service due alerts
  cron.schedule('30 6 * * *', async () => {
    try {
      await query(`
        DO $$ BEGIN
          IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name='assets') THEN
            INSERT INTO system_alerts (priority, category, title, message, target_role)
            SELECT 'warning','Equipment',
                   'Service Due: ' || name || ' (' || asset_number || ')',
                   'Scheduled service due on ' || TO_CHAR(next_service,'DD Mon YYYY') || '. Location: ' || COALESCE(location,'Unknown'),
                   'admin'
            FROM assets
            WHERE next_service BETWEEN NOW() AND NOW() + INTERVAL '7 days'
              AND status = 'Active';
          END IF;
        END $$`
      );
    } catch (err) {
      console.error('[CRON] Equipment service check failed:', err.message);
    }
  });

  console.log('[CRON] All scheduled jobs started');
}

module.exports = { startScheduledJobs };
