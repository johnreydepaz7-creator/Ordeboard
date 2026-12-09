const DAY = 86400000;
const iso = date => date.toISOString().slice(0, 10);
const cents = amount => Math.round(amount * 100);

export function comparisonPeriod(from, to, mode = 'auto') {
  const start = new Date(from);
  const end = new Date(to);
  if (mode !== 'previous-days' && start.getUTCDate() === 1 && from.slice(0, 7) === to.slice(0, 7)) {
    const previousEnd = new Date(start.getTime() - DAY);
    const previousStart = new Date(previousEnd);
    previousStart.setUTCDate(1);
    const lastOfMonth = new Date(end.getTime() + DAY).getUTCDate() === 1;
    if (mode === 'month-to-date' || !lastOfMonth) {
      previousEnd.setUTCDate(Math.min(end.getUTCDate(), previousEnd.getUTCDate()));
    }
    return { from: iso(previousStart), to: iso(previousEnd) };
  }
  const length = end - start + DAY;
  return { from: iso(new Date(start - length)), to: iso(new Date(start - DAY)) };
}

export function summary(orders, expenses) {
  const sales = orders.reduce((sum, order) => sum + cents(order.total), 0);
  const spent = expenses.reduce((sum, expense) => sum + expense.amountCents, 0);
  return { sales: sales / 100, expenses: spent / 100, balance: (sales - spent) / 100,
    orderCount: orders.length, expenseCount: expenses.length,
    averageOrderValue: orders.length ? Math.round(sales / orders.length) / 100 : null };
}

export function productRankings(orders, sales) {
  const products = new Map();
  for (const order of orders) {
    for (const item of order.items || []) {
      const name = item.name?.trim().replace(/\s+/g, ' ') || 'Unspecified product';
      const key = name.toLowerCase();
      const row = products.get(key) || { name, quantity: 0, revenueCents: 0 };
      row.quantity += item.quantity;
      row.revenueCents += cents(item.unitPrice * item.quantity);
      products.set(key, row);
    }
  }
  return [...products.values()].map(({ name, quantity, revenueCents }) => ({
    name, quantity, amount: revenueCents / 100, share: sales ? revenueCents / sales : 0,
  })).sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name));
}
