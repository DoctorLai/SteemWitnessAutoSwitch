# Contributing

Bug reports, ideas, translations and pull requests are welcome. Please follow the
[Code of Conduct](CODE_OF_CONDUCT.md), and report security problems
[privately](SECURITY.md).

## Setup

You need Node.js 22.13 or later. [.nvmrc](.nvmrc) has the recommended version for `nvm use`.

```bash
git clone https://github.com/DoctorLai/SteemWitnessAutoSwitch.git
cd SteemWitnessAutoSwitch
npm ci
npm run check
```

## Commands

| Command                | Purpose                                                       |
| ---------------------- | ------------------------------------------------------------- |
| `npm run check`        | Run everything that CI runs, except the Docker build.         |
| `npm test`             | Run the tests. `npm run test:watch` repeats them on a change. |
| `npm run coverage`     | Run the tests and fail below 80% coverage.                    |
| `npm run lint`         | Find problems with ESLint. `npm run lint:fix` corrects some.  |
| `npm run format`       | Format all files with Prettier.                               |
| `npm run build`        | Build the tutorial site in `dist/`.                           |
| `npm run docker:build` | Build the Docker image.                                       |

## Files

| Path                  | Content                                                      |
| --------------------- | ------------------------------------------------------------ |
| `monitor-witness.js`  | Starts the command line in `src/cli.js`.                     |
| `src/monitor.js`      | Decides when to send an alert and when to switch.            |
| `src/steem-client.js` | Talks to the RPC nodes.                                      |
| `src/notifier.js`     | Sends email and SMS.                                         |
| `src/config.js`       | Reads and checks the configuration.                          |
| `site/`               | Template, styles and translations of the tutorial site.      |
| `scripts/`            | Builds the site and the data of the JavaScript badge.        |
| `test/`               | Tests. `test/helpers/` has local stand-ins for the services. |
| `config.example.json` | Template for `config.json`.                                  |

The tests use the real `steem`, `nodemailer` and AWS packages with local servers. They never use the
network or a real account. To try a change with your own witness, use `npm run dry-run`.

## Tutorial site

Preview the site at <http://localhost:8000>:

```bash
npm run build
python3 -m http.server --directory dist 8000
```

Each language has a file in `site/lang/`. The build turns it into a static page. To correct a
translation, edit its file. To add a language, copy `en.json` to a file named after the
[language code](https://www.w3.org/International/articles/language-tags/). Translate the values, but
not the text between backticks.

The translations were created with AI. Corrections by native speakers are very welcome.

[site/site.config.json](site/site.config.json) turns Google Analytics and AdSense on or off, and sets
the AdSense client ID. The notices at the bottom of the page follow these settings. If you change
them, update [PRIVACY.md](PRIVACY.md) too.

## Pull requests

1. Create a branch from `main`.
2. Add a test for new or changed behavior.
3. Update the documentation. Add changes that users notice to [CHANGELOG.md](CHANGELOG.md), and set
   the version in `package.json` to the date, such as `2026.12.22`.
4. Run `npm run check` and open the pull request.

CI comments on the pull request with the test coverage. For pull requests from forks, the coverage is
in the summary of the CI run instead. After the merge, the site is published automatically.
