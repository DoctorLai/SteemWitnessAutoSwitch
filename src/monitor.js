'use strict';

// Using this key as the signing key disables a witness.
const DISABLED_KEY = 'STM1111111111111111111111111111111114T1Anm';

class WitnessMonitor {
  constructor({ config, client, notifier, log, dryRun = false }) {
    this.config = config;
    this.client = client;
    this.notifier = notifier;
    this.log = log;
    this.dryRun = dryRun;
    this.signingKeys = config.signing_keys;
    this.currentKey = null;
    // Total missed blocks at each check with the current key, oldest first.
    this.samples = [];
  }

  /** Checks the witness once. Alerts are sent in the background, so they never delay a switch. */
  async check() {
    const witness = await this.client.getWitness(this.config.account);
    const { signing_key: signingKey, total_missed: totalMissed } = witness;

    // Blocks missed with a previous key say nothing about the current node.
    if (signingKey !== this.currentKey) {
      this.currentKey = signingKey;
      this.samples = [];
    }
    if (signingKey === DISABLED_KEY) {
      this.log('The witness is disabled. Waiting for a new signing key.');
      return;
    }

    this.log(`${signingKey} total missed = ${totalMissed}`);
    const previous = this.samples.at(-1);
    this.samples.push(totalMissed);
    if (this.samples.length > this.config.period / this.config.interval) {
      this.samples.shift();
    }

    if (totalMissed > previous) {
      this.log(`Report missing: ${totalMissed}`);
      this.notifier.missedBlock(totalMissed);
    }
    if (totalMissed - this.samples[0] >= this.config.threshold) {
      await this.#switchKey(witness);
    }
  }

  async #switchKey(witness) {
    const otherKeys = this.signingKeys.filter((key) => key !== witness.signing_key);
    const nextKey = otherKeys[0] ?? DISABLED_KEY;

    if (this.dryRun) {
      this.log(`Dry run: would switch to ${nextKey}`);
      this.samples = [];
      return;
    }

    this.log(`Switching to ${nextKey}`);
    // Do this first: the transaction may be accepted even if the answer never arrives.
    this.signingKeys = otherKeys;
    try {
      await this.client.setSigningKey(this.config, nextKey, witness);
    } catch (error) {
      // The samples are kept, so the next check tries again.
      this.notifier.switchFailed(nextKey, error);
      throw error;
    }
    this.log(`Switched to ${nextKey}`);
    this.samples = [];
    if (nextKey === DISABLED_KEY) {
      this.notifier.disabled();
    } else {
      this.notifier.switched(nextKey);
    }
  }
}

module.exports = { DISABLED_KEY, WitnessMonitor };
