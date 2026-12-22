import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import steem from 'steem';

const wif = (name) => steem.auth.toWif('tester', `not a real password: ${name}`, 'active');

export const ACTIVE_KEY = wif('active');
export const ACTIVE_PUBLIC_KEY = steem.auth.wifToPublic(ACTIVE_KEY);
export const [KEY_1, KEY_2, KEY_3] = ['node 1', 'node 2', 'node 3'].map((name) =>
  steem.auth.wifToPublic(wif(name)),
);

/** A complete configuration without alerts. */
export function createConfig(overrides) {
  return {
    account: 'tester',
    key: ACTIVE_KEY,
    signing_keys: [KEY_1, KEY_2, KEY_3],
    fee: '3.000 STEEM',
    interval: 60,
    period: 360,
    threshold: 4,
    rpc_nodes: ['https://rpc.example.com'],
    ...overrides,
  };
}

export function writeConfig(content) {
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'auto-switch-')), 'config.json');
  writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
  return file;
}
