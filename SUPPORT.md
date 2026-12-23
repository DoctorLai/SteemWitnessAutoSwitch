# Support

- Start with the [tutorial](https://doctorlai.github.io/SteemWitnessAutoSwitch/) or the
  [README](README.md).
- For questions, bugs and ideas,
  [open an issue](https://github.com/DoctorLai/SteemWitnessAutoSwitch/issues/new/choose).
- Report security problems privately, as described in [SECURITY.md](SECURITY.md).

**Never post your private keys, passwords or `config.json`.**

## Common problems

**`config.json is not ready to use`**: the message lists the settings to correct. Public keys start
with `STM`, and private keys start with `5`.

**`"key" is not an active key of @account`**: you may have used the posting, memo or signing key, or
the active key was changed. The tool cannot switch until this is fixed.

**`Request to … failed`**: this RPC node is down or slow. The tool uses the next one. If it happens
often, remove the node from `rpc_nodes`. If all nodes fail, the tool tries again at the next check.

**`Email failed` or `SMS failed`**: correct the settings and try again with `npm run test-alerts`. For
mail servers on port 587, set `"secure": false`.

**Blocks are missed, but the key does not change**: fewer than `threshold` blocks were missed within
`period`. See [Choosing a threshold](README.md#choosing-a-threshold).

**`permission denied, open 'config.json'` in Docker**: the user with the ID 1000 must be able to read
the file. See [Docker](README.md#docker).

**The witness is disabled**: every signing key was used. Repair a node, publish its signing key with
your wallet, and restart the tool.
