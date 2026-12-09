import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import SalesTrends from './SalesTrends.jsx';

const dayMs = 86_400_000;
const manilaOffset = 8 * 3_600_000;
const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
const signedPeso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', signDisplay: 'exceptZero' });
const signedPercent = new Intl.NumberFormat('en-PH', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });
const dateLabel = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeZone: 'UTC' });
const monthToDate = { id: 'month', label: 'Month to date', view: 'Weekly', comparison: 'month-to-date' };
const periods = [
  { id: 'today', label: 'Today', view: 'Daily', comparison: 'previous-days', daysBack: 0 },
  { id: 'week', label: 'Last 7 days', view: 'Daily', comparison: 'previous-days', daysBack: 6 },
  monthToDate,
];

function formatChange(current, previous) {
  const change = (Math.round(current * 100) - Math.round(previous * 100)) / 100;
  if (change === 0) return 'No change';
  const amount = signedPeso.format(change);
  return previous > 0 ? `${amount} (${signedPercent.format(change / previous)})` : amount;
}
const metrics = [
  ['sales', 'Completed and paid sales'],
  ['expenses', 'Recorded expenses'],
  ['balance', 'Sales minus expenses'],
];

export default function DashboardAnalytics({ request, navigate, active, refresh }) {
  const [period, setPeriod] = useState(monthToDate);
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const current = result?.period === period.id ? result : null;
  const report = current?.report;

  useEffect(() => {
    if (!active) return;
    let subscribed = true;
    async function load(force) {
      const now = Date.now() + manilaOffset;
      const to = new Date(now).toISOString().slice(0, 10);
      const from = period.daysBack === undefined
        ? to.slice(0, 7) + '-01'
        : new Date(now - period.daysBack * dayMs).toISOString().slice(0, 10);
      try {
        const report = await request(`/api/reports/overview?from=${from}&to=${to}&comparison=${period.comparison}`, { refresh: force });
        if (subscribed) setResult({ period: period.id, report });
      } catch {
        if (subscribed) setResult(previous => ({
          period: period.id,
          report: previous?.period === period.id ? previous.report : null,
          error: true,
        }));
      }
    }
    load(refresh > 0 || retry > 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') load(true);
    }, 45_000);
    return () => {
      subscribed = false;
      window.clearInterval(timer);
    };
  }, [active, period, refresh, request, retry]);

  return <section className="work-panel dash-analytics" aria-labelledby="dashboard-analytics-title">
    <div className="work-panel-head dash-analytics-head">
      <h3 id="dashboard-analytics-title">Sales &amp; expense analytics</h3>
      <div className="dash-analytics-actions">
        <div className="report-trends-views" role="group" aria-label="Analytics date range">
          {periods.map(option => <button type="button" key={option.id} className="status-button"
            aria-pressed={option === period} onClick={() => setPeriod(option)}>{option.label}</button>)}
        </div>
        <button className="text-action" type="button" onClick={() => navigate('Reports & Analytics')}>
          Open reports <ArrowRight size={16}/>
        </button>
      </div>
    </div>
    <div className="dash-analytics-body">
      {current?.error && <p className="dash-analytics-status" role="alert">
        {report ? 'Analytics could not refresh. Showing the last loaded totals.' : 'Sales and expense analytics could not load.'}
        <button type="button" className="inline-retry" onClick={() => setRetry(value => value + 1)}>Retry</button>
      </p>}
      {!current && <p className="dash-analytics-status" role="status">Loading sales and expenses…</p>}
      {report && <>
        <p className="dash-analytics-status">
          {dateLabel.formatRange(Date.parse(report.from), Date.parse(report.to))}
          {' compared with '}{dateLabel.formatRange(Date.parse(report.comparison.from), Date.parse(report.comparison.to))} · Philippine time
        </p>
        <div className="report-kpis dash-analytics-kpis">
          {metrics.map(([key, label]) => <article className="report-kpi" key={key}>
            <small>{label}</small>
            <strong>{peso.format(report.summary[key])}</strong>
            {key !== 'balance' && <small>{formatChange(report.summary[key], report.comparison.summary[key])}</small>}
          </article>)}
        </div>
        {report.undatedCount > 0 && <p className="dash-analytics-status">
          Completed and paid orders missing a reporting date are excluded from period totals ({report.undatedCount} across all dates).
        </p>}
        <SalesTrends key={`${period.id}-${report.from}-${report.to}`} report={report} view={period.view} title="Sales and expenses over time"/>
      </>}
    </div>
  </section>;
}
