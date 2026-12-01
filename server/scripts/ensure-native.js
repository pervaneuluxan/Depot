// better-sqlite3 is a native module built for one Node.js version. After
// switching Node versions (nvm, fnm, a Homebrew upgrade) it fails to load with
// ERR_DLOPEN_FAILED, and the API dies on startup. This rebuilds it for the
// Node.js that is running now. It runs before `npm run dev` and `npm start`.
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

try {
  const Database = require('better-sqlite3');
  new Database(':memory:').close();
} catch (error) {
  if (error?.code !== 'ERR_DLOPEN_FAILED') throw error;
  console.log(`better-sqlite3 was built for another Node.js version. Rebuilding it for Node ${process.version}…`);
  execSync('npm rebuild better-sqlite3', { cwd: serverDir, stdio: 'inherit' });
}
