<div align="center">

# Envault CLI

### Secure environment variable manager for developers and teams

**Encrypt secrets locally · Manage dev/staging/prod profiles · Export to `.env` when you need it**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Cloud_Run-4285F4?style=for-the-badge&logo=googlecloud&logoColor=white)](https://envault-cli-668971334330.europe-west2.run.app)
[![GitHub](https://img.shields.io/badge/GitHub-mkkbun%2Fenvault--cli-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/mkkbun/envault-cli)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge)](LICENSE)

[**Try the live dashboard →**](https://envault-cli-668971334330.europe-west2.run.app)

</div>

---

## Showcase

Explore the **interactive Envault dashboard** — a live terminal-style workspace where you can simulate CLI commands, inspect encrypted vaults, browse the TypeScript source, and manage secrets across profiles.

<div align="center">

[![Envault CLI Dashboard](assets/showcase.png)](https://envault-cli-668971334330.europe-west2.run.app)

**[Open live demo](https://envault-cli-668971334330.europe-west2.run.app)** · AES-256-GCM vault · PBKDF2 key derivation · OS keychain integration · Full audit trail

</div>

### What you get

| | |
|---|---|
| **CLI tool** | Production-ready `envault` commands for init, add, get, list, import, export, audit, and sync |
| **Live dashboard** | Browser-based showcase to explore commands, vault state, and source code interactively |
| **Encrypted at rest** | Secrets stored as AES-256-GCM ciphertext — safe to commit vault files, never commit master keys |
| **Multi-profile** | Separate vaults for `dev`, `staging`, and `prod` environments |
| **CI/CD ready** | Unlock vaults in pipelines via `ENVAULT_MASTER_KEY` environment variables |

---

## Why Envault?

Plaintext `.env` files are easy to leak — one accidental commit and your API keys are public. Envault keeps secrets **encrypted on disk** and only decrypts them when you explicitly request a value or export.

```
┌─────────────────┐     AES-256-GCM      ┌──────────────────────────┐
│  envault add    │ ──────────────────►  │  .envault/vault.dev.json │
│  envault import │                      │  (safe to commit*)       │
└─────────────────┘                      └──────────────────────────┘
         │                                           │
         │ master key                                │ decrypt
         ▼                                           ▼
┌─────────────────┐                      ┌──────────────────────────┐
│  OS keychain    │                      │  envault export → .env   │
│  or ~/.config/  │                      │  (gitignored)            │
└─────────────────┘                      └──────────────────────────┘
```

\*Encrypted blobs can be shared with your team. **Never** commit master keys or plaintext `.env` files.

---

## Features

- **AES-256-GCM** authenticated encryption with **PBKDF2** key derivation (100,000 iterations, SHA-256)
- **Profiles** — isolated vaults per environment (`dev`, `staging`, `prod`, …)
- **OS keychain integration** — master keys via [keytar](https://github.com/atom/node-keytar) (Windows Credential Locker, macOS Keychain, Linux Secret Service) with a secure filesystem fallback
- **Import / export** — migrate from existing `.env` files; export when your framework needs plaintext
- **Audit log** — local trail of every vault operation in `.envault/audit.log`
- **CI/CD support** — unlock vaults with `ENVAULT_MASTER_KEY` in GitHub Actions, GitLab CI, and more
- **Team sync hooks** — `envault sync` for push/pull workflows (remote API integration ready)
- **Interactive dashboard** — [live web showcase](https://envault-cli-668971334330.europe-west2.run.app) for demos and onboarding

---

## Quick start

### Install

```bash
git clone https://github.com/mkkbun/envault-cli.git
cd envault-cli
npm install
npm run build
npm link
```

### Use

```bash
# Initialize a vault (default profile: dev)
envault init

# Add secrets
envault add DATABASE_URL=postgres://localhost:5432/mydb API_KEY=sk_live_xxx

# List keys (values masked by default)
envault list

# Read a single value (--raw for shell scripts)
envault get API_KEY --raw

# Export to .env for local app runtime
envault export
```

---

## Commands

| Command | Description |
|---------|-------------|
| `envault init` | Create a new encrypted vault and master key |
| `envault add <KEY=value...>` | Add or update one or more secrets |
| `envault get <key>` | Print a decrypted value |
| `envault list` | Show all keys in the active profile |
| `envault delete <key>` | Remove a secret |
| `envault import` | Load variables from a `.env` file into the vault |
| `envault export` | Write decrypted variables to a `.env` file |
| `envault audit` | View the local security audit log |
| `envault sync` | Compare or sync with a remote team registry |

### Profiles

```bash
envault init --profile prod
envault add -p prod STRIPE_KEY=sk_live_...
envault export -p prod -o .env.production
```

### CI/CD

```bash
export ENVAULT_MASTER_KEY="<your-64-char-hex-master-key>"
envault export -o .env
npm test
```

Profile-specific override: `ENVAULT_MASTER_KEY_PROD`

---

## Project layout

```
your-project/
├── .envault/
│   ├── config.json          # project ID, active profile, profile list
│   ├── vault.dev.json       # encrypted secrets (ciphertext + IV + tag)
│   └── audit.log            # local operation log (gitignored)
├── .env                     # plaintext export (gitignored — never commit)
└── .gitignore
```

| Path | Commit? |
|------|---------|
| `.envault/vault.*.json` | Yes — data is encrypted |
| `.envault/config.json` | Yes — no secret values |
| `.env` / master keys | **Never** |

---

## Security model

1. **Master key** — 256-bit random key generated at `init` (or supplied with `--key`).
2. **Derived key** — PBKDF2 stretches the master key with a per-vault salt.
3. **Encryption** — Secrets JSON encrypted with AES-256-GCM; tampering is detected via auth tag.
4. **Storage** — Master key prefers OS credential store; falls back to `~/.config/envault/keys.json` (`0600` permissions).

Anyone with the master key **and** the vault file can decrypt. Treat master keys like production passwords.

---

## Development

```bash
npm install
npm run dev -- init          # run via tsx without building
npm run build                # compile CLI to dist/
npm run lint                 # typecheck CLI sources
npm link                     # install `envault` globally for testing
```

---

## Links

- **Live demo:** [envault-cli-668971334330.europe-west2.run.app](https://envault-cli-668971334330.europe-west2.run.app)
- **Repository:** [github.com/mkkbun/envault-cli](https://github.com/mkkbun/envault-cli)

---

## License

[MIT](LICENSE) © [mkkbun](https://github.com/mkkbun)
