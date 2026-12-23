'use strict';

const steem = require('steem');

// A node that stops answering must not hold up the failover.
const REQUEST_TIMEOUT_MS = 15_000;

class AccountError extends Error {}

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
        throw new AccountError(`@${account} is not a witness`);
      }
      return witness;
    });
  }

  getActiveKeys(account) {
    return this.#tryNodes(async () => {
      const [data] = await steem.api.getAccountsAsync([account]);
      if (!data) {
        throw new AccountError(`@${account} does not exist`);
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
    let lastError;
    for (const [index, node] of [...this.nodes].entries()) {
      try {
        steem.api.setOptions({ url: node, uri: node, fetchMethod: this.fetch });
        return await request();
      } catch (error) {
        const code = ['ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'ETIMEDOUT'].includes(
          error.cause?.code,
        )
          ? ` (${error.cause.code})`
          : '';
        const reason =
          error instanceof AccountError
            ? error.message
            : error.message === 'fetch failed'
              ? `fetch failed${code}`
              : 'RPC request failed';
        lastError = new Error(reason);
        this.log(`Request to RPC node ${index + 1} failed: ${reason}`);
        // Start with the next node from now on.
        this.nodes.push(this.nodes.shift());
      }
    }
    throw lastError;
  }
}

module.exports = { SteemClient };
