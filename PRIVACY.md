# Privacy

## The tool

The tool has no telemetry. It connects only to the services in your `config.json`:

- **Steem RPC nodes** get your account name and, when the key changes, the signed transaction. This
  information is public on the blockchain.
- **Your mail server** gets the alerts and your mail credentials.
- **AWS SNS** gets the SMS alerts and your phone number.

These services, like any server, also see your IP address. Your private active key never leaves your
computer.

The log contains your account name, public keys, missed blocks, RPC addresses and error messages. It
does not contain private keys or passwords. The tool stores nothing else.

## The tutorial site

The [tutorial](https://doctorlai.github.io/SteemWitnessAutoSwitch/) is hosted on GitHub Pages. GitHub
logs the IP addresses of visitors, as described in the
[GitHub Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

If you change the theme, your browser stores the choice under `SteemWitnessAutoSwitch.theme`. It is
not sent anywhere.

The site uses two Google services. They receive your IP address, information about your browser, and
the address of the page:

- **Google Analytics** uses cookies to count visits. To opt out, install the
  [Google Analytics opt-out add-on](https://tools.google.com/dlpage/gaoptout).
- **Google AdSense** shows ads. Third-party vendors, including Google, use cookies to show ads based
  on your earlier visits to this and other websites. Google's advertising cookies let Google and its
  partners show ads based on these visits. To opt out of personalized ads, visit
  [Google Ads Settings](https://adssettings.google.com/). To opt out of cookies from other vendors,
  visit [aboutads.info](https://www.aboutads.info/choices/).

Google explains
[how it uses information from sites that use its services](https://policies.google.com/technologies/partner-sites).
You can also block or delete cookies in your browser. The site works without them.

## GitHub

The badges in the README are images from GitHub and [Shields.io](https://shields.io/). Both can see
the IP address of whoever loads the images.

Questions? [Open an issue](https://github.com/DoctorLai/SteemWitnessAutoSwitch/issues), but do not
include personal information.
