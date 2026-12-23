'use strict';

const { setTimeout: sleep } = require('node:timers/promises');
const { parseArgs } = require('node:util');
const { auth } = require('steem');
const { version } = require('../package.json');
const { ConfigError, loadConfig } = require('./config');
const { log } = require('./log');
const { WitnessMonitor } = require('./monitor');
const { Notifier } = require('./notifier');
const { SteemClient } = require('./steem-client');

const USAGE = `Usage: node monitor-witness.js [options]

  --config <file>  Use another configuration file (default: config.json)
  --check-config   Check the configuration file and exit
  --test-alerts    Send a test email and SMS, then exit
  --dry-run        Monitor and send alerts, but never change the signing key
  --version        Print the version and exit
  --help           Print this help and exit`;

const OPTIONS = {
  config: { type: 'string', default: 'config.json' },
  'check-config': { type: 'boolean' },
  'test-alerts': { type: 'boolean' },
  'dry-run': { type: 'boolean' },
  version: { type: 'boolean' },
  help: { type: 'boolean' },
};

/** Warns early about a wrong key, which would otherwise only show up when a switch fails. */
async function checkActiveKey(client, { account, key }) {
  try {
    const activeKeys = await client.getActiveKeys(account);
    if (!activeKeys.includes(auth.wifToPublic(key))) {
      log(`Warning: "key" is not an active key of @${account}, so switching will probably fail.`);
    }
  } catch (error) {
    log(`Could not verify "key": ${error.message}`);
  }
}

async function monitorUntilStopped({ config, dryRun, signal }) {
  const client = new SteemClient({ nodes: config.rpc_nodes, log });
  const notifier = new Notifier({ config, log });
  const monitor = new WitnessMonitor({ config, client, notifier, log, dryRun });

  log(`Monitoring @${config.account} every ${config.interval} s${dryRun ? ' (dry run)' : ''}`);
  await checkActiveKey(client, config);
  while (!signal.aborted) {
    try {
      await monitor.check();
    } catch (error) {
      log(`Check failed: ${error.message}`);
    }
    // Rejects when `signal` aborts, which ends the loop.
    await sleep(config.interval * 1000, undefined, { signal }).catch(() => {});
  }
  log('Stopped');
}

/** Runs the command line and returns the exit code. */
async function main(args = process.argv.slice(2)) {
  let options;
  try {
    options = parseArgs({ args, options: OPTIONS }).values;
  } catch (error) {
    console.error(`${error.message}\n\n${USAGE}`);
    return 2;
  }
  if (options.help) {
    console.log(USAGE);
    return 0;
  }
  if (options.version) {
    console.log(version);
    return 0;
  }

  try {
    const config = loadConfig(options.config);
    if (options['check-config']) {
      console.log(`${options.config} is ready to use.`);
      return 0;
    }
    if (options['test-alerts']) {
      return (await new Notifier({ config, log }).test()) ? 0 : 1;
    }

    const controller = new AbortController();
    for (const name of ['SIGINT', 'SIGTERM']) {
      process.once(name, () => controller.abort());
    }
    await monitorUntilStopped({
      config,
      dryRun: options['dry-run'] ?? false,
      signal: controller.signal,
    });
    return 0;
  } catch (error) {
    console.error(error instanceof ConfigError ? error.message : error);
    return 1;
  }
}

module.exports = { main };
