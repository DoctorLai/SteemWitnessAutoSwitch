import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { loadConfig } from '../src/config.js';
import { ACTIVE_KEY, createConfig, writeConfig } from './helpers/config.mjs';

const example = JSON.parse(readFileSync(new URL('../config.example.json', import.meta.url)));

test('accepts a complete configuration', () => {
  const config = createConfig();
  expect(loadConfig(writeConfig(config))).toEqual(config);
});

test('accepts the example once the account and keys are filled in', () => {
  const { account, key, signing_keys } = createConfig();
  expect(() => loadConfig(writeConfig({ ...example, account, key, signing_keys }))).not.toThrow();
});

test('lists the placeholders that are left in the example', () => {
  expect(() => loadConfig(writeConfig(example))).toThrow(
    /"account".*\n.*"key".*\n.*"signing_keys"/,
  );
});

test.each([
  ['account', 'Not An Account'],
  ['key', 'STM-public-key'],
  ['signing_keys', []],
  ['signing_keys', [ACTIVE_KEY]],
  ['url', ''],
  ['fee', '3 STEEM'],
  ['interval', '60'],
  ['interval', 0],
  ['period', 119],
  ['threshold', 0],
  ['rpc_nodes', ['api.steemit.com']],
  ['email', { host: 'smtp.example.com' }],
  ['aws', { region: 'us-east-1' }],
])('rejects %s: %j', (name, value) => {
  const file = writeConfig(createConfig({ [name]: value }));
  expect(() => loadConfig(file)).toThrow(`- "${name}"`);
});

test.each([
  [{}, ['https://api.steemit.com']],
  [{ rpc_node: 'https://old.example.com' }, ['https://old.example.com']],
])('finds the RPC nodes of an older configuration: %j', (settings, nodes) => {
  const config = createConfig({ rpc_nodes: undefined, ...settings });
  expect(loadConfig(writeConfig(config)).rpc_nodes).toEqual(nodes);
});

test.each(['[]', 'null', '"text"'])('rejects a file that contains %s', (content) => {
  expect(() => loadConfig(writeConfig(content))).toThrow('must contain a JSON object');
});

test('does not print parts of a key when the JSON is broken', () => {
  const file = writeConfig(`{"key": ${ACTIVE_KEY}}`);
  let message;
  try {
    loadConfig(file);
  } catch (error) {
    message = error.message;
  }
  expect(message).toContain('is not valid JSON');
  expect(message).not.toContain(ACTIVE_KEY.slice(0, 5));
});
