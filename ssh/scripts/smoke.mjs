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

// Resolves once the stream has gone quiet at a prompt.
function waitForPrompt(stream, sink) {
  return new Promise((resolve, reject) => {
    let seen = '';
    const timer = setTimeout(() => {
      stream.off('data', onData);
      reject(
        new Error(
          `timed out waiting for a prompt, got: ${JSON.stringify(seen.slice(-120))}`,
        ),
      );
    }, STEP_TIMEOUT_MS);

    function onData(chunk) {
      const text = chunk.toString('utf8');
      seen += text;
      sink.push(text);
      // the prompt is coloured, so it ends with a reset rather than the space
      if (seen.replace(INVISIBLE, '').endsWith(PROMPT)) {
        clearTimeout(timer);
        stream.off('data', onData);
        resolve(seen);
      }
    }

    stream.on('data', onData);
  });
}

const transcript = [];
const failures = [];

const client = await connect();
const stream = await openShell(client);

await waitForPrompt(stream, transcript);

for (const [command, expected] of STEPS) {
  stream.write(`${command}\r`);
  const output = await waitForPrompt(stream, transcript);
  const body = output.replace(/\r/g, '');
  if (expected && !body.includes(expected)) {
    failures.push(`${command}: expected ${JSON.stringify(expected)}`);
  }
  if (/Something went wrong|Could not load/.test(body)) {
    failures.push(`${command}: the command failed at runtime`);
  }
}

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
console.log(`OK, ${STEPS.length} commands`);
