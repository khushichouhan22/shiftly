# Web Push & PWA Setup Guide

shiftly supports offline fallback, home-screen installation, and Web Push notifications (new team assignments and daily streak/assignment reminders).

Without push environment variables configured, the app continues to work normally and hides the push notification opt-in in Profile.

---

## 1. Environment Variables

Add these four variables in **Vercel -> Project Settings -> Environment Variables** (and in your local `.env` if testing push locally). **Never commit any key or secret to git.**

| Variable | Purpose | Example |
|---|---|---|
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Public VAPID key exposed to the browser when subscribing | `BEl62iUYg...` |
| `VAPID_PRIVATE_KEY` | Private VAPID key used by the server to sign push requests | `3K3x...` |
| `VAPID_SUBJECT` | Contact URI for push services (`mailto:` or `https://`) | `mailto:team@yourdomain.com` |
| `CRON_SECRET` | Bearer secret protecting `/api/cron/push-reminders` | 64-char random hex string |

---

## 2. Generate Keys

### VAPID Key Pair
Run this once (using `web-push` already installed in the repo, or via `pnpm dlx`):

```bash
pnpm exec web-push generate-vapid-keys
```

Copy the printed **Public Key** to `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and **Private Key** to `VAPID_PRIVATE_KEY`. Set `VAPID_SUBJECT` to a valid `mailto:` email address or `https://` site URL.

### Cron Secret
Generate a strong random token:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Set the output as `CRON_SECRET`.

---

## 3. Daily Reminder Schedule (`vercel.json`)

`vercel.json` schedules one daily cron job (compatible with the Vercel Hobby/free plan limit of one run per day):

```json
{
  "crons": [
    {
      "path": "/api/cron/push-reminders",
      "schedule": "0 13 * * *"
    }
  ]
}
```

- `0 13 * * *` runs daily at **13:00 UTC** (**18:30 IST / Asia/Kolkata**).
- Vercel automatically sends `Authorization: Bearer <CRON_SECRET>` when `CRON_SECRET` is defined in Vercel Environment Variables.
- `/api/cron/push-reminders` refuses all requests with HTTP `503` if `CRON_SECRET` is unset, and `401` if the Bearer token does not match.

---

## 4. What Triggers Push Notifications

1. **New assignment (immediate):** When a manager assigns a scenario to a team (`createAssignmentAction`), subscribed members of that team receive a push notification opening `/assignments`. Push delivery failures never break assignment creation.
2. **Daily reminder (cron):** Once a day, subscribed users receive a reminder if:
   - Their streak is at risk (`currentStreak > 0` and last active yesterday in `Asia/Kolkata`) -> opens `/`.
   - They have an uncompleted assignment due today or overdue -> opens `/assignments`.
3. **Dead subscriptions:** Any endpoint returning HTTP `404` or `410` from the push service is automatically deleted from `PushSubscription`.

---

## 5. Testing Locally

1. Put the four variables in `.env` (already gitignored).
2. The service worker registers in production builds, or in dev when `NEXT_PUBLIC_SW_DEV=1` is set:
   ```bash
   pnpm build
   DATA_SOURCE=mock AI_MODE=mock NEXT_PUBLIC_SW_DEV=1 pnpm start
   ```
   *(Push APIs work on `http://localhost` in Chromium/Firefox; for testing on a phone, deploy to Vercel Preview/Production over HTTPS.)*
3. Log in as an employee, go to **Profile -> Settings -> Reminders**, and turn the switch on. Accept the browser prompt.
4. Trigger the daily reminder endpoint manually:
   ```bash
   curl -H "Authorization: Bearer YOUR_CRON_SECRET" http://localhost:3000/api/cron/push-reminders
   ```

### iOS Safari Note
On iOS 16.4+, Web Push only works after the user installs shiftly to their Home Screen (**Share -> Add to Home Screen**) and opens the installed app. The Profile settings screen displays these instructions automatically on iOS.
