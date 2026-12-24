import { spawnSync } from 'node:child_process';

const suites = [
  'tests/e2e/phase1.mjs',
  'tests/e2e/phase2to8.mjs',
  'tests/e2e/full.mjs',
];

for (const suite of suites) {
  console.log(`\n>>> Running ${suite}`);
  const res = spawnSync(process.execPath, [suite], { stdio: 'inherit' });
  if (res.status !== 0) {
    console.error(`\nE2E FAILED: ${suite}`);
    process.exit(res.status ?? 1);
  }
}
console.log('\nALL E2E SUITES PASSED');
