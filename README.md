<div align="center">
  <img src="public/icon-192.png" alt="QuetzalMail" width="92" />
  <h1>QuetzalMail</h1>
  <p><strong>Self-hosted email &amp; workspace in Docker, Cloudflare, or Vercel — zero per-seat fees.</strong></p>
  <p>
    Custom-domain <strong>Email</strong>, <strong>Calendar</strong>, <strong>Bookings</strong>, <strong>Drive</strong>, <strong>Contacts</strong>, <strong>Voice/Video Calls</strong>, <strong>Automatic Outbound Failover</strong>, <strong>OIDC / SSO</strong>, and <strong>AI Agents</strong> in one unified workspace.
  </p>

  <p>
    <a href="https://github.com/Juvini1S/quetzalmail/releases/latest"><img src="https://img.shields.io/github/v/release/Juvini1S/quetzalmail?style=flat-square&color=10b981" alt="Latest Release" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-059669?style=flat-square" alt="AGPL-3.0 License" /></a>
    <a href="https://github.com/Juvini1S/quetzalmail/pkgs/container/quetzalmail"><img src="https://img.shields.io/badge/docker-ghcr.io-0ea5e9?style=flat-square&logo=docker&logoColor=white" alt="Docker Image" /></a>
    <a href="docs/localization.md"><img src="https://img.shields.io/badge/languages-34-14b8a6?style=flat-square" alt="34 Languages" /></a>
    <a href="https://www.quetzalmail.com"><img src="https://img.shields.io/badge/website-quetzalmail.com-111827?style=flat-square" alt="Website" /></a>
  </p>

  <p>
    <a href="#screenshots">Screenshots</a> &middot;
    <a href="#features">Features</a> &middot;
    <a href="#self-host-with-docker">Docker Quick Start</a> &middot;
    <a href="#editions--flat-pricing">Editions</a> &middot;
    <a href="#documentation">Docs</a>
  </p>

  <p>
    <a href="https://deploy.workers.cloudflare.com/?url=https://github.com/Juvini1S/quetzalmail"><img src="https://deploy.workers.cloudflare.com/button" alt="Deploy to Cloudflare" /></a>
    &nbsp;
    <a href="https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FJuvini1S%2Fquetzalmail&env=CRON_SECRET&envDescription=See%20docs%2Fdeploy-vercel.md&envLink=https%3A%2F%2Fgithub.com%2FJuvini1S%2Fquetzalmail%2Fblob%2Fmain%2Fdocs%2Fdeploy-vercel.md"><img src="https://vercel.com/button" alt="Deploy with Vercel" /></a>
  </p>
</div>

---

## Screenshots

<table>
  <tr>
    <td align="center"><img src="screenshots/1.png" alt="QuetzalMail Inbox" width="320" /><br /><strong>Inbox &amp; Smart Filters</strong></td>
    <td align="center"><img src="screenshots/2.png" alt="QuetzalMail Domains & Failover" width="320" /><br /><strong>Domains &amp; Automatic Failover</strong></td>
    <td align="center"><img src="screenshots/3.png" alt="QuetzalMail 6-App Launcher" width="320" /><br /><strong>Modular 6-App Launcher</strong></td>
  </tr>
  <tr>
    <td align="center"><img src="screenshots/4.png" alt="QuetzalMail Calendar" width="320" /><br /><strong>Calendar &amp; CalDAV Sync</strong></td>
    <td align="center"><img src="screenshots/5.png" alt="QuetzalMail Bookings" width="320" /><br /><strong>Public Bookings</strong></td>
    <td align="center"><img src="screenshots/6.png" alt="QuetzalMail Drive" width="320" /><br /><strong>Drive &amp; 100 MB Attachments</strong></td>
  </tr>
</table>

---

## Why QuetzalMail?

- **Own every byte, pay flat:** Run on a single 2 GB RAM Linux VPS with Docker (or Cloudflare Workers / Vercel) with zero telemetry and zero per-user SaaS fees.
- **Never miss an outgoing email:** Built-in **Automatic Outbound Failover** chains up to 2 providers in Community (up to 5 in Pro/Team) across **Resend**, **SMTP2GO**, **Bird (SparkPost)**, **Brevo**, **Mailgun**, **Postmark**, **Amazon SES**, **Cloudflare Email**, and custom SMTP relays — complete with 1-click presets, a live **SPF Builder**, and per-server test emails.
- **True multi-account tabs (`/u/0`, `/u/1`):** Open separate accounts and mailboxes side by side in independent browser tabs with per-account theme, accent color, density, reader font size, and date/time format.
- **Enterprise-ready auth:** WebAuthn **Passkeys** (Face ID / Touch ID on desktop & iOS Safari), **OpenID Connect (OIDC / SSO)**, active web sessions management, and encrypted secrets at rest (`AES-256-GCM`).

---

## Features

| Area | What you get |
| --- | --- |
| **Email & Productivity** | Personal & shared mailboxes, unified inbox, conversation labels, Gmail-style search filters, plus-addressing, slash (`/`) quick templates in Compose, `Ctrl+Enter` send, undo send, scheduled send, follow-up reminders, and attachments up to **100 MB** as expiring Drive download cards. |
| **Automatic Outbound Failover** | Multi-provider sending chains per domain with automatic fallback on quota (`429`), outage (`5xx`), or timeout errors, 10-minute cooldown, 1-click SMTP presets (**SMTP2GO, Bird, Brevo, Mailgun, Postmark**), recommended SPF generator, and end-to-end test emails. |
| **Send As & Routing Rules** | Send from [verified external addresses](docs/send-as.md) (code, DNS, or encrypted SMTP), plus inbound routing rules to store, forward, reject, or sort newsletters & promotions. |
| **Calendar & Contacts** | Repeating events with time zones, RSVP email invitations, and two-way [CalDAV / CardDAV sync](docs/caldav-carddav.md) (including 1-tap Apple `.mobileconfig` profiles for iPhone & Mac). |
| **Bookings** | Public availability links with automatic video room creation and Team co-hosts. |
| **Drive** | Store, preview, and share files backed by local disk, Cloudflare R2, AWS S3, or Backblaze B2. |
| **Voice & Video Calls** | Account-free guest rooms powered by [Cloudflare RealtimeKit](docs/calls-cloudflare.md) or Jitsi, integrated directly with Calendar & Bookings. |
| **Security & SSO** | Optional **OpenID Connect (OIDC / SSO)** (Authentik, Keycloak, Google, Okta), **Passkeys**, 2FA, active link inspection, DMARC/MTA-STS monitoring, bounce suppression, and active web sessions. |
| **Modular 6-App Suite** | Unified [App Launcher](docs/apps-and-plugins.md) with Obsidian Dark & Frosted Silver icons. Toggle any app on/off in **Admin → Plugins**. |
| **AI Agents & MCP** | Search mail, draft replies, and manage events with built-in AI tools or connect external agents via **Model Context Protocol (MCP)**. |
| **Admin & Migration** | **Bulk CSV account creation** (up to 50/batch), API keys, webhooks, audit logs, per-app backups, and one-step [Google Takeout / IMAP / `.eml` / `.mbox` import](docs/import.md). |
| **Databases & Hosting** | SQLite (Docker), Cloudflare D1, PostgreSQL, MySQL, or Turso/libSQL ([databases](docs/databases.md)). Deploy on **Docker**, **Cloudflare Workers**, or **Vercel**. |

QuetzalMail speaks **34 languages** out of the box (including RTL support for العربية, اردو, and فارسی).

---

## Editions & Flat Pricing

The **Community** edition is 100% free and open-source under **GNU AGPL-3.0**. Optional commercial licenses fund ongoing development — same Docker image, unlock anytime with a license key in Admin:

| Feature | Community (Free) | Pro | Team |
| --- | :---: | :---: | :---: |
| All 6 modular apps (Email, Calendar, Bookings, Drive, Contacts, Calls) | ✅ | ✅ | ✅ |
| Unlimited custom domains & 34 languages | ✅ | ✅ | ✅ |
| Passkeys, OIDC / SSO, Send As & CalDAV/CardDAV/JMAP | ✅ | ✅ | ✅ |
| Automatic Outbound Failover | Up to **2 servers** | Up to **5 servers** | Up to **5 servers** |
| Mail accounts | 1 account | **2 – 8 accounts** | **Unlimited** |
| Custom branding & email forwarding rules | — | ✅ | ✅ |
| Shared mailboxes, booking co-hosts & Bulk CSV provisioning | — | ✅ *(up to seat limit)* | ✅ *(unlimited)* |
| Optional one-time **Lifetime** license | — | — | ✅ |

Explore plans, live calculator, and setup support at **[www.quetzalmail.com](https://www.quetzalmail.com)**.

---

## Cost (Free-Tier Friendly)

You can receive and send custom-domain email for **$0/month** by chaining free tiers with Automatic Outbound Failover:

| Direction | Provider | Free Tier |
| --- | --- | --- |
| Receive | Cloudflare Email Routing or Built-in SMTP `:25` | Free |
| Send | [Resend](https://resend.com/pricing) | 3,000 emails / month |
| Send (Backup) | [SMTP2GO](https://www.smtp2go.com/pricing/) | 1,000 emails / month |
| Send (Backup) | [Brevo](https://www.brevo.com/pricing/) | 300 emails / day |
| Send (Backup) | [Amazon SES](https://aws.amazon.com/ses/pricing/) / Bird / Cloudflare Email Sending | Free tier / PAYG |

---

## Self-Host with Docker

Runs as a single lightweight multi-arch (`amd64` / `arm64`) container on any **2 GB RAM** Linux VPS:

```bash
git clone https://github.com/Juvini1S/quetzalmail && cd quetzalmail
cp .env.docker.example .env.docker
# Edit .env.docker (recommended: set PLUGIN_ENCRYPTION_KEY for AES-256-GCM at rest)
docker compose --env-file .env.docker -f docker-compose.image.yml up -d
```

To update to the latest release:

```bash
docker compose --env-file .env.docker -f docker-compose.image.yml pull
docker compose --env-file .env.docker -f docker-compose.image.yml up -d
```

Prefer building locally from source? Use `docker compose up -d --build`.  
Full guide: **[docs/deploy-docker.md](docs/deploy-docker.md)**.

---

## Deploy to Cloudflare

You need a Cloudflare account with your domain and a [Cloudflare API token](https://dash.cloudflare.com/profile/api-tokens) (`CF_TOKEN`) with:
- **All accounts:** `Email Sending:Edit`, `DNS Settings:Edit`, `Email Routing Addresses:Edit`
- **All zones:** `DNS Settings:Edit`, `Email Routing Rules:Edit`, `Zone Settings:Edit`, `DNS:Edit`

1. Click **Deploy to Cloudflare** at the top of this page (keep the Worker name `quetzalmail`).
2. Add your `CF_TOKEN` secret when prompted.
3. Open `/setup`, create your admin account, connect your domain, and send a test message.

Full guide: **[docs/deploy-cloudflare.md](docs/deploy-cloudflare.md)** &middot; **[Troubleshooting](docs/troubleshooting.md)**.

---

## Deploy to Vercel

| Need | Options |
| --- | --- |
| Database | Hosted SQL/libSQL (e.g. Turso, Neon, Supabase, PlanetScale) |
| Storage | Vercel Blob (**must be private**), AWS S3, or Backblaze B2 |
| Queues | Vercel Queues (beta) |
| Receiving mail | [Email relay Worker](deploy/cloudflare-email-relay/README.md), Resend, or Amazon SES |

Full guide: **[docs/deploy-vercel.md](docs/deploy-vercel.md)**.

---

## Deploy with an AI Agent

Paste this into an AI coding agent with terminal access:

```text
Install QuetzalMail for me from https://github.com/Juvini1S/quetzalmail on my Cloudflare account.

1. Read README.md, docs/deploy-cloudflare.md and wrangler.jsonc first.
2. Ask me for my Cloudflare account ID and two API tokens, using a secret input:
   a deploy token (for Wrangler) and a runtime token (the Worker secret CF_TOKEN).
   Never print them, commit them, or pass them as command arguments.
3. Keep the Worker name exactly "quetzalmail". Create or reuse the D1 database
   "quetzalmail", the R2 bucket "quetzalmail-raw", and the queues "quetzalmail-inbound",
   "quetzalmail-inbound-dlq", "quetzalmail-outbound" and "quetzalmail-agent".
4. Install dependencies, run `npm run deploy`, and set CF_TOKEN as a Worker secret.
   Do not run remote database migrations yourself. The /setup page does that.
5. Give me the app URL and anything I still need to do. I will open /setup, create
   the admin account and connect my domain.
```

---

## Local Development

```bash
cp .dev.vars.example .dev.vars
npm install
npm run db:migrate:local
npm run dev
```

| Command | Description |
| --- | --- |
| `npm run dev` | Start local dev server on `http://localhost:3000` |
| `npm run lint` | Run Oxlint across the monorepo |
| `node --test tests/*.test.mjs` | Run the full unit & integration test suite |
| `npm run build` | Build production bundle |
| `npm run deploy` | Build and deploy to Cloudflare Workers |

---

## Documentation

### Using QuetzalMail
- [Getting started](docs/usage/getting-started.md) · [Writing and sending email](docs/usage/email.md) · [Organizing your mail](docs/usage/organize.md)
- [Send as external addresses](docs/send-as.md) · [Contacts](docs/usage/contacts.md) · [Calendar](docs/usage/calendar.md) · [CalDAV / CardDAV sync](docs/caldav-carddav.md)
- [Booking pages](docs/usage/booking.md) · [Drive](docs/usage/drive.md) · [Account security & OIDC](docs/usage/account-security.md) · [Mail apps](docs/usage/mail-apps.md)
- [Managing people & mailboxes](docs/usage/admin-users.md) · [Backup and restore](docs/usage/admin-backups.md)

### Setup & Reference
- [Deployment overview](docs/deployment.md) · [Docker](docs/deploy-docker.md) · [Cloudflare](docs/deploy-cloudflare.md) · [Vercel](docs/deploy-vercel.md) · [Databases](docs/databases.md)
- [Sending & receiving providers](docs/providers.md) · [Cloudflare mail](docs/provider-cloudflare.md) · [Resend](docs/provider-resend.md) · [Amazon SES](docs/provider-ses.md)
- [Google Takeout import](docs/import.md) · [AI assistant & MCP](docs/email-assistant-and-mcp.md) · [Cloudflare calls](docs/calls-cloudflare.md)
- [Spam protection](docs/spam-protection.md) · [Promotions](docs/promotions.md) · [Deliverability](docs/deliverability.md) · [DMARC reports](docs/dmarc-reports.md) · [MTA-STS](docs/mta-sts.md)
- [Security notes](docs/security.md) · [API](docs/api.md) · [Apps & plugins](docs/apps-and-plugins.md) · [Localization (34 languages)](docs/localization.md) · [Troubleshooting](docs/troubleshooting.md)

---

## License & Attribution

QuetzalMail is licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)**. See [LICENSE](LICENSE) for the full text.

QuetzalMail is a modified fork of [Mailflare](https://github.com/coworkinc/mailflare). Original copyright notices and a summary of modifications are documented in [NOTICE](NOTICE).
