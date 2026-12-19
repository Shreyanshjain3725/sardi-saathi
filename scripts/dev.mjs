import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

console.log('Starting Sardi Saathi locally (API on :3001 + Web on :5173)...');
console.log('No AWS account required — using atomic MemoryStore.\n');

const api = spawn(npmCmd, ['run', 'dev', '--workspace=api'], { stdio: 'inherit', shell: isWin });
const web = spawn(npmCmd, ['run', 'dev', '--workspace=web'], { stdio: 'inherit', shell: isWin });

function shutdown() {
  api.kill();
  web.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
api.on('exit', (code) => { if (code) console.log(`API exited with ${code}`); });
web.on('exit', (code) => { if (code) console.log(`Web exited with ${code}`); });
