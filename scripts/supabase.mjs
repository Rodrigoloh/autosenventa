import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
const require = createRequire(import.meta.url);
const cli = join(dirname(require.resolve('supabase/package.json')), 'dist/supabase.js');
const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  stdio: 'inherit', env: { ...process.env, SUPABASE_PROFILE: 'supabase' },
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
