const express = require('express');
const router = express.Router();
const { query, withTransaction } = require('../config/database');
const { ok, created, paginated, fail, asyncHandler } = require('../middleware/response');
const { authenticate, authorize } = require('../middleware/auth');
const { nextBillNumber, nextReceiptNumber } = require('../utils/numbering');

router.use(authenticate);

// GET /api/billing/bills
router.get('/bills', asyncHandler(async (req, res) => {
  const { patientId, status, dateFrom, dateTo, page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;
  const params = [];
  const conditions = [];

  if (patientId) { params.push(patientId); conditions.push(`b.patient_id = $${params.length}`); }
  if (status)    { params.push(status);    conditions.push(`b.status = $${params.length}`); }
  if (dateFrom)  { params.push(dateFrom);  conditions.push(`b.bill_date >= $${params.length}`); }
  if (dateTo)    { params.push(dateTo);    conditions.push(`b.bill_date <= $${params.length}`); }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const count = await query(`SELECT COUNT(*) FROM bills b ${where}`, params);
  params.push(parseInt(limit), offset);

  const result = await query(
    `SELECT b.*,
            p.first_name || ' ' || p.last_name as patient_name,
            p.patient_number,
            tp.name as tariff_name,
            u.username as generated_by_name
     FROM bills b
     JOIN patients p ON p.id = b.patient_id
     LEFT JOIN tariff_plans tp ON tp.id = b.tariff_plan_id
     LEFT JOIN users u ON u.id = b.generated_by
     ${where}
     ORDER BY b.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return paginated(res, result.rows, parseInt(count.rows[0].count), page, limit);
}));

// GET /api/billing/bills/:id
router.get('/bills/:id', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT b.*,
            p.first_name || ' ' || p.last_name as patient_name,
            p.patient_number, p.phone,
            tp.name as tariff_name
     FROM bills b
     JOIN patients p ON p.id = b.patient_id
     LEFT JOIN tariff_plans tp ON tp.id = b.tariff_plan_id
     WHERE b.id = $1`,
    [req.params.id]
  );

  if (!result.rows.length) return fail(res, 'Bill not found', 404);
  const bill = result.rows[0];

  // Bill items
  const items = await query(
    'SELECT * FROM bill_items WHERE bill_id = $1 AND is_cancelled = FALSE ORDER BY created_at',
    [req.params.id]
  );
  bill.items = items.rows;

  // Payments
  const payments = await query(
    `SELECT pay.*, u.username as received_by_name
     FROM payments pay
     LEFT JOIN users u ON u.id = pay.received_by
     WHERE pay.bill_id = $1 ORDER BY pay.payment_date`,
    [req.params.id]
  );
  bill.payments = payments.rows;

  return ok(res, bill);
}));

// POST /api/billing/bills
router.post('/bills', asyncHandler(async (req, res) => {
  const { patientId, encounterId, admissionId, sponsorType, insuranceCompanyId,
          tariffPlanId, items, discountPct, notes } = req.body;

  if (!patientId || !items?.length) {
    return fail(res, 'Patient ID and at least one item are required');
  }

  const billNumber = await nextBillNumber();

  const bill = await withTransaction(async (client) => {
    let subtotal = 0;

    // Create bill
    const billResult = await client.query(
      `INSERT INTO bills (bill_number, patient_id, encounter_id, admission_id,
         tariff_plan_id, bill_date, status, notes, generated_by)
       VALUES ($1,$2,$3,$4,$5,CURRENT_DATE,'Draft',$6,$7) RETURNING *`,
      [billNumber, patientId, encounterId || null, admissionId || null,
       tariffPlanId || null, notes, req.user.id]
    );

    const bill = billResult.rows[0];

    // Insert items
    for (const item of items) {
      const itemTotal = (item.quantity || 1) * item.unitPrice;
      subtotal += itemTotal;

      await client.query(
        `INSERT INTO bill_items (bill_id, service_id, item_name, category, quantity, unit_price, total_price, discount_pct)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [bill.id, item.serviceId || null, item.itemName, item.category,
         item.quantity || 1, item.unitPrice, itemTotal, item.discountPct || 0]
      );
    }

    // Calculate totals
    const discAmt = subtotal * ((discountPct || 0) / 100);
    const total = subtotal - discAmt;

    await client.query(
      `UPDATE bills SET subtotal=$1, discount_pct=$2, discount_amt=$3, total=$4, balance=$4, status='Billed'
       WHERE id=$5`,
      [subtotal, discountPct || 0, discAmt, total, bill.id]
    );

    return { ...bill, subtotal, total, balance: total };
  });

  return created(res, bill, `Bill ${billNumber} generated`);
}));

// POST /api/billing/bills/:id/pay — record payment
router.post('/bills/:id/pay', asyncHandler(async (req, res) => {
  const { amount, paymentMethod, referenceNumber, claimNumber, notes } = req.body;

  if (!amount || !paymentMethod) return fail(res, 'Amount and payment method required');

  const billResult = await query('SELECT * FROM bills WHERE id = $1', [req.params.id]);
  if (!billResult.rows.length) return fail(res, 'Bill not found', 404);

  const bill = billResult.rows[0];
  if (['Paid', 'Cancelled'].includes(bill.status)) {
    return fail(res, `Bill is already ${bill.status}`);
  }

  const receiptNumber = await nextReceiptNumber();

  await withTransaction(async (client) => {
    // Record payment
    await client.query(
      `INSERT INTO payments (receipt_number, bill_id, patient_id, amount, payment_method,
         reference_number, claim_number, notes, received_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [receiptNumber, req.params.id, bill.patient_id, amount, paymentMethod,
       referenceNumber, claimNumber, notes, req.user.id]
    );

    // Update bill balance
    const newPaid = parseFloat(bill.amount_paid) + parseFloat(amount);
    const newBalance = parseFloat(bill.total) - newPaid;
    const newStatus = newBalance <= 0 ? 'Paid' : 'Partial';

    await client.query(
      `UPDATE bills SET amount_paid=$1, balance=$2, status=$3, updated_at=NOW() WHERE id=$4`,
      [newPaid, Math.max(0, newBalance), newStatus, req.params.id]
    );
  });

  return ok(res, { receiptNumber }, `Payment of UGX ${parseFloat(amount).toLocaleString()} recorded`);
}));

// GET /api/billing/dashboard — finance summary
router.get('/dashboard', asyncHandler(async (req, res) => {
  const today = new Date().toISOString().split('T')[0];

  const [todayBills, todayCollection, outstanding, monthRevenue] = await Promise.all([
    query(`SELECT COUNT(*) as count, SUM(total) as total FROM bills WHERE bill_date = $1 AND status != 'Cancelled'`, [today]),
    query(`SELECT COALESCE(SUM(amount),0) as total FROM payments WHERE payment_date::date = $1`, [today]),
    query(`SELECT COALESCE(SUM(balance),0) as total FROM bills WHERE status IN ('Billed','Partial')`),
    query(`SELECT COALESCE(SUM(amount),0) as total FROM payments WHERE DATE_TRUNC('month', payment_date) = DATE_TRUNC('month', NOW())`),
  ]);

  const payerBreakdown = await query(
    `SELECT payment_method, COUNT(*) as count, SUM(amount) as total
     FROM payments WHERE payment_date::date = $1
     GROUP BY payment_method ORDER BY total DESC`,
    [today]
  );

  const recentBills = await query(
    `SELECT b.bill_number, p.first_name || ' ' || p.last_name as patient_name,
            b.total, b.status, b.bill_date
     FROM bills b JOIN patients p ON p.id = b.patient_id
     ORDER BY b.created_at DESC LIMIT 8`
  );

  return ok(res, {
    todayBillCount: parseInt(todayBills.rows[0].count),
    todayBilledAmount: parseFloat(todayBills.rows[0].total || 0),
    todayCollection: parseFloat(todayCollection.rows[0].total),
    outstanding: parseFloat(outstanding.rows[0].total),
    monthRevenue: parseFloat(monthRevenue.rows[0].total),
    payerBreakdown: payerBreakdown.rows,
    recentBills: recentBills.rows,
  });
}));

// GET /api/billing/tariffs
router.get('/tariffs', asyncHandler(async (req, res) => {
  const result = await query('SELECT * FROM tariff_plans WHERE is_active = TRUE ORDER BY name');
  return ok(res, result.rows);
}));

// GET /api/billing/services
router.get('/services', asyncHandler(async (req, res) => {
  const { category, search } = req.query;
  const params = [];
  const conditions = ['sc.is_active = TRUE'];

  if (category) { params.push(category); conditions.push(`sc.category = $${params.length}`); }
  if (search)   { params.push(`%${search}%`); conditions.push(`sc.name ILIKE $${params.length}`); }

  const result = await query(
    `SELECT sc.*, d.name as dept_name
     FROM service_catalog sc
     LEFT JOIN departments d ON d.id = sc.department_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY sc.category, sc.name`,
    params
  );
  return ok(res, result.rows);
}));

module.exports = router;
