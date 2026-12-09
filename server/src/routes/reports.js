// Phase 4 reporting endpoints. Every number is calculated from existing records.
// No editable report copies are stored, so reports cannot drift from source data.
import { comparisonPeriod, productRankings, summary } from '../reportMetrics.js';
import { Router } from 'express';
import { requireAuth, ownerOnly } from '../middleware/auth.js';
import Order from '../models/Order.js';
import Expense from '../models/Expense.js';
const router = Router();
router.use(requireAuth, ownerOnly);

function isDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
function range(req, res) {
  const { from, to } = req.query;
  if (!isDate(from) || !isDate(to) || from > to) {
    res.status(400).json({ message: 'Choose a valid start and end date.' });
    return null;
  }
  // Keep the report responsive and bound database work to a predictable period.
  const start = new Date(`${from}T00:00:00+08:00`);
  const end = new Date(new Date(`${to}T00:00:00+08:00`).getTime() + 86400000);
  if ((end - start) / 86400000 > 366) {
    res.status(400).json({ message: 'Date range cannot exceed 366 days.' });
    return null;
  }
  return { from, to, start, end };
}
const peso = cents => Math.round(cents) / 100;
const moneyCents = amount => Math.round(Number(amount) * 100);
const sortTotals = obj => Object.entries(obj).map(([name, cents]) => ({ name, amount: peso(cents) })).sort((a,b) => b.amount - a.amount || a.name.localeCompare(b.name));

router.get('/overview', async (req, res, next) => {
  const dates = range(req, res);
  if (!dates) return;
  const mode = req.query.comparison;
  if (mode !== undefined && mode !== 'previous-days' && mode !== 'month-to-date') {
    return res.status(400).json({ message: 'Choose a valid comparison period.' });
  }
  try {
    // Revenue here is the stated order total for completed AND fully paid orders.
    // paidCompletedAt is the first qualifying event, not the most recent edit time.
    const prior = comparisonPeriod(dates.from, dates.to, mode);
    const paid = { status: 'Completed', paymentStatus: 'Paid' };
    const previousStart = new Date(prior.from + 'T00:00:00+08:00');
    const previousEnd = new Date(new Date(prior.to + 'T00:00:00+08:00').getTime() + 86400000);
    const [orders, expenses, priorOrders, priorExpenses, undatedCount] = await Promise.all([
      Order.find({ ...paid, paidCompletedAt: { $gte: dates.start, $lt: dates.end } })
        .select('total source items paidCompletedAt').lean(),
      Expense.find({ expenseDate: { $gte: dates.from, $lte: dates.to } })
        .select('amountCents category expenseDate description').lean(),
      Order.find({ ...paid, paidCompletedAt: { $gte: previousStart, $lt: previousEnd } }).select('total').lean(),
      Expense.find({ expenseDate: { $gte: prior.from, $lte: prior.to } }).select('amountCents').lean(),
      Order.countDocuments({ ...paid, paidCompletedAt: null }),
    ]);
    const records = [];
    const days = new Map();
    // Manila-local reporting days (UTC+08:00; no DST).
    function addDay(day,field,amount) {
      if (!days.has(day)) days.set(day,{ date:day, salesCents:0, expensesCents:0, orders:0 });
      days.get(day)[field] += amount;
    }
    const sourceTotals = {}, categoryTotals = {};
    for (const order of orders) {
      const value=moneyCents(order.total);
      const source=order.source||'Other';
      sourceTotals[source]=(sourceTotals[source]||0)+value;
      const day=new Date(order.paidCompletedAt.getTime()+8*3600000).toISOString().slice(0,10);
      addDay(day,'salesCents',value);
      days.get(day).orders++;
      records.push({ id: String(order._id), type: 'Order', date: day, group: source,
        label: (order.items || []).map(item => item.quantity + ' × ' + item.name).join(', '), amount: peso(value) });
    }
    for (const expense of expenses) {
      records.push({ id: String(expense._id), type: 'Expense', date: expense.expenseDate, group: expense.category, label: expense.description, amount: peso(expense.amountCents) });
      categoryTotals[expense.category]=(categoryTotals[expense.category]||0)+expense.amountCents;
      addDay(expense.expenseDate,'expensesCents',expense.amountCents);
    }
    const trend=[...days.values()].sort((a,b)=>a.date.localeCompare(b.date))
      .map(d=>({date:d.date,sales:peso(d.salesCents),expenses:peso(d.expensesCents),orders:d.orders}));
    const current = summary(orders, expenses);
    const products = productRankings(orders, current.sales);
    res.set('Cache-Control','no-store');
    res.json({ from: dates.from, to: dates.to, summary: current, comparison: { ...prior, summary: summary(priorOrders, priorExpenses) },
      undatedCount, records, trend, salesBySource: sortTotals(sourceTotals), expensesByCategory: sortTotals(categoryTotals),
      products, topProducts: products.slice(0, 10), notes: [
        'Sales use the first date an order was both completed and fully paid, in Philippine time.',
        'Sales minus recorded expenses excludes unrecorded costs. Product sales use the order line prices.',
      ] });
  } catch(err){next(err);}
});
export default router;
