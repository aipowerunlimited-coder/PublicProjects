# Security

Please report a security problem privately: open the **Security** tab of this repository and choose
**Report a vulnerability**. Please do not post it as a public issue.

Only the latest version is supported. Installed copies update themselves.

## How releases are protected

- The app has no third-party code, sends nothing over the network, and runs under a strict content security policy.
- Before anything is published, `deskleaf/tests/security.mjs` attacks the build with hundreds of hostile documents
  in a real browser. If one check fails, nothing is published and users keep the last good version.
- Installed copies check every downloaded file against its SHA-256 and refuse a damaged update.
- The publishing tools are fixed to exact versions, and newer ones are only proposed after a week.

No software can be proven free of every flaw, which is why reports are welcome.
