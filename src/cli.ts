import { formatCsv, parseTarget, probe } from './probe.ts';
import type { ProbeResult, Target } from './probe.ts';
import { pathToFileURL } from 'node:url';

export interface CliOptions {
  target: Target;
  timeoutMs: number;
  format: 'text' | 'csv';
}

export class UsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UsageError';
  }
}

function parseSeconds(value: string): number {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    throw new UsageError(`timeout must be a positive number of seconds, got ${value}`);
  }
  return Math.round(seconds * 1000);
}

export function parseArgs(argv: string[]): CliOptions {
  let targetText: string | null = null;
  let timeoutMs = 2000;
  let format: 'text' | 'csv' = 'text';
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--timeout') {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new UsageError('--timeout requires a value in seconds');
      }
      timeoutMs = parseSeconds(value);
      index += 1;
    } else if (arg === '--csv') {
      format = 'csv';
    } else if (arg.startsWith('-')) {
      throw new UsageError(`unknown option ${arg}`);
    } else if (targetText === null) {
      targetText = arg;
    } else {
      throw new UsageError(`unexpected extra argument ${arg}`);
    }
  }
  if (targetText === null) {
    throw new UsageError('usage: fwdcheck host:port [--timeout seconds] [--csv]');
  }
  return { target: parseTarget(targetText), timeoutMs, format };
}

export function formatText(result: ProbeResult): string {
  const rtt = result.rttMs === null ? '-' : result.rttMs.toFixed(2);
  const suffix = result.error === null ? '' : ` error=${result.error}`;
  return `${result.ok ? 'ok' : 'fail'} ${result.host}:${result.port} rtt=${rtt}ms${suffix}`;
}

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  try {
    const options = parseArgs(argv);
    const result = await probe({
      host: options.target.host,
      port: options.target.port,
      timeoutMs: options.timeoutMs,
    });
    process.stdout.write(`${options.format === 'csv' ? formatCsv(result) : formatText(result)}\n`);
    return result.ok ? 0 : 1;
  } catch (error) {
    if (error instanceof UsageError) {
      process.stderr.write(`fwdcheck: ${error.message}\n`);
      return 2;
    }
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`fwdcheck: ${message}\n`);
    return 1;
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then((code) => {
    process.exitCode = code;
  });
}
