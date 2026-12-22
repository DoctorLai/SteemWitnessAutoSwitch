import { afterEach, beforeEach, expect, test } from 'vitest';
import { SteemClient } from '../src/steem-client.js';
import { KEY_1, KEY_2 } from './helpers/config.mjs';
import { startSteemNode } from './helpers/fake-servers.mjs';

let first;
let second;
let messages;
let client;

beforeEach(async () => {
  first = await startSteemNode({ witness: { signing_key: KEY_1 } });
  second = await startSteemNode({ witness: { signing_key: KEY_2 } });
  messages = [];
  client = new SteemClient({
    nodes: [first.url, second.url],
    log: (message) => messages.push(message),
    timeoutMs: 1000,
  });
});

afterEach(() => {
  first.close();
  second.close();
});

test('uses the first node while it works', async () => {
  expect((await client.getWitness('tester')).signing_key).toBe(KEY_1);
  expect(messages).toEqual([]);
});

test.each(['failing', 'hanging'])('moves on from a %s node and stays there', async (problem) => {
  first[problem].add('get_witness_by_account');
  expect((await client.getWitness('tester')).signing_key).toBe(KEY_2);
  expect(messages).toEqual([expect.stringContaining(`Request to ${first.url} failed`)]);

  first[problem].clear();
  expect((await client.getWitness('tester')).signing_key).toBe(KEY_2);
});

test('logs why a node cannot be reached', async () => {
  first.close();
  await client.getWitness('tester');
  expect(messages).toEqual([`Request to ${first.url} failed: fetch failed (ECONNREFUSED)`]);
});

test('reports the last error when every node fails', async () => {
  first.failing.add('get_witness_by_account');
  second.witness = null;
  await expect(client.getWitness('tester')).rejects.toThrow('@tester is not a witness');
});

test('rejects an unknown account', async () => {
  first.activeKeys = null;
  second.activeKeys = null;
  await expect(client.getActiveKeys('tester')).rejects.toThrow('@tester does not exist');
});
