import {spawnSync} from 'node:child_process';
let target;
try { target=new URL(process.env.TEST_REDIS_REST_URL); } catch { console.error('Set TEST_REDIS_REST_URL to a disposable local Redis REST bridge.'); process.exit(2); }
if (target.protocol !== 'http:' || target.username || target.password || target.search || target.hash || !['localhost','127.0.0.1','[::1]'].includes(target.hostname)) {
  console.error('This local test runner accepts only a loopback Redis REST bridge.'); process.exit(2);
}
const env={TEST_REDIS_REST_URL:target.href};
for (const name of ['PATH','SystemRoot','WINDIR','TEMP','TMP','PATHEXT','COMSPEC']) if (process.env[name]) env[name]=process.env[name];
const result=spawnSync(process.execPath,['--test','test/staff-and-directory.test.js','test/weekend-passes.test.js','test/hub.test.js'],{stdio:'inherit',env});
process.exitCode=result.status ?? 1;
