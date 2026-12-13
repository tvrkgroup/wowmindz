# WowMindz

## Run

```bash
npm install
npm run dev
```

## Admin dashboard

Sign in at `https://www.wowmindz.com/admin` using the approved Google account.
There is no local password, passkey enrollment, Firebase login, or public signup.
Google handles account recovery and any additional verification it requires.

### Google setup

1. In Google Auth Platform, configure app branding and an external audience in
   Testing. Add the owner as a test user. Do not rely on testing status for authorization.
2. Create a Web application OAuth client. Set the authorized JavaScript origin to
   `https://www.wowmindz.com` (no path). The Google Identity Services popup
   uses a JavaScript callback, not a redirect URI or an OAuth client secret.
3. Set these variables in the WowMindz Vercel project for Production and redeploy:

- `ADMIN_GOOGLE_CLIENT_ID`: the web client ID ending in `.apps.googleusercontent.com`.
- `ADMIN_GOOGLE_EMAIL`: exactly one authorized Gmail address. Only the server sees this allowlist.
- `ADMIN_SESSION_SECRET`: an independent random secret of at least 32 characters.
  Generate it with `openssl rand -hex 32`. Never commit it or put it in a public variable.

The server checks the token signature with Google public keys, issuer, audience,
freshness, verified Gmail address and a browser-bound nonce. Only a successful
check creates a two-hour HttpOnly session. Changing any of these three settings
and redeploying invalidates existing sessions. Sign-out clears the browser cookie.
Missing settings disable login without disabling the public site. The legacy
`ADMIN_USERNAME` and `ADMIN_PASSWORD` variables are ignored. Protect old deployments
separately and avoid rolling back to password-based versions.

Use Node.js 20+ and `npm run dev` for development. Use a separate OAuth client
allowing `http://localhost:3000` and a separate secret in `.env.local`.
Production login is restricted to the canonical HTTPS host, not deployment aliases.
The built-in cooldown is per server instance. For distributed limits, rate-limit
POST requests to `/api/admin/login` at the hosting edge.

Run the offline regression suites with `npm run build && NODE_ENV=production node --test tests/*.test.mjs`.

## Contact form

Use a managed Cloudflare Turnstile widget restricted to `www.wowmindz.com`.
Set `TURNSTILE_SITE_KEY` and sensitive `TURNSTILE_SECRET_KEY` for Production and
redeploy. Only the site key goes to the browser. In local `npm run dev`, leave
both unset to use Cloudflare's test pair. Use local storage and no mail credentials
when testing. Production requires real keys, the canonical origin and a successful
Siteverify response for the `inquiry` action before writing or notifying.

Keep the two Vercel Firewall rules for `POST /api/inquiry` when moving projects:
limit each IP to five requests per 60-second window (HTTP 429), and deny hosts
other than `www.wowmindz.com`. The inbox also rejects duplicate messages and
limits a phone number to three accepted messages in a rolling 15 minutes.
Firebase uses conditional writes to recheck the limit on concurrent updates.

## Vercel production setup

In addition to the admin settings above, configure storage in Vercel Project Settings:

- `FIREBASE_DB_URL`
- `FIREBASE_DB_SECRET`
- `KV_REST_API_URL`
- `KV_REST_API_TOKEN`

For logo upload from admin directly to GitHub:

- `GITHUB_REPO` (format: `owner/repo`)
- `GITHUB_BRANCH` (usually `main`)
- `GITHUB_TOKEN` (repo write permission)

Notes:
- Redeploy after changing environment variables in Vercel so runtime picks up new values.
- If Firebase vars are present, admin config is persisted in Firebase Realtime DB.
- If Firebase vars are not present and KV vars are present, KV is used.
- If neither Firebase nor KV is present, local file storage (`data/site-config.json`) is used.
- "Site reset" in the dashboard resets config to built-in default settings.
