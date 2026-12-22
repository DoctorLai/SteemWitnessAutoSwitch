'use strict';

const SMS_INTERVAL_MS = 24 * 60 * 60 * 1000;

function createMailer({ host, port, secure = true, user, pass, from, recipient }) {
  const transport = require('nodemailer').createTransport({
    host,
    port,
    secure,
    ...(user && { auth: { user, pass } }),
  });
  return (subject, text) => transport.sendMail({ from, to: recipient, subject, text });
}

function createTexter({ region, accessKeyId, secretAccessKey, number }) {
  // Loaded only when SMS is configured, because the AWS SDK is large.
  const { PublishCommand, SNSClient } = require('@aws-sdk/client-sns');
  const client = new SNSClient({ region, credentials: { accessKeyId, secretAccessKey } });
  return (message) => client.send(new PublishCommand({ Message: message, PhoneNumber: number }));
}

/** Sends alerts. A failed alert is logged and never stops the monitor. */
class Notifier {
  constructor({ config, log, now = Date.now }) {
    this.account = config.account;
    this.sendMail = config.email && createMailer(config.email);
    this.sendSms = config.aws && createTexter(config.aws);
    this.log = log;
    this.now = now;
    this.nextSmsAt = 0;
  }

  async missedBlock(totalMissed) {
    const subject = 'Missing a Block';
    await Promise.all([
      this.#mail(subject, `@${this.account} missed a block. Total missed: ${totalMissed}.`),
      this.#sms(subject),
    ]);
  }

  async switched(signingKey) {
    await this.#mail(
      'Switching Witness',
      `The signing key of @${this.account} is now ${signingKey}.`,
    );
  }

  async disabled() {
    await this.#mail(
      'Switching Witness',
      `@${this.account} kept missing blocks and no other signing key is left, so the witness is now disabled.`,
    );
  }

  async switchFailed(signingKey, error) {
    await this.#mail(
      'Switching Witness Failed',
      `Could not change the signing key of @${this.account} to ${signingKey}: ${error.message}`,
    );
  }

  /** Sends a test through every configured channel. Returns whether all of them worked. */
  async test() {
    const subject = 'Test Alert';
    const results = await Promise.all([
      this.#mail(subject, `Alerts for @${this.account} work.`),
      this.#sms(subject),
    ]);
    const sent = results.filter((result) => result !== undefined);
    if (sent.length === 0) {
      this.log('No alerts are configured. Add "email" or "aws" to the configuration.');
    }
    return sent.length > 0 && sent.every(Boolean);
  }

  // Both senders return true or false, or undefined if there was nothing to send.
  async #mail(subject, text) {
    if (!this.sendMail) {
      return undefined;
    }
    try {
      await this.sendMail(subject, text);
      this.log(`Email sent: ${subject}`);
      return true;
    } catch (error) {
      this.log(`Email failed: ${error.message}`);
      return false;
    }
  }

  // At most one SMS per day, because every message costs money.
  async #sms(subject) {
    if (!this.sendSms || this.now() < this.nextSmsAt) {
      return undefined;
    }
    this.nextSmsAt = this.now() + SMS_INTERVAL_MS;
    try {
      await this.sendSms(`${this.account} ${subject}`);
      this.log(`SMS sent: ${subject}`);
      return true;
    } catch (error) {
      this.nextSmsAt = 0;
      this.log(`SMS failed: ${error.message}`);
      return false;
    }
  }
}

module.exports = { Notifier };
