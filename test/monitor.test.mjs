import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { DISABLED_KEY, WitnessMonitor } from '../src/monitor.js';
import { SteemClient } from '../src/steem-client.js';
import { ACTIVE_PUBLIC_KEY, createConfig, KEY_1, KEY_2, KEY_3 } from './helpers/config.mjs';
import { startSteemNode } from './helpers/fake-servers.mjs';

let node;
let alerts;
let time;

beforeEach(async () => {
  node = await startSteemNode({
    witness: { signing_key: KEY_1 },
    activeKeys: [ACTIVE_PUBLIC_KEY],
  });
  alerts = [];
  time = 0;
});

afterEach(() => node.close());

function createMonitor({ dryRun, ...config } = {}) {
  const record =
    (type) =>
    (...details) =>
      alerts.push([type, ...details]);
  return new WitnessMonitor({
    config: createConfig(config),
    client: new SteemClient({ nodes: [node.url], log: () => {} }),
    notifier: {
      missedBlock: record('missed'),
      switched: record('switched'),
      disabled: record('disabled'),
      switchFailed: record('failed'),
    },
    log: () => {},
    dryRun,
    now: () => time,
  });
}

/** Checks once a minute, after each of the given numbers of newly missed blocks. */
async function checkAfterMissing(monitor, ...counts) {
  for (const count of counts) {
    time += 60_000;
    node.witness.total_missed += count;
    await monitor.check();
  }
}

const broadcastKeys = () =>
  node.broadcasts.map(({ operations }) => operations[0][1].block_signing_key);

describe('alerts', () => {
  test('are not sent while no block is missed', async () => {
    await checkAfterMissing(createMonitor(), 0, 0, 0);
    expect(alerts).toEqual([]);
  });

  test('are sent whenever the number of missed blocks goes up', async () => {
    await checkAfterMissing(createMonitor(), 0, 1, 0, 2);
    expect(alerts).toEqual([
      ['missed', 101],
      ['missed', 103],
    ]);
    expect(node.broadcasts).toEqual([]);
  });
});

describe('switching', () => {
  test('broadcasts the next key when the threshold is reached', async () => {
    await checkAfterMissing(createMonitor(), 0, 2, 2);

    expect(node.broadcasts).toHaveLength(1);
    expect(node.broadcasts[0].signatures).toHaveLength(1);
    expect(node.broadcasts[0].operations).toEqual([
      [
        'witness_update',
        {
          owner: 'tester',
          url: 'https://witness.example.com',
          block_signing_key: KEY_2,
          props: {
            account_creation_fee: '3.000 STEEM',
            maximum_block_size: 65536,
            sbd_interest_rate: 0,
          },
          fee: '3.000 STEEM',
        },
      ],
    ]);
    expect(alerts.at(-1)).toEqual(['switched', KEY_2]);
  });

  test('can publish another witness URL', async () => {
    await checkAfterMissing(createMonitor({ url: 'https://new.example.com' }), 0, 4);
    expect(node.broadcasts[0].operations[0][1].url).toBe('https://new.example.com');
  });

  test('ignores misses that are spread over more than the period', async () => {
    await checkAfterMissing(createMonitor({ threshold: 7 }), 0, 1, 1, 1, 1, 1, 1, 1, 1, 1);
    expect(node.broadcasts).toEqual([]);
  });

  test('counts increases at the period boundary despite polling jitter', async () => {
    const monitor = createMonitor({ period: 120, threshold: 2 });
    await checkAfterMissing(monitor, 0, 1);
    time += 1000;
    await checkAfterMissing(monitor, 1);
    expect(broadcastKeys()).toEqual([KEY_2]);
  });

  test('ignores decreasing counters without recording stale samples or duplicate alerts', async () => {
    const monitor = createMonitor({ period: 120, threshold: 4 });
    node.witness.total_missed = 104;
    await checkAfterMissing(monitor, 0);
    node.witness.total_missed = 100;
    await checkAfterMissing(monitor, 0);
    node.witness.total_missed = 104;
    await checkAfterMissing(monitor, 0);
    expect(node.broadcasts).toEqual([]);
    expect(alerts).toEqual([]);
    await checkAfterMissing(monitor, 4);
    expect(broadcastKeys()).toEqual([KEY_2]);
  });

  test('ignores misses during an RPC outage that is longer than the period', async () => {
    const monitor = createMonitor();
    await checkAfterMissing(monitor, 0);
    time += 60 * 60_000;
    await checkAfterMissing(monitor, 4);
    expect(alerts).toEqual([['missed', 104]]);
    expect(node.broadcasts).toEqual([]);
  });

  test('uses every key once and then disables the witness', async () => {
    await checkAfterMissing(createMonitor(), 0, 4, 0, 4, 0, 4, 0, 4);
    expect(broadcastKeys()).toEqual([KEY_2, KEY_3, DISABLED_KEY]);
    expect(alerts.at(-1)).toEqual(['disabled']);
  });

  test('tries again at the next check when the broadcast fails', async () => {
    const monitor = createMonitor();
    node.failing.add('broadcast_transaction_synchronous');
    await expect(checkAfterMissing(monitor, 0, 4)).rejects.toThrow('failed');
    expect(alerts.at(-1)).toEqual(['failed', KEY_2, expect.any(Error)]);

    node.failing.clear();
    await monitor.check();
    expect(broadcastKeys()).toEqual([KEY_2]);
  });

  test('does not return to a failed key when the answer to a broadcast is lost', async () => {
    const monitor = createMonitor();
    node.failing.add('broadcast_transaction_synchronous');
    await expect(checkAfterMissing(monitor, 0, 4)).rejects.toThrow('failed');
    node.failing.clear();
    node.witness.signing_key = KEY_2; // The transaction was accepted anyway.

    await checkAfterMissing(monitor, 0, 4);
    expect(broadcastKeys()).toEqual([KEY_3]);
  });

  test('starts counting again when the signing key is changed by hand', async () => {
    const monitor = createMonitor();
    await checkAfterMissing(monitor, 0, 3);
    node.witness.signing_key = KEY_3;
    await checkAfterMissing(monitor, 3);
    expect(node.broadcasts).toEqual([]);
  });

  test('only logs the change in a dry run', async () => {
    await checkAfterMissing(createMonitor({ dryRun: true }), 0, 4);
    expect(node.broadcasts).toEqual([]);
    expect(alerts).toEqual([['missed', 104]]);
  });
});

test('leaves a disabled witness alone until it gets a new key', async () => {
  const monitor = createMonitor();
  node.witness.signing_key = DISABLED_KEY;
  await checkAfterMissing(monitor, 0, 9);
  expect(alerts).toEqual([]);

  node.witness.signing_key = KEY_1;
  await checkAfterMissing(monitor, 0, 4);
  expect(broadcastKeys()).toEqual([KEY_2]);
});
