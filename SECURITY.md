# Security

## Reporting a vulnerability

Please do not open a public issue. Use
[private vulnerability reporting](https://github.com/DoctorLai/SteemWitnessAutoSwitch/security/advisories/new)
instead, and describe the problem and how to reproduce it.

Only the latest version on the `main` branch gets security fixes.

## Protecting your active key

Changing the signing key of a witness needs the private **active key** of the account. This key can
also transfer your funds, so treat `config.json` like a wallet:

- Run the tool on a server that only you can access, not on shared hosting.
- Make the file readable only for the user that runs the tool: `chmod 600 config.json`.
- Never commit the file or send it to anyone. Git and Docker builds ignore it.
- Never use the owner key.
- Keep large amounts of liquid STEEM and SBD in another account or in savings.
- If the key may have leaked, change it with your Steem wallet right away.

The key is used only on your computer, to sign transactions. The tool does not log it or send it
anywhere. The only transaction it creates is `witness_update` for your own account.

The credentials in `email` and `aws` are in the same file. Use an app password for email, and an AWS
user that is only allowed to publish SMS messages (`sns:Publish`).
