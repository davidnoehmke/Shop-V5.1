import {execFileSync, spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const headless = resolve(root, 'headless');
const [base, head = 'HEAD'] = process.argv.slice(2);
const isolated = new Map([
  ['headless/app/lib/light-energy.ts', 'tests/light-energy.test.mjs'],
  ['headless/app/lib/substrate-mix.ts', 'tests/substrate-mix.test.mjs'],
]);
export function selectTests(paths) {
  const relevant = paths.filter(p => p.startsWith('headless/') || p.startsWith('.github/'));
  if (!relevant.length) return [];
  if (relevant.some(p => !isolated.has(p))) return null;
  return [...new Set(relevant.map(p => isolated.get(p)))];
}
function main() {
  let selected = null;
  if (base && !/^0+$/.test(base)) {
    try {
      const paths = execFileSync('git', ['diff', '--no-renames', '--name-only', '-z', base, head, '--'], {cwd: root, encoding: 'utf8'}).split('\0').filter(Boolean);
      selected = selectTests(paths);
    } catch { console.warn('Diff unavailable; running full suite.'); }
  }
  if (selected?.length === 0) { console.log('No headless changes.'); return; }
  console.log(selected === null ? 'Full headless suite' : 'Selected: ' + selected.join(', '));
  const result = selected === null
    ? spawnSync('npm', ['test'], {cwd: headless, stdio: 'inherit', shell: process.platform === 'win32'})
    : spawnSync(process.execPath, ['--experimental-strip-types', '--test', ...selected], {cwd: headless, stdio: 'inherit'});
  process.exitCode = result.status ?? 1;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
