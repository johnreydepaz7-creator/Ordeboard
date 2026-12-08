import StatusMessage from './StatusMessage.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { BarChart3, Download, RefreshCcw } from 'lucide-react';
import SalesTrends, { groupTrend } from './SalesTrends.jsx';

const today = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
const iso = time => new Date(time).toISOString().slice(0, 10);
const peso = value => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(value);
const percent = value => new Intl.NumberFormat('en-PH', { maximumFractionDigits: 1 }).format(value) + '%';
const metrics = [
  ['sales', 'Completed paid sales'], ['expenses', 'Recorded expenses'], ['balance', 'Sales minus recorded expenses'],
  ['orderCount', 'Paid orders'], ['averageOrderValue', 'Average paid order'],
];

function change(current, previous, format) {
  if (current == null || previous == null) return 'No comparable average';
  const delta = Math.round((current - previous) * 100) / 100;
  if (!delta) return 'No change';
  const difference = (delta > 0 ? '+' : '−') + format(Math.abs(delta));
  return previous > 0 ? difference + ' (' + (delta > 0 ? '+' : '−') + percent(Math.abs(delta / previous * 100)) + ')' : difference;
}

function exportCsv(data, view, products) {
  const rows = [
    ['Report period', data.from, data.to], ['Comparison period', data.comparison.from, data.comparison.to],
    ['Undated completed paid orders across all dates', data.undatedCount], [],
    ['Metric', 'Selected period', 'Comparison period'],
    ...metrics.map(([key,label]) => [label, data.summary[key], data.comparison.summary[key]]),
    [], [view, 'From', 'To', 'Sales (PHP)', 'Expenses (PHP)', 'Paid orders'],
    ...groupTrend(data, view).map(row => [row.key, iso(row.from), iso(row.to), row.sales / 100, row.expenses / 100, row.orders]),
    [], ['Sales channel', 'Amount (PHP)'], ...data.salesBySource.map(row => [row.name, row.amount]),
    [], ['Expense category', 'Amount (PHP)'], ...data.expensesByCategory.map(row => [row.name, row.amount]),
    [], ['Product', 'Units', 'Sales (PHP)', 'Share of sales (%)'], ...products.map(row => [row.name, row.quantity, row.amount, row.share]),
  ];
  function cell(value) {
    const safe = typeof value === 'string' && /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
    return '"' + String(safe ?? '').replaceAll('"', '""') + '"';
  }
  const csv = '\ufeff' + rows.map(row => row.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `orderboard-${view.toLowerCase()}-${data.from}-to-${data.to}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function RecordDetails({ selection, report, close }) {
  const dialog = useRef(null);
  const [group, setGroup] = useState('');
  useEffect(() => { dialog.current.showModal(); }, []);
  const from = selection.from || report.from, to = selection.to || report.to;
  const entries = report.records.filter(row => row.date >= from && row.date <= to &&
    (!selection.type || row.type === selection.type) && (!selection.group || row.group === selection.group));
  const groups = [...new Set(entries.map(row => row.type + ' · ' + row.group))].sort();
  const visible = entries.filter(row => !group || row.type + ' · ' + row.group === group).sort((a,b) => b.date.localeCompare(a.date));
  return <dialog className="report-records report-panel" ref={dialog} onClose={close} aria-labelledby="report-detail-title">
    <header><h3 id="report-detail-title">{selection.title}</h3><form method="dialog"><button className="status-button">Close</button></form></header>
    <p>{from} through {to} · {visible.length} records</p>
    {!selection.group && groups.length > 0 && <label>Channel or category <select value={group} onChange={e => setGroup(e.target.value)}>
      <option value="">All records</option>{groups.map(name => <option key={name}>{name}</option>)}</select></label>}
    {visible.length ? <ul>{visible.map(row => <li key={row.type + row.id}>
      <div><strong>{row.label || row.type}</strong><small>{row.date} · {row.type} · {row.group} · #{row.id.slice(-6)}</small></div>
      <strong>{peso(row.amount)}</strong></li>)}</ul> : <p>No records in this selection.</p>}
  </dialog>;
}

function Ranking({ title, rows, onSelect }) {
  return <section className="report-panel"><h3>{title}</h3>{!rows.length && <p>No records for this period.</p>}
    {rows.map(row => <button className="report-rank-button report-ranking" key={row.name} onClick={() => onSelect(row.name)}>
      <div><strong>{row.name}</strong><span>{peso(row.amount)}</span></div>
      <div className="report-bar-track"><div className="report-bar" style={{width: row.amount / rows[0].amount * 100 + '%'}}/></div>
    </button>)}</section>;
}

export default function Reports({ request, active = true }) {
  const [from, setFrom] = useState(() => today().slice(0, 7) + '-01');
  const [to, setTo] = useState(today);
  const [report, setReport] = useState(null);
  const [view, setView] = useState('Daily');
  const [sort, setSort] = useState('quantity');
  const [selection, setSelection] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const sequence = useRef(0);
  async function load() {
    const id = ++sequence.current;
    if (!from || !to || from > to) { setError('Choose a valid date range.'); setLoading(false); return; }
    setSelection(null);
    setLoading(true);
    setError('');
    try {
      const result = await request(`/api/reports/overview?from=${from}&to=${to}`, { refresh: true });
      if (id === sequence.current) setReport(result);
    } catch (err) { if (id === sequence.current) setError(err.message); }
    finally { if (id === sequence.current) setLoading(false); }
  }
  useEffect(() => { if (active) load(); return () => { sequence.current++; }; }, [active]);
  const pending = report && (report.from !== from || report.to !== to);
  const products = report ? [...report.products].sort((a,b) => b[sort] - a[sort] || a.name.localeCompare(b.name)).slice(0, 10) : [];
  return <div className="reports-layout">
    <section className="report-panel"><div className="report-toolbar"><h3><BarChart3 size={19}/> Reports &amp; Analytics</h3>
      <div className="report-filters">
        <label>From<input type="date" value={from} onChange={e => setFrom(e.target.value)}/></label>
        <label>To<input type="date" value={to} onChange={e => setTo(e.target.value)}/></label>
        <button className="primary" disabled={loading} onClick={load}><RefreshCcw size={16}/>{loading ? 'Loading…' : 'Generate report'}</button>
        <button className="status-button" disabled={!report || pending || loading || !!error} onClick={() => exportCsv(report, view, products)}><Download size={16}/>Export CSV</button>
      </div></div>
      {error && <StatusMessage role="alert">{error}</StatusMessage>}
      {pending && <StatusMessage>Date changes are awaiting Generate report.</StatusMessage>}
      {report && <><h4>Report for {report.from} through {report.to}</h4><p>Compared with {report.comparison.from} through {report.comparison.to} · Philippine time</p>
        {report.undatedCount > 0 && <p><strong>{report.undatedCount} undated completed, paid {report.undatedCount === 1 ? 'order' : 'orders'} across all dates.</strong> These orders need a reporting date before they can appear in period totals.</p>}</>}
    </section>
    {report && <><div className="report-kpis">{metrics.map(([key, label]) => {
      const format = key === 'orderCount' ? String : peso;
      const value = report.summary[key];
      return <article key={key} className="report-kpi"><small>{label}</small><strong>{value == null ? 'No paid orders' : format(value)}</strong>
        <small>{change(value, report.comparison.summary[key], format)}</small></article>;
    })}</div>
    <SalesTrends key={report.from + report.to} report={report} view={view} setView={setView} onRecords={setSelection}/>
    <div className="report-columns">
      <Ranking title="Sales by channel" rows={report.salesBySource} onSelect={group => setSelection({title: group + ' sales', type: 'Order', group})}/>
      <Ranking title="Expenses by category" rows={report.expensesByCategory} onSelect={group => setSelection({title: group + ' expenses', type: 'Expense', group})}/>
      <section className="report-panel"><h3>Top products</h3><label>Rank by <select value={sort} onChange={e => setSort(e.target.value)}>
        <option value="quantity">Units sold</option><option value="amount">Sales amount</option></select></label>
        {!products.length && <p>No products for this period.</p>}
        {products.map(row => <div className="report-ranking" key={row.name}><div><strong>{row.name}</strong><span>{row.quantity} units</span></div>
          <small>{peso(row.amount)} · {percent(row.share)} of sales</small></div>)}</section>
    </div>
    <section className="report-panel"><h3>How to interpret this report</h3>{report.notes.map(note => <p key={note}>{note}</p>)}</section>
    {active && selection && <RecordDetails report={report} selection={selection} close={() => setSelection(null)}/>}
    </>}
  </div>;
}
