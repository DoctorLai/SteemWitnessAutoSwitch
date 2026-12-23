import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Notifier } from '../src/notifier.js';
import { startMailServer, startSnsServer } from './helpers/fake-servers.mjs';

const HOUR = 60 * 60 * 1000;

let logs;
const log = (message) => logs.push(message);

beforeEach(() => {
  logs = [];
});

describe('email', () => {
  let server;
  let notifier;

  beforeEach(async () => {
    server = await startMailServer();
    const email = {
      host: '127.0.0.1',
      port: server.port,
      secure: false,
      user: 'user',
      pass: 'password',
      from: 'Witness Alert <alert@example.com>',
      recipient: 'me@example.com',
    };
    notifier = new Notifier({ config: { account: 'tester', email }, log });
  });

  afterEach(() => server.close());

  test.each([
    ['missedBlock', [104], 'Missing a Block', '@tester missed a block. Total missed: 104.'],
    ['switched', ['STM-key'], 'Switching Witness', 'The signing key of @tester is now STM-key.'],
    ['disabled', [], 'Switching Witness', 'the witness is now disabled.'],
    ['switchFailed', ['STM-key', new Error('no')], 'Switching Witness Failed', 'STM-key: no'],
  ])('is sent for %s', async (event, details, subject, text) => {
    await notifier[event](...details);
    expect(server.messages).toHaveLength(1);
    expect(server.messages[0]).toContain('From: Witness Alert <alert@example.com>');
    expect(server.messages[0]).toContain('To: me@example.com');
    expect(server.messages[0]).toContain(`Subject: ${subject}\n`);
    expect(server.messages[0]).toContain(text);
    expect(logs).toEqual([`Email sent: ${subject}`]);
  });

  test('failures are logged and do not throw', async () => {
    server.close();
    await notifier.missedBlock(104);
    expect(logs).toEqual([expect.stringContaining('Email failed: ')]);
  });
});

describe('SMS', () => {
  let sns;
  let now;
  let notifier;

  beforeEach(async () => {
    sns = await startSnsServer();
    vi.stubEnv('AWS_ENDPOINT_URL_SNS', sns.url);
    now = 0;
    const aws = {
      region: 'us-east-1',
      accessKeyId: 'id',
      secretAccessKey: 'secret',
      number: '+12025550123',
    };
    notifier = new Notifier({ config: { account: 'tester', aws }, log, now: () => now });
  });

  afterEach(() => sns.close());

  test('is sent for missed blocks at most once a day', async () => {
    await notifier.missedBlock(101);
    now = 23 * HOUR;
    await notifier.missedBlock(102);
    expect(sns.requests).toEqual([{ phone: '+12025550123', message: 'tester Missing a Block' }]);

    now = 24 * HOUR;
    await notifier.missedBlock(103);
    expect(sns.requests).toHaveLength(2);
  });

  test('is tried again at the next missed block after a failure', async () => {
    sns.failing = true;
    await notifier.missedBlock(101);
    expect(logs).toEqual(['SMS failed: Not allowed']);

    sns.failing = false;
    await notifier.missedBlock(102);
    expect(sns.requests).toHaveLength(1);
  });

  test('test() reports whether the alert was sent', async () => {
    expect(await notifier.test()).toBe(true);
    now = 24 * HOUR;
    sns.failing = true;
    expect(await notifier.test()).toBe(false);
  });
});

test('nothing is sent when no alerts are configured', async () => {
  const notifier = new Notifier({ config: { account: 'tester' }, log });
  await notifier.missedBlock(101);
  expect(logs).toEqual([]);
  expect(await notifier.test()).toBe(false);
  expect(logs).toEqual([expect.stringContaining('No alerts are configured')]);
});
