import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, expect, test, vi } from 'vitest';
import { main } from '../src/cli.js';
import { ACTIVE_PUBLIC_KEY, createConfig, KEY_1, writeConfig } from './helpers/config.mjs';
import { startSteemNode } from './helpers/fake-servers.mjs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
let output;

beforeEach(() => {
  output = '';
  for (const method of ['log', 'error']) {
    vi.spyOn(console, method).mockImplementation((...parts) => {
      output += `${parts.join(' ')}\n`;
    });
  }
});

test('monitor-witness.js runs the command line', () => {
  const script = fileURLToPath(new URL('../monitor-witness.js', import.meta.url));
  expect(execFileSync(process.execPath, [script, '--version'], { encoding: 'utf8' })).toBe(
    `${version}\n`,
  );
});

test.each([
  [['--help'], 0, 'Usage: node monitor-witness.js'],
  [['--unknown'], 2, "Unknown option '--unknown'"],
  [['--config', 'missing.json'], 1, 'Cannot read the configuration'],
])('%j exits with code %i', async (args, exitCode, text) => {
  expect(await main(args)).toBe(exitCode);
  expect(output).toContain(text);
});

test('--check-config accepts a valid file', async () => {
  const file = writeConfig(createConfig());
  expect(await main(['--check-config', '--config', file])).toBe(0);
  expect(output).toContain('is ready to use');
});

test('--test-alerts fails when no alerts are configured', async () => {
  const file = writeConfig(createConfig());
  expect(await main(['--test-alerts', '--config', file])).toBe(1);
});

test.each([
  ['the right key', ACTIVE_PUBLIC_KEY, false],
  ['a wrong key', KEY_1, true],
])('keeps monitoring through an outage until it is stopped (%s)', async (_, activeKey, warns) => {
  const node = await startSteemNode({ witness: { signing_key: KEY_1 }, activeKeys: [activeKey] });
  node.failing.add('get_witness_by_account');
  const config = createConfig({ rpc_nodes: [node.url], interval: 1, period: 6 });
  const running = main(['--config', writeConfig(config)]);

  await vi.waitFor(() => expect(output).toContain('Check failed'), 5000);
  node.failing.clear();
  await vi.waitFor(() => expect(output).toContain('total missed = 100'), 5000);
  process.emit('SIGTERM');

  expect(await running).toBe(0);
  expect(output.includes('"key" is not an active key')).toBe(warns);
  node.close();
});
