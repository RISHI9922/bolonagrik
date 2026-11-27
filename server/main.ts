import { join, resolve } from 'node:path';

import { createApp } from './app.ts';
import { openRepository } from './repository.ts';
import type { Repository } from './repository.ts';

function readInteger(name: string, fallback: number, max: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > max) {
    console.error(`Startup failed: ${name} must be a whole number from 1 to ${max}, got "${raw}".`);
    process.exit(1);
  }
  return value;
}

const SHUTDOWN_GRACE_MS = 5000;

const root = resolve(import.meta.dirname, '..');
const port = readInteger('PORT', 8080, 65535);
const host = process.env.HOST || '127.0.0.1';
const databaseFile = join(resolve(root, process.env.DATA_DIR || 'data'), 'bolonagrik.db');

let repository: Repository;
try {
  repository = openRepository(databaseFile, undefined, {
    maxBytes: readInteger('MAX_STORAGE_MB', 512, 1_000_000) * 1024 * 1024,
    minFreeBytes: readInteger('MIN_FREE_MB', 64, 1_000_000) * 1024 * 1024,
  });
} catch (error) {
  console.error(`Startup failed: cannot open the database at ${databaseFile}.`);
  console.error(error instanceof Error ? error.message : error);
  console.error('Check that DATA_DIR exists and is writable by this user.');
  process.exit(1);
}

const server = createApp({
  repository,
  staticDir: resolve(root, process.env.STATIC_DIR || 'dist'),
  submitLimit: readInteger('SUBMIT_LIMIT_PER_MINUTE', 30, 10_000),
  readLimit: readInteger('READ_LIMIT_PER_MINUTE', 600, 100_000),
  corsOrigin: process.env.DEV_CORS_ORIGIN || undefined,
  log: (line) => console.log(`${new Date().toISOString()} ${line}`),
});
server.on('error', (error) => {
  console.error(`Startup failed: cannot listen on ${host}:${port}. ${error.message}`);
  process.exit(1);
});

server.listen(port, host, () => {
  console.log(`BoloNagrik listening on http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
  console.log(`Database: ${databaseFile} (local demonstration storage, no external services)`);
});

function shutdown() {
  server.close(() => {
    repository.close();
    process.exit(0);
  });
  server.closeIdleConnections();
  // A slow upload must not hold the process open until it is killed.
  setTimeout(() => server.closeAllConnections(), SHUTDOWN_GRACE_MS).unref();
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
