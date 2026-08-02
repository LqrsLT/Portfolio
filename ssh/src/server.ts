import { readFileSync } from 'node:fs';
import { Server, type Connection } from 'ssh2';
import {
  HOST_KEY_PATH,
  MAX_SESSIONS,
  MAX_SESSIONS_PER_IP,
  SSH_HOST,
  SSH_PORT,
} from './config';
import { startSession } from './session';

function loadHostKey(): Buffer {
  try {
    return readFileSync(HOST_KEY_PATH);
  } catch {
    // Without a key there is no server, so say what to do rather than stack trace.
    console.error(`No host key at ${HOST_KEY_PATH}. Run: npm run keygen`);
    process.exit(1);
  }
}

const perIp = new Map<string, number>();
let total = 0;

function admit(ip: string): boolean {
  if (total >= MAX_SESSIONS) {
    return false;
  }
  const used = perIp.get(ip) ?? 0;
  if (used >= MAX_SESSIONS_PER_IP) {
    return false;
  }
  perIp.set(ip, used + 1);
  total += 1;
  return true;
}

function release(ip: string): void {
  const used = perIp.get(ip) ?? 1;
  if (used <= 1) {
    perIp.delete(ip);
  } else {
    perIp.set(ip, used - 1);
  }
  total = Math.max(0, total - 1);
}

function onConnection(client: Connection, info: { ip: string }): void {
  const { ip } = info;

  if (!admit(ip)) {
    client.end();
    return;
  }

  let released = false;
  const done = (): void => {
    if (!released) {
      released = true;
      release(ip);
    }
  };

  client.on('close', done);
  // ssh2 emits error on a dropped or malformed connection, and an unhandled one
  // would take the process down with it.
  client.on('error', () => done());

  // Nobody has an account here, so every connection is the same anonymous visitor.
  client.on('authentication', (ctx) => ctx.accept());

  client.on('ready', () => {
    client.on('session', (accept) => {
      const session = accept();
      startSession(session);
    });
  });
}

function main(): void {
  const hostKey = loadHostKey();
  const server = new Server({ hostKeys: [hostKey] }, onConnection);

  server.on('error', (cause: Error) => {
    console.error(`ssh server error: ${cause.message}`);
  });

  server.listen(SSH_PORT, SSH_HOST, () => {
    console.log(`ssh listening on ${SSH_HOST}:${SSH_PORT}`);
  });
}

main();
