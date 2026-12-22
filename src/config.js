'use strict';

const { readFileSync } = require('node:fs');
const { auth, utils } = require('steem');

const DEFAULT_RPC_NODE = 'https://api.steemit.com';
// setTimeout() cannot wait longer than this many seconds.
const MAX_INTERVAL = 2_147_483;

class ConfigError extends Error {}

function isText(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function isHttpUrl(value) {
  return isText(value) && /^https?:$/.test(URL.parse(value)?.protocol);
}

function isFilledList(value, isValid) {
  return Array.isArray(value) && value.length > 0 && value.every(isValid);
}

function hasFields(section, fields) {
  return fields.every((field) => section[field]);
}

/** Returns a message for every setting that would stop the monitor from working. */
function findProblems(config) {
  const { interval, period, threshold, email, aws } = config;
  const checks = [
    [
      isText(config.account) && utils.validateAccountName(config.account) === null,
      '"account" must be the name of your witness account',
    ],
    [
      isText(config.key) && auth.isWif(config.key),
      '"key" must be the private active key of the account (it starts with 5)',
    ],
    [
      isFilledList(config.signing_keys, (key) => isText(key) && auth.isPubkey(key)),
      '"signing_keys" must list public signing keys (they start with STM)',
    ],
    [config.url === undefined || isText(config.url), '"url" must be the URL of your witness'],
    [/^\d+\.\d{3} STEEM$/.test(config.fee), '"fee" must look like "3.000 STEEM"'],
    [
      Number.isFinite(interval) && interval >= 1 && interval <= MAX_INTERVAL,
      `"interval" must be a number of seconds from 1 to ${MAX_INTERVAL}`,
    ],
    [
      Number.isFinite(period) && period >= 2 * interval,
      '"period" must be a number of seconds, at least twice "interval"',
    ],
    [
      Number.isFinite(threshold) && threshold >= 1,
      '"threshold" must be a number of blocks, at least 1',
    ],
    [isFilledList(config.rpc_nodes, isHttpUrl), '"rpc_nodes" must list http(s) URLs'],
    [
      !email || hasFields(email, ['host', 'from', 'recipient']),
      '"email" needs "host", "from" and "recipient" (remove "email" to turn it off)',
    ],
    [
      !aws || hasFields(aws, ['region', 'accessKeyId', 'secretAccessKey', 'number']),
      '"aws" needs "region", "accessKeyId", "secretAccessKey" and "number" (remove "aws" to turn it off)',
    ],
  ];
  return checks.filter(([valid]) => !valid).map(([, message]) => message);
}

function readJson(file) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    throw new ConfigError(`Cannot read the configuration: ${error.message}`);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    // Some messages quote the surrounding text, which could be part of a private key.
    const reason = error.message.replace(/, (\.\.\.)?".*/s, '');
    throw new ConfigError(`${file} is not valid JSON: ${reason}`);
  }
}

function loadConfig(file) {
  const config = readJson(file);
  if (typeof config !== 'object' || config === null || Array.isArray(config)) {
    throw new ConfigError(`${file} must contain a JSON object`);
  }
  // `rpc_node` is the older setting for a single node.
  config.rpc_nodes ??= [config.rpc_node || DEFAULT_RPC_NODE];
  const problems = findProblems(config);
  if (problems.length > 0) {
    throw new ConfigError(`${file} is not ready to use:\n  - ${problems.join('\n  - ')}`);
  }
  return config;
}

module.exports = { ConfigError, loadConfig };
