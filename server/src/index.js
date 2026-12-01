import { createApp } from './app.js';
import { config } from './config.js';
import { openDatabase } from './db/index.js';

const db = openDatabase(config.dbPath);
// Express 5 passes listen errors (such as a port already in use) to this callback.
const server = createApp(db).listen(config.port, (error) => {
  if (error) {
    const reason =
      error.code === 'EADDRINUSE'
        ? `Port ${config.port} is already in use. Stop the other API, or set API_PORT to a free port.`
        : error.message;
    console.error(`Store API could not start: ${reason}`);
    db.close();
    process.exit(1);
  }
  console.log(`Store API listening on http://localhost:${config.port}/api`);
  if (config.adminPasswordIsDefault && config.adminPassword) {
    console.log(
      'Admin: using the built-in password "admin" (accepted from this computer only). Set ADMIN_PASSWORD to change it.',
    );
  }
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
