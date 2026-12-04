import * as net from 'node:net';

export interface Target {
  host: string;
  port: number;
}

export interface ProbeOptions extends Target {
  timeoutMs: number;
}

export interface ProbeResult extends Target {
  ok: boolean;
  rttMs: number | null;
  error: string | null;
}

export function parseTarget(raw: string): Target {
  const value = raw.trim();
  const split = value.lastIndexOf(':');
  if (split <= 0 || split === value.length - 1) {
    throw new Error(`expected host:port, got ${JSON.stringify(raw)}`);
  }
  const host = value.slice(0, split).trim();
  const portText = value.slice(split + 1).trim();
  if (!host || !/^\d+$/.test(portText)) {
    throw new Error(`expected host:port, got ${JSON.stringify(raw)}`);
  }
  const port = Number(portText);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`port must be 1..65535, got ${portText}`);
  }
  return { host, port };
}

function csvCell(value: string): string {
  const quote = '"';
  if (value.includes(',') || value.includes(quote) || value.includes('\n') || value.includes('\r')) {
    return `${quote}${value.replaceAll(quote, quote + quote)}${quote}`;
  }
  return value;
}

export function formatCsv(result: ProbeResult): string {
  const status = result.ok ? 'ok' : 'fail';
  const rtt = result.rttMs === null ? '' : result.rttMs.toFixed(3);
  const error = result.error ?? '';
  return [status, result.host, String(result.port), rtt, error].map(csvCell).join(',');
}

export async function probe(options: ProbeOptions): Promise<ProbeResult> {
  const started = process.hrtime.bigint();
  return await new Promise((resolve) => {
    let settled = false;
    const socket = net.createConnection({ host: options.host, port: options.port });
    const finish = (result: ProbeResult): void => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(options.timeoutMs, () => {
      finish({
        host: options.host,
        port: options.port,
        ok: false,
        rttMs: null,
        error: 'timeout',
      });
    });
    socket.once('connect', () => {
      const elapsedNs = process.hrtime.bigint() - started;
      finish({
        host: options.host,
        port: options.port,
        ok: true,
        rttMs: Number(elapsedNs) / 1_000_000,
        error: null,
      });
    });
    socket.once('error', (error: Error) => {
      finish({
        host: options.host,
        port: options.port,
        ok: false,
        rttMs: null,
        error: error.message,
      });
    });
  });
}
