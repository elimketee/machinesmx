# Machine Issue Tracker — Deploy Guide

## Prerequisites
- Free accounts at: [github.com](https://github.com) and [vercel.com](https://vercel.com)
- Node.js installed locally (only needed to test locally — optional)

---

## Step 1 — Push to GitHub

1. Go to github.com → New repository → name it `machine-tracker` → Create
2. On your computer, open Terminal / Command Prompt in the project folder and run:

```bash
git init
git add .
git commit -m "initial"
git remote add origin https://github.com/YOUR_USERNAME/machine-tracker.git
git push -u origin main
```

---

## Step 2 — Deploy on Vercel

1. Go to [vercel.com](https://vercel.com) → Log in with GitHub
2. Click **Add New → Project**
3. Import your `machine-tracker` repo
4. Click **Deploy** — Vercel auto-detects Next.js. No config needed.

Your app will be live at: `https://machine-tracker-xxxx.vercel.app`

---

## Step 3 — Add the database (Vercel KV)

1. In your Vercel project dashboard, go to **Storage** tab
2. Click **Create Database → KV (Redis)**
3. Name it anything (e.g. `machine-tracker-db`) → Create
4. Click **Connect to Project** → select your project → Connect
5. Vercel automatically adds the required environment variables

6. Go to **Deployments** → click the three dots on your latest deploy → **Redeploy**

That's it — your app is now live and shared across all devices. ✓

---

## Share the link

Send the Vercel URL to your Nogales, Tucson, and Philippines teams.
Anyone with the link can log and view issues in real time — no login needed.

---

## Optional: Custom domain

In Vercel → Settings → Domains → add your own domain (e.g. `issues.respirasource.com`)

---

## Local development (optional)

```bash
npm install
# Add a .env.local file with your KV credentials from Vercel dashboard
npm run dev
# Open http://localhost:3000
```

---

## Slack alerts setup

1. Go to your Slack workspace → Apps → search "Incoming Webhooks" → Add
2. Choose a channel → Copy the webhook URL
3. In the app → Settings tab → paste the webhook URL → Save

Critical issues will post to that Slack channel automatically.
