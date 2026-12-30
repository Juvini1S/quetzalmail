<div align="center">
  <a href="https://www.quetzalmail.com">
    <img src="docs/banner.png" alt="QuetzalMail — Self-Hosted Email & Workspace — Zero Per-Seat Fees" width="100%" />
  </a>

  <br />
  <br />

  <p>
    <a href="https://github.com/Juvini1S/quetzalmail/releases/latest"><img src="https://img.shields.io/github/v/release/Juvini1S/quetzalmail?style=for-the-badge&color=10b981&labelColor=0b1110" alt="Latest Release" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-059669?style=for-the-badge&labelColor=0b1110" alt="AGPL-3.0 License" /></a>
    <a href="https://github.com/Juvini1S/quetzalmail/pkgs/container/quetzalmail"><img src="https://img.shields.io/badge/Docker-GHCR-0ea5e9?style=for-the-badge&logo=docker&logoColor=white&labelColor=0b1110" alt="Docker Image" /></a>
    <a href="docs/localization.md"><img src="https://img.shields.io/badge/Languages-34-14b8a6?style=for-the-badge&labelColor=0b1110" alt="34 Languages" /></a>
    <a href="https://www.quetzalmail.com"><img src="https://img.shields.io/badge/Website-quetzalmail.com-10b981?style=for-the-badge&labelColor=0b1110" alt="Website" /></a>
  </p>

  <p>
    <strong>A modern, self-hosted alternative to Google Workspace &amp; Microsoft 365.</strong><br />
    Custom-domain Email, Calendar, Bookings, Drive, Contacts, Voice &amp; Video Calls, Automatic Outbound Failover, OIDC/SSO, and AI Agents — running in a single 2 GB RAM Docker container, Cloudflare Workers, or Vercel.
  </p>

  <p>
    <a href="#the-6-app-modular-suite">6-App Suite</a> &middot;
    <a href="#screenshots">Screenshots</a> &middot;
    <a href="#automatic-outbound-failover">Auto-Failover</a> &middot;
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

## The 6-App Modular Suite

Toggle any app on or off in **Admin → Plugins** without breaking the rest. Icons automatically adapt to light and dark mode:

<div align="center">
<table>
  <tr>
    <td align="center" width="140">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="public/app-icons/app-email-dark.png" />
        <img src="public/app-icons/app-email.png" alt="Email" width="56" />
      </picture><br />
      <strong>Email</strong><br />
      <sub>Custom domains, JMAP &amp; AI</sub>
    </td>
    <td align="center" width="140">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="public/app-icons/app-calendar-dark.png" />
        <img src="public/app-icons/app-calendar.png" alt="Calendar" width="56" />
      </picture><br />
      <strong>Calendar</strong><br />
      <sub>Two-way CalDAV sync</sub>
    </td>
    <td align="center" width="140">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="public/app-icons/app-booking-dark.png" />
        <img src="public/app-icons/app-booking.png" alt="Bookings" width="56" />
      </picture><br />
      <strong>Bookings</strong><br />
      <sub>Public scheduling links</sub>
    </td>
    <td align="center" width="140">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="public/app-icons/app-drive-dark.png" />
        <img src="public/app-icons/app-drive.png" alt="Drive" width="56" />
      </picture><br />
      <strong>Drive</strong><br />
      <sub>100 MB download cards</sub>
    </td>
    <td align="center" width="140">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="public/app-icons/app-contacts-dark.png" />
        <img src="public/app-icons/app-contacts.png" alt="Contacts" width="56" />
      </picture><br />
      <strong>Contacts</strong><br />
      <sub>Two-way CardDAV sync</sub>
    </td>
    <td align="center" width="140">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="public/app-icons/app-calls-dark.png" />
        <img src="public/app-icons/app-calls.png" alt="Calls" width="56" />
      </picture><br />
      <strong>Calls</strong><br />
      <sub>RealtimeKit &amp; Jitsi HD</sub>
    </td>
  </tr>
</table>
</div>

---

## Screenshots

<table>
  <tr>
    <td align="center"><img src="screenshots/1.png" alt="QuetzalMail Inbox" width="320" /><br /><strong>Inbox &amp; Smart Filters</strong></td>
    <td align="center"><img src="screenshots/2.png" alt="QuetzalMail Domains & Failover" width="320" /><br /><strong>Domains &amp; Auto-Failover</strong></td>
    <td align="center"><img src="screenshots/3.png" alt="QuetzalMail Mailboxes & Bulk Accounts" width="320" /><br /><strong>Mailboxes &amp; Bulk Accounts</strong></td>
  </tr>
  <tr>
    <td align="center"><img src="screenshots/4.png" alt="QuetzalMail Calendar" width="320" /><br /><strong>Calendar &amp; CalDAV Sync</strong></td>
    <td align="center"><img src="screenshots/5.png" alt="QuetzalMail Bookings" width="320" /><br /><strong>Public Bookings</strong></td>
    <td align="center"><img src="screenshots/6.png" alt="QuetzalMail Drive" width="320" /><br /><strong>Drive &amp; File Sharing</strong></td>
  </tr>
</table>

---

## Automatic Outbound Failover

Never lose an outgoing email when a free-tier provider hits its daily/monthly quota (`429`) or experiences an outage (`5xx`). Chain up to **2 sending servers** in Community (up to **5** in Pro/Team) with 1-click presets for **SMTP2GO**, **Bird (SparkPost)**, **Brevo**, **Mailgun**, **Postmark**, **Resend**, **Amazon SES**, and **Cloudflare Email** — plus an automatic **SPF Record Builder** and **Send Test Email** per backup server:

```mermaid
flowchart LR
    A["QuetzalMail Outbound"] --> B["#1 Primary (e.g. Resend)"]
    B -- "Delivered ✓" --> Z["Recipient Inbox"]
    B -- "429 Quota / 5xx / Timeout" --> C["10m Cooldown → #2 Backup (e.g. SMTP2GO)"]
    C -- "Delivered ✓" --> Z
    C -- "Failover" --> D["#3–#5 Backups (Bird / Brevo / SES)"]
    D -- "Delivered ✓" --> Z
```

---

## Highlights & Features

| Area | What you get |
| --- | --- |
| **Email & Productivity** | Personal & shared mailboxes, unified inbox, multi-account tabs (`/u/0`, `/u/1`), conversation labels, Gmail-style search filters, slash (`/`) quick templates in Compose, `Ctrl+Enter` send, undo send, scheduled send, follow-up reminders, and attachments up to **100 MB** as expiring Drive download cards. |
| **Auto-Failover & Send As** | Multi-provider outbound failover chains with 1-click SMTP presets, live SPF lookup builder, per-server test emails, and [Send As verified external addresses](docs/send-as.md) (code, DNS, or encrypted SMTP). |
| **Security & Enterprise SSO** | Optional **OpenID Connect (OIDC / SSO)** (Authentik, Keycloak, Google, Okta), **Passkeys** (Face ID / Touch ID on desktop & iOS Safari), 2FA, active link security guard, DMARC/MTA-STS monitoring, active web sessions, and `AES-256-GCM` encryption at rest. |
| **Calendar, Bookings & Calls** | Repeating events with time zones, RSVP invites, two-way [CalDAV / CardDAV sync](docs/caldav-carddav.md) (including 1-tap Apple `.mobileconfig` profiles), public booking pages, and HD voice/video rooms via [Cloudflare RealtimeKit](docs/calls-cloudflare.md) or Jitsi. |
| **Per-Account Appearance** | Independent per-account theme, accent color, list density, reader text size, sender avatars toggle, and date/time format (`12h`/`24h`, `DMY`/`MDY`/`YMD`). |
| **AI Agents & MCP** | Search mail, draft replies, and manage events with built-in AI tools or connect external agents over **Model Context Protocol (MCP)**. |
| **Admin, Bulk CSV & Migration** | **Bulk CSV account provisioning** (up to 50/batch + downloadable template), API keys, webhooks, audit logs, per-app backups, and [Google Takeout / IMAP / `.eml` / `.mbox` import](docs/import.md). |
| **Databases & Hosting** | SQLite (Docker), Cloudflare D1, PostgreSQL, MySQL, or Turso/libSQL ([databases](docs/databases.md)). Deploy on **Docker**, **Cloudflare Workers**, or **Vercel**. |

QuetzalMail speaks **34 languages** out of the box (including full RTL support for العربية, اردو, and فارسی).

---

## Editions & Flat Pricing

The **Community** edition is 100% free and open-source under **GNU AGPL-3.0**. Optional commercial licenses fund ongoing development — **same Docker image**, unlock anytime with a license key in Admin:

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

Explore plans, interactive savings calculator, and setup support at **[www.quetzalmail.com](https://www.quetzalmail.com)**.

---

## Cost (Free-Tier Friendly)

Receive and send custom-domain email for **$0/month** by chaining free tiers with Automatic Outbound Failover:

| Direction | Provider | Free Tier |
| --- | --- | --- |
| Receive | Cloudflare Email Routing or Built-in SMTP `:25` | Free |
| Send (#1 Primary) | [Resend](https://resend.com/pricing) | 3,000 emails / month |
| Send (#2 Backup) | [SMTP2GO](https://www.smtp2go.com/pricing/) | 1,000 emails / month |
| Send (#3 Backup) | [Brevo](https://www.brevo.com/pricing/) | 300 emails / day |
| Send (#4–#5) | [Amazon SES](https://aws.amazon.com/ses/pricing/) / Bird / Cloudflare Email Sending | Free tier / PAYG |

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

<details>
<summary><strong>Deploy to Cloudflare Workers</strong></summary>

You need a Cloudflare account with your domain and a [Cloudflare API token](https://dash.cloudflare.com/profile/api-tokens) (`CF_TOKEN`) with:
- **All accounts:** `Email Sending:Edit`, `DNS Settings:Edit`, `Email Routing Addresses:Edit`
- **All zones:** `DNS Settings:Edit`, `Email Routing Rules:Edit`, `Zone Settings:Edit`, `DNS:Edit`

1. Click **Deploy to Cloudflare** at the top of this page (keep the Worker name `quetzalmail`).
2. Add your `CF_TOKEN` secret when prompted.
3. Open `/setup`, create your admin account, connect your domain, and send a test message.

Full guide: **[docs/deploy-cloudflare.md](docs/deploy-cloudflare.md)** &middot; **[Troubleshooting](docs/troubleshooting.md)**.
</details>

<details>
<summary><strong>Deploy to Vercel</strong></summary>

| Need | Options |
| --- | --- |
| Database | Hosted SQL/libSQL (e.g. Turso, Neon, Supabase, PlanetScale) |
| Storage | Vercel Blob (**must be private**), AWS S3, or Backblaze B2 |
| Queues | Vercel Queues (beta) |
| Receiving mail | [Email relay Worker](deploy/cloudflare-email-relay/README.md), Resend, or Amazon SES |

Full guide: **[docs/deploy-vercel.md](docs/deploy-vercel.md)**.
</details>

<details>
<summary><strong>Deploy with an AI Coding Agent</strong></summary>

Paste this into Claude Code, Codex, Cursor, or Antigravity:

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
</details>

<details>
<summary><strong>Local Development</strong></summary>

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
</details>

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
