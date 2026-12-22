# Steem Witness Auto Switch

[![CI](https://github.com/DoctorLai/SteemWitnessAutoSwitch/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/DoctorLai/SteemWitnessAutoSwitch/actions/workflows/ci.yml)
[![Tutorial](https://img.shields.io/website?url=https%3A%2F%2Fdoctorlai.github.io%2FSteemWitnessAutoSwitch%2F&label=tutorial)](https://doctorlai.github.io/SteemWitnessAutoSwitch/)
[![Node.js](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FDoctorLai%2FSteemWitnessAutoSwitch%2Fmain%2Fpackage.json&query=%24.engines.node&label=Node.js&logo=nodedotjs&logoColor=white&color=339933)](package.json)
[![License](https://img.shields.io/github/license/DoctorLai/SteemWitnessAutoSwitch)](LICENSE)
[![Code style: Prettier](https://img.shields.io/badge/code_style-Prettier-ff69b4?logo=prettier&logoColor=white)](https://prettier.io/)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen)](CONTRIBUTING.md)
[![Privacy: no telemetry](https://img.shields.io/badge/privacy-no_telemetry-blue)](PRIVACY.md)

<details>
<summary>Repository activity and languages</summary>

[![Last commit](https://img.shields.io/github/last-commit/DoctorLai/SteemWitnessAutoSwitch)](https://github.com/DoctorLai/SteemWitnessAutoSwitch/commits/main)
[![Commit activity](https://img.shields.io/github/commit-activity/m/DoctorLai/SteemWitnessAutoSwitch)](https://github.com/DoctorLai/SteemWitnessAutoSwitch/graphs/commit-activity)
[![Open issues](https://img.shields.io/github/issues/DoctorLai/SteemWitnessAutoSwitch)](https://github.com/DoctorLai/SteemWitnessAutoSwitch/issues)
[![Open pull requests](https://img.shields.io/github/issues-pr/DoctorLai/SteemWitnessAutoSwitch)](https://github.com/DoctorLai/SteemWitnessAutoSwitch/pulls)
[![Stars](https://img.shields.io/github/stars/DoctorLai/SteemWitnessAutoSwitch?style=flat)](https://github.com/DoctorLai/SteemWitnessAutoSwitch)
[![Forks](https://img.shields.io/github/forks/DoctorLai/SteemWitnessAutoSwitch?style=flat)](https://github.com/DoctorLai/SteemWitnessAutoSwitch/forks)
[![Watchers](https://img.shields.io/github/watchers/DoctorLai/SteemWitnessAutoSwitch?style=flat)](https://github.com/DoctorLai/SteemWitnessAutoSwitch)
[![Repository size](https://img.shields.io/github/repo-size/DoctorLai/SteemWitnessAutoSwitch)](https://github.com/DoctorLai/SteemWitnessAutoSwitch)
[![Top language](https://img.shields.io/github/languages/top/DoctorLai/SteemWitnessAutoSwitch)](https://github.com/DoctorLai/SteemWitnessAutoSwitch)
[![JavaScript](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FDoctorLai%2FSteemWitnessAutoSwitch%2Fbadges%2Fjavascript.json)](.github/workflows/badges.yml)

</details>

Watches your [Steem](https://steem.com) witness, alerts you when it misses blocks, and switches to
a backup signing key automatically.

- Switches to the next signing key when too many blocks are missed in a short time.
- Disables the witness when no backup key is left, so it stops missing blocks.
- Sends alerts by email and SMS.
- Tries the next RPC node when one is down or too slow.
- Has a dry-run mode that shows what would happen without changing anything.
- Runs with Node.js, pm2 or Docker.

[Tutorial in 25 languages](https://doctorlai.github.io/SteemWitnessAutoSwitch/) |
[简体中文](https://doctorlai.github.io/SteemWitnessAutoSwitch/zh-CN/) |
[繁體中文](https://doctorlai.github.io/SteemWitnessAutoSwitch/zh-TW/) |
[Ask DeepWiki](https://deepwiki.com/DoctorLai/SteemWitnessAutoSwitch)

## How it works

1. Every `interval` seconds, it reads the signing key and the total number of missed blocks of your
   witness from the blockchain.
2. If the number has gone up, it sends an alert.
3. If it has gone up by `threshold` or more within `period` seconds, it broadcasts a
   `witness_update` with the next key in `signing_keys`. Your witness URL and chain properties stay
   the same.
4. If no key is left, it switches to the null key, which disables the witness. Once you publish a
   new signing key, monitoring continues.

A key that failed is not used again until you restart the tool. If a switch fails, for example
because all RPC nodes are down, the next check tries again.

The tool does not start or stop your nodes. Each signing key needs its own witness node, already
running and in sync. The public key in `signing_keys` belongs to the `private-key` in the
`config.ini` of that node. Run the tool on a different server than your main witness node. Otherwise, both
can fail at the same time.

## Quick start

You need [Node.js](https://nodejs.org/) 22.13 or later. To use Docker instead, see
[below](#docker).

```bash
git clone https://github.com/DoctorLai/SteemWitnessAutoSwitch.git
cd SteemWitnessAutoSwitch
npm ci --omit=dev
cp config.example.json config.json
chmod 600 config.json
```

Edit `config.json` as described in [Configuration](#configuration). Then check it, send a test
alert, and try a dry run. Press Ctrl+C to stop the dry run.

```bash
npm run config:check
npm run test-alerts
npm run dry-run
```

Start monitoring:

```bash
npm start
```

To keep it running in the background, use [pm2](https://pm2.keymetrics.io/):

```bash
npm install -g pm2
./start.sh
```

## Docker

```bash
git clone https://github.com/DoctorLai/SteemWitnessAutoSwitch.git
cd SteemWitnessAutoSwitch
cp config.example.json config.json
# Edit config.json, then:
docker compose run --rm auto-switch --check-config
docker compose run --rm auto-switch --test-alerts
docker compose up -d
docker compose logs -f
```

The container runs as an unprivileged user with the ID 1000, which must be able to read
`config.json`. To hide the file from other users of the server, run
`sudo chown 1000 config.json && sudo chmod 600 config.json`.

Without Docker Compose:

```bash
docker build -t auto-switch .
docker run -d --name autoswitch --init --restart unless-stopped \
  -v "$(pwd)/config.json:/app/config.json:ro" auto-switch
```

`config.json` is never copied into the image.

## Configuration

> [!WARNING]
> The active key can transfer your funds. Keep `config.json` private, and run the tool only on a
> computer you trust. See [SECURITY.md](SECURITY.md).

| Setting        | Meaning                                                                                                   |
| -------------- | --------------------------------------------------------------------------------------------------------- |
| `account`      | Your witness account name.                                                                                |
| `key`          | The private active key of the account. It signs the key change.                                           |
| `signing_keys` | The public signing keys of your witness nodes, in the order to use them. Include the one used now.        |
| `url`          | Optional. A new witness URL to publish with the key change. By default, the URL stays the same.           |
| `fee`          | The fee field of the `witness_update` transaction, such as `3.000 STEEM`.                                 |
| `interval`     | Seconds between two checks.                                                                               |
| `period`       | Length of the time window in seconds, at least twice `interval`.                                          |
| `threshold`    | Missed blocks within the time window that trigger a switch.                                               |
| `rpc_nodes`    | Steem RPC nodes. The next one is used when one fails or does not answer within 15 seconds.                |
| `email`        | Optional. Mail server (`host`, `port`, `secure`, `user`, `pass`) and addresses (`from`, `recipient`).     |
| `aws`          | Optional. [AWS SNS](https://aws.amazon.com/sns/) `region`, `accessKeyId`, `secretAccessKey` and `number`. |

Remove `email` or `aws` to turn that alert off. For a mail server that uses STARTTLS, usually on port
587, set `"secure": false`.

### Choosing a threshold

A top 20 witness produces a block about every 63 seconds. With the values in
[config.example.json](config.example.json), a switch happens after three to five minutes of downtime.

Other witnesses produce blocks much less often, so they may never miss four blocks within six
minutes. Use a longer `period` and a lower `threshold`, for example `"period": 86400` (one day) and
`"threshold": 2`.

## Alerts

| Event                                               | Email | SMS                      |
| --------------------------------------------------- | ----- | ------------------------ |
| Blocks were missed since the last check             | Yes   | At most once in 24 hours |
| The key was changed, or the witness was disabled    | Yes   | No                       |
| The key could not be changed (the tool tries again) | Yes   | No                       |

## Command line

```text
Usage: node monitor-witness.js [options]

  --config <file>  Use another configuration file (default: config.json)
  --check-config   Check the configuration file and exit
  --test-alerts    Send a test email and SMS, then exit
  --dry-run        Monitor and send alerts, but never change the signing key
  --version        Print the version and exit
  --help           Print this help and exit
```

## Upgrading

Git no longer tracks `config.json`, so that nobody commits their keys by accident. If you installed
the tool before 2026-12-22, move your configuration out of the way once:

```bash
mv config.json ../my-config.json
git restore config.json
git pull
mv ../my-config.json config.json
```

Then check the `url` setting. The old template set it to `https://steemyy.com`, and a switch publishes
this URL for your witness. Remove the setting to keep your current URL.

With Node.js, update the packages:

```bash
npm ci --omit=dev
npm run config:check
```

With Docker, replace the old container and image:

```bash
docker rm -f autoswitch
docker compose build
docker compose run --rm auto-switch --check-config
docker compose up -d
```

[CHANGELOG.md](CHANGELOG.md) lists what has changed.

## Development

```bash
npm ci
npm run check
```

`npm run check` checks the format, lints, runs the tests with a minimum coverage of 80%, and builds
the tutorial site. [CONTRIBUTING.md](CONTRIBUTING.md) explains the rest.

Questions? See [SUPPORT.md](SUPPORT.md).

## License

[MIT](LICENSE)
