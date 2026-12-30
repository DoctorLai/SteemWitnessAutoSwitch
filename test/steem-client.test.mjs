import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import steem from 'steem';
import { SteemClient } from '../src/steem-client.js';
import { KEY_1, KEY_2 } from './helpers/config.mjs';
import { startSteemNode } from './helpers/fake-servers.mjs';

let first;
let second;
let messages;
let client;

const hostOf = (node) => new URL(node.url).host;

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
  vi.restoreAllMocks();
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
  expect(messages).toEqual([expect.stringContaining(`Request to ${hostOf(first)} failed: `)]);

  first[problem].clear();
  expect((await client.getWitness('tester')).signing_key).toBe(KEY_2);
});

test('names the node that failed, also after moving on from another one', async () => {
  first.failing.add('get_witness_by_account');
  await client.getWitness('tester');
  first.failing.clear();
  second.failing.add('get_witness_by_account');
  await client.getWitness('tester');
  expect(messages).toEqual([
    `Request to ${hostOf(first)} failed: get_witness_by_account failed (-32000)`,
    `Request to ${hostOf(second)} failed: get_witness_by_account failed (-32000)`,
  ]);
});

test('logs why a node cannot be reached', async () => {
  first.close();
  await client.getWitness('tester');
  expect(messages).toEqual([`Request to ${hostOf(first)} failed: fetch failed (ECONNREFUSED)`]);
});

test('does not expose URL credentials in native fetch errors or logs', async () => {
  const endpoint = new URL(first.url);
  endpoint.username = 'test-user';
  endpoint.password = 'test-pass';
  endpoint.pathname = '/private-path';
  endpoint.search = '?token=secret';
  const url = endpoint.href;
  client = new SteemClient({ nodes: [url], log: (message) => messages.push(message) });
  let failure;
  try {
    await client.getWitness('tester');
  } catch (error) {
    failure = error;
  }
  expect(failure).toBeInstanceOf(Error);
  const output = `${messages.join('\n')}\n${failure.stack}`;
  for (const secret of ['test-user', 'test-pass', 'private-path', 'token', 'secret', url]) {
    expect(output).not.toContain(secret);
  }
  expect(failure.cause).toBeUndefined();
});

test('keeps the reason of an error, but not the URL', async () => {
  const url = `${first.url}/private-path?token=secret`;
  client = new SteemClient({ nodes: [url], log: (message) => messages.push(message) });
  vi.spyOn(steem.api, 'getWitnessByAccountAsync').mockRejectedValue(
    new Error(`missing required active authority (${url})`, { cause: new Error('password') }),
  );
  let failure;
  try {
    await client.getWitness('tester');
  } catch (error) {
    failure = error;
  }
  expect(failure.message).toContain('missing required active authority');
  expect(`${messages.join('\n')}\n${failure.stack}`).not.toMatch(/secret|private-path|token/);
  expect(failure.cause).toBeUndefined();
});

test('reports the error of every node when all of them fail', async () => {
  first.failing.add('get_witness_by_account');
  second.witness = null;
  await expect(client.getWitness('tester')).rejects.toThrow(
    `${hostOf(first)}: get_witness_by_account failed (-32000); ${hostOf(second)}: @tester is not a witness`,
  );
});

test('rejects an unknown account', async () => {
  first.activeKeys = null;
  second.activeKeys = null;
  await expect(client.getActiveKeys('tester')).rejects.toThrow('@tester does not exist');
});
