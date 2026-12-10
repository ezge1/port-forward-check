import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as net from 'node:net';
import { formatCsv, parseTarget, probe } from '../src/probe.ts';

async function listen(callback: (port: number) => Promise<void>): Promise<void> {
  const server = net.createServer((socket) => {
    socket.end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') {
    server.close();
    throw new Error('server did not bind to a TCP port');
  }
  try {
    await callback(address.port);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('parseTarget accepts host and port', () => {
  assert.deepEqual(parseTarget('localhost:5432'), { host: 'localhost', port: 5432 });
  assert.deepEqual(parseTarget(' 127.0.0.1:80 '), { host: '127.0.0.1', port: 80 });
});

test('parseTarget rejects malformed targets', () => {
  assert.throws(() => parseTarget('localhost'), /expected host:port/);
  assert.throws(() => parseTarget(':5432'), /expected host:port/);
  assert.throws(() => parseTarget('localhost:0'), /port must be/);
  assert.throws(() => parseTarget('localhost:70000'), /port must be/);
});

test('probe reports success and a non-negative RTT', async () => {
  await listen(async (port) => {
    const result = await probe({ host: '127.0.0.1', port, timeoutMs: 1000 });
    assert.equal(result.ok, true);
    assert.equal(result.error, null);
    assert.ok(result.rttMs !== null && result.rttMs >= 0);
  });
});

test('formatCsv escapes commas', () => {
  const line = formatCsv({
    host: '127.0.0.1',
    port: 5432,
    ok: false,
    rttMs: null,
    error: 'connect refused, retry',
  });
  assert.equal(line, 'fail,127.0.0.1,5432,,"connect refused, retry"');
});
