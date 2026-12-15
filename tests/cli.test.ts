import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as net from 'node:net';
import { formatText, main, parseArgs, UsageError } from '../src/cli.ts';

test('parseArgs applies defaults', () => {
  const options = parseArgs(['localhost:5432']);
  assert.equal(options.target.host, 'localhost');
  assert.equal(options.target.port, 5432);
  assert.equal(options.timeoutMs, 2000);
  assert.equal(options.format, 'text');
});

test('parseArgs reads timeout and CSV flags', () => {
  const options = parseArgs(['127.0.0.1:8080', '--timeout', '2.5', '--csv']);
  assert.equal(options.timeoutMs, 2500);
  assert.equal(options.format, 'csv');
});

test('parseArgs rejects invalid input', () => {
  assert.throws(() => parseArgs([]), UsageError);
  assert.throws(() => parseArgs(['localhost:5432', '--timeout']), UsageError);
  assert.throws(() => parseArgs(['localhost:5432', '--bogus']), UsageError);
});

test('formatText renders a failure', () => {
  const line = formatText({
    host: 'localhost',
    port: 5432,
    ok: false,
    rttMs: null,
    error: 'ECONNREFUSED',
  });
  assert.equal(line, 'fail localhost:5432 rtt=-ms error=ECONNREFUSED');
});

test('main returns zero for a reachable port', async () => {
  const server = net.createServer((socket) => {
    socket.end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address !== null && typeof address !== 'string');
  try {
    const code = await main([`127.0.0.1:${address.port}`, '--timeout', '1']);
    assert.equal(code, 0);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('main returns two for usage errors', async () => {
  const code = await main([]);
  assert.equal(code, 2);
});
