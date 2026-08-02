// Drives a real ssh session against a running server and checks the output.
// Usage: node scripts/smoke.mjs [port]
import { Client } from 'ssh2';

const PORT = Number(process.argv[2] ?? 2222);
const PROMPT = '> ';
const INVISIBLE = /\x1b\[[0-9;]*m|\x1b\]8;;.*?\x1b\\/g;
const STEP_TIMEOUT_MS = 8000;

// Each step is a command and something its output must contain.
const STEPS = [
  ['help', 'this list'],
  ['about', ''],
  ['projects', 'open esread'],
  ['projects --lang c++', 'open '],
  ['open portfolio-site', 'built with'],
  ['open nope', 'No project called'],
  ['open', 'Which one'],
  ['find esp32', ''],
  ['skills', ''],
  ['cv', ''],
  ['host', ''],
  ['neofetch', ''],
  ['ls', ''],
  ['contact', '@'],
  ['nonsense', 'I do not know'],
  ['map', 'I do not know'],
  ['admin', 'I do not know'],
];

const COLS = Number(process.env.COLS ?? 80);

function connect() {
  return new Promise((resolve, reject) => {
    const client = new Client();
    client.on('ready', () => resolve(client));
    client.on('error', reject);
    client.connect({
      host: '127.0.0.1',
      port: PORT,
      username: 'visitor',
      // the server accepts any auth, this just satisfies the client
      password: '',
      tryKeyboard: false,
    });
  });
}

function openShell(client) {
  return new Promise((resolve, reject) => {
    client.shell(
      { term: 'xterm-256color', cols: COLS, rows: 24 },
      (err, stream) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(stream);
      },
    );
  });
}

const transcript = [];
const failures = [];

const client = await connect();
const stream = await openShell(client);

// One listener for the whole session. Attaching per step would drop anything that
// arrived between them, which is exactly where the editing keys land.
let pending = '';
let waiter = null;

stream.on('data', (chunk) => {
  const text = chunk.toString('utf8');
  transcript.push(text);
  pending += text;
  if (waiter && pending.replace(INVISIBLE, '').endsWith(PROMPT)) {
    const settle = waiter;
    waiter = null;
    settle(take());
  }
});

function take() {
  const out = pending;
  pending = '';
  return out;
}

function waitForPrompt() {
  if (pending.replace(INVISIBLE, '').endsWith(PROMPT)) {
    return Promise.resolve(take());
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      waiter = null;
      reject(
        new Error(
          `timed out waiting for a prompt, got: ${JSON.stringify(pending.slice(-120))}`,
        ),
      );
    }, STEP_TIMEOUT_MS);
    waiter = (value) => {
      clearTimeout(timer);
      resolve(value);
    };
  });
}

await waitForPrompt();

for (const [command, expected] of STEPS) {
  stream.write(`${command}\r`);
  const body = (await waitForPrompt()).replace(/\r/g, '');
  if (expected && !body.includes(expected)) {
    failures.push(`${command}: expected ${JSON.stringify(expected)}`);
  }
  if (/Something went wrong|Could not load/.test(body)) {
    failures.push(`${command}: the command failed at runtime`);
  }
}

// Line editing: type keys, check the redrawn line, run it. History is seeded with
// real commands first, because the steps above end on deliberately unknown ones.
const UP = '\x1b[A';
const LEFT = '\x1b[D';
const CTRL_U = '\x15';

for (const seed of ['help', 'about']) {
  stream.write(`${seed}\r`);
  await waitForPrompt();
}

const EDITS = [
  { keys: [UP], expect: 'about', label: 'history recall' },
  { keys: [UP, UP], expect: 'help', label: 'history walks back' },
  // 'hep', left once, then 'l' lands between p and its left neighbour
  { keys: ['hep', LEFT, 'l'], expect: 'help', label: 'insert at cursor' },
  {
    keys: ['garbage', CTRL_U, 'about'],
    expect: 'about',
    label: 'ctrl-u clears',
  },
];

// The editor redraws with a carriage return, so the live line is whatever came
// after the last CR or LF.
function currentLine() {
  const all = transcript.join('');
  const cut = Math.max(all.lastIndexOf('\r'), all.lastIndexOf('\n'));
  return all.slice(cut + 1).replace(INVISIBLE, '');
}

for (const { keys, expect, label } of EDITS) {
  for (const key of keys) {
    stream.write(key);
  }
  await new Promise((r) => setTimeout(r, 300));
  const shown = currentLine();
  if (!shown.includes(expect)) {
    failures.push(`${label}: line showed ${JSON.stringify(shown.slice(-40))}`);
  }
  stream.write('\r');
  const output = await waitForPrompt();
  if (/I do not know/.test(output)) {
    failures.push(`${label}: ran something the terminal did not recognise`);
  }
}

// Two sessions in one room. This is the only check that proves the feature, the
// rest of the file only ever talks to itself.
const otherClient = await connect();
const otherStream = await openShell(otherClient);
const otherOut = [];
otherStream.on('data', (chunk) => otherOut.push(chunk.toString('utf8')));

async function waitFor(condition, label) {
  const deadline = Date.now() + STEP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (condition()) {
      return true;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  failures.push(`chat: ${label}`);
  return false;
}

// both sockets need a moment to reach the room before anyone speaks
await new Promise((r) => setTimeout(r, 1000));

const MESSAGE = `smoke ${Date.now()}`;
otherStream.write(`send ${MESSAGE}\r`);

await waitFor(
  () => transcript.join('').includes(MESSAGE),
  'the first session never heard what the second one said',
);
await waitFor(
  () => otherOut.join('').includes(MESSAGE),
  'the sender never saw its own message come back',
);

// The room counts both of them, and an ssh session is counted like any browser.
take();
stream.write('who\r');
const roster = (await waitForPrompt()).replace(/\r/g, '');
if (!/\d+ connected/.test(roster)) {
  failures.push(
    `chat: who did not report a count, got ${JSON.stringify(roster.slice(-80))}`,
  );
}

// The same message twice in a row is refused, so a flood cannot echo forever.
take();
otherStream.write(`send ${MESSAGE}\r`);
await new Promise((r) => setTimeout(r, 500));
if (!otherOut.join('').includes('you just said that')) {
  failures.push('chat: a repeated message was not refused');
}

otherStream.write('\x04');
otherClient.end();

stream.write('\x04');
client.end();

// Nothing should run past the window the client asked for.
for (const printed of transcript.join('').replace(/\r/g, '').split('\n')) {
  const visible = printed.replace(INVISIBLE, '').length;
  if (visible > COLS) {
    failures.push(
      `line of ${visible} columns exceeds ${COLS}: ${printed.slice(0, 60)}`,
    );
  }
}

process.stdout.write(transcript.join('').replace(/\r/g, ''));
process.stdout.write('\n\n');

if (failures.length > 0) {
  console.error(`FAIL\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(
  `OK, ${STEPS.length} commands, ${EDITS.length} edits, and two sessions in one room`,
);
