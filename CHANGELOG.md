# Changelog

This tool is installed from its Git repository, so its versions are dates.

## 2026-12-23

- The log names the RPC node that failed. After a node had failed once, it could name the wrong one.
- The log and the email about a failed switch say why a request failed. Passwords and tokens in the
  addresses of RPC nodes are still hidden.
- The Docker image uses Node.js 26.

## 2026-12-22

### Upgrade notes

- Git no longer tracks `config.json`. Follow [Upgrading](README.md#upgrading) once, or `git pull`
  stops with an error.
- Check the `url` setting. The old template set it to `https://steemyy.com`, and a switch publishes
  this URL for your witness. Remove the setting to keep your current URL.
- With Docker, build the image again.
- Node.js 22.13 or later is required.
- The tool now checks the configuration when it starts, and lists the settings that would stop it
  from working. Your existing settings keep their meaning.

### Fixed

- **Switching to a backup key works.** The transaction was never sent, because it lacked the chain
  properties of the witness and could not be signed. The current properties are now sent back
  unchanged.
- **Disabling the witness works.** The process stopped before it could send the transaction.
- The process no longer stops when an RPC node fails, after a switch, or when the witness is
  disabled.
- The Docker image starts again. It used Node.js 10, which Nodemailer 11 does not support.
- The email about a switch is sent only if the switch succeeded. A failed switch has its own email.
- A failed SMS no longer blocks SMS alerts for 24 hours.
- Blocks missed between the first two checks are reported.
- Log messages are readable again, instead of having a space between all letters.

### Added

- RPC failover: all nodes in `rpc_nodes` are used, not only the first one, and each request has a
  time limit.
- `--dry-run`, `--check-config`, `--test-alerts` and `--config`.
- A warning at startup if `key` is not an active key of the account.
- `url` and `email` are optional. `email.secure` can be turned off for mail servers with STARTTLS.
- A [tutorial site](https://doctorlai.github.io/SteemWitnessAutoSwitch/) in 25 languages.
- `docker-compose.yml`, tests, CI, and documentation for contributors.

### Changed

- SMS alerts use version 3 of the AWS SDK, because version 2 is no longer supported.
- The Docker image runs as an unprivileged user and never contains `config.json`.
- Emails are plain text.
- Updated vulnerable dependencies of the `steem` package.
