import assert from 'node:assert/strict';
import test from 'node:test';
import { comparisonPeriod } from '../src/reportMetrics.js';

test('compares a seven-day period starting on the first with the preceding seven days', () => {
  assert.deepEqual(comparisonPeriod('2026-12-01', '2026-12-07', 'previous-days'), {
    from: '2026-11-24', to: '2026-11-30',
  });
});

test('month-to-date comparisons match the day number or stop at the prior month end', () => {
  assert.deepEqual(comparisonPeriod('2026-02-01', '2026-02-28', 'month-to-date'), {
    from: '2026-01-01', to: '2026-01-28',
  });
  assert.deepEqual(comparisonPeriod('2026-03-01', '2026-03-30', 'month-to-date'), {
    from: '2026-02-01', to: '2026-02-28',
  });
});

test('regular reports still compare complete months with complete months', () => {
  assert.deepEqual(comparisonPeriod('2026-02-01', '2026-02-28'), {
    from: '2026-01-01', to: '2026-01-31',
  });
});
