'use strict';

const steem = require('steem');

// A node that stops answering must not hold up the failover.
const REQUEST_TIMEOUT_MS = 15_000;

/** Sends requests to the first RPC node that answers. */
class SteemClient {
  constructor({ nodes, log, timeoutMs = REQUEST_TIMEOUT_MS }) {
    this.nodes = [...nodes];
    this.log = log;
    this.fetch = (url, options) =>
      fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
  }

  getWitness(account) {
    return this.#tryNodes(async () => {
      const witness = await steem.api.getWitnessByAccountAsync(account);
      if (!witness) {
        throw new Error(`@${account} is not a witness`);
      }
      return witness;
    });
  }

  getActiveKeys(account) {
    return this.#tryNodes(async () => {
      const [data] = await steem.api.getAccountsAsync([account]);
      if (!data) {
        throw new Error(`@${account} does not exist`);
      }
      return data.active.key_auths.map(([key]) => key);
    });
  }

  /**
   * Broadcasts a new signing key. A `witness_update` also replaces the URL and the chain properties,
   * so the current ones are sent back. `witness` is the result of getWitness().
   */
  setSigningKey({ account, key, url, fee }, signingKey, witness) {
    const { account_creation_fee, maximum_block_size, sbd_interest_rate } = witness.props;
    return this.#tryNodes(() =>
      steem.broadcast.witnessUpdateAsync(
        key,
        account,
        url ?? witness.url,
        signingKey,
        { account_creation_fee, maximum_block_size, sbd_interest_rate },
        fee,
      ),
    );
  }

  async #tryNodes(request) {
    const failures = [];
    for (const node of [...this.nodes]) {
      // The URL can contain a password or token, so logs and emails show only the host.
      const { host } = new URL(node);
      try {
        steem.api.setOptions({ url: node, uri: node, fetchMethod: this.fetch });
        return await request();
      } catch (error) {
        const code = error.cause?.code ? ` (${error.cause.code})` : '';
        const reason = error.message.replaceAll(node, host).replace(/https?:\/\/\S+/gi, host);
        failures.push(`${host}: ${reason}${code}`);
        this.log(`Request to ${host} failed: ${reason}${code}`);
        // Start with the next node from now on.
        this.nodes.push(this.nodes.shift());
      }
    }
    throw new Error(failures.join('; '));
  }
}

module.exports = { SteemClient };
