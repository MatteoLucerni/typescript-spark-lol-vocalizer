import { existsSync, readFileSync } from 'node:fs';

const file = 'coverage/coverage-summary.json';
if (!existsSync(file)) {
  console.log('No coverage report was produced.');
  process.exit(0);
}

const { total } = JSON.parse(readFileSync(file, 'utf8'));
const rows = ['statements', 'branches', 'functions', 'lines']
  .map(metric => `| ${metric[0].toUpperCase()}${metric.slice(1)} | ${total[metric].pct}% | ${total[metric].covered} of ${total[metric].total} |`);

console.log(['### Coverage', '', '| Metric | Covered | Count |', '| --- | --- | --- |', ...rows].join('\n'));
