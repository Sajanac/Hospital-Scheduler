# Deploy Hospitalist Scheduler to Railway — Step by Step

This guide walks you through deploying your scheduling app so your hospitalist team can access it from any phone or computer, 24/7.

**Total time: ~15 minutes. No coding required.**

---

## Prerequisites

- A free **GitHub** account (https://github.com/signup)
- A free **Railway** account (https://railway.app — sign up with GitHub)

---

## Step 1: Create a GitHub Repository

1. Go to https://github.com/new
2. Name it `hospitalist-scheduler`
3. Keep it **Private** (your schedule data stays private)
4. Click **Create repository**
5. You'll see instructions — follow the "push an existing repository" section:

```bash
cd hospitalist-scheduler
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/hospitalist-scheduler.git
git push -u origin main
```

> **Don't have Git installed?** Download it at https://git-scm.com/downloads  
> Or use **GitHub Desktop** (https://desktop.github.com) — drag the folder into the app.

---

## Step 2: Create a Railway Project

1. Go to https://railway.app and sign in with GitHub
2. Click **"New Project"**
3. Select **"Deploy from GitHub Repo"**
4. Find and select your `hospitalist-scheduler` repository
5. Railway will detect it's a Node.js app and start deploying

---

## Step 3: Add a PostgreSQL Database

1. In your Railway project dashboard, click **"+ New"** (top right)
2. Select **"Database" → "Add PostgreSQL"**
3. Railway creates a PostgreSQL instance and automatically sets the `DATABASE_URL` environment variable for your app

> **That's it — Railway connects the database to your app automatically.**

---

## Step 4: Configure Build Settings & Admin Password

Railway should auto-detect these, but verify in your service settings:

- **Build Command**: `npm run build`
- **Start Command**: `npm run start`

These are already configured in `package.json`.

### Set Admin Password

1. In your Railway service, go to **Variables**
2. Click **"+ New Variable"**
3. Add: `ADMIN_PASSWORD` = `your-secure-password-here`

> **Important:** Choose a strong password. Anyone with this password can add/edit/delete shifts and staff. If you don't set this, it defaults to `admin` — change it before sharing with your team.

---

## Step 5: Push the Database Schema

The database needs to know the table structure. Do this once:

1. Install the Railway CLI: https://docs.railway.app/guides/cli
2. Run:

```bash
railway login
railway link    # select your project
railway run npm run db:push
```

This creates the `staff`, `rotations`, and `shifts` tables in your database.

> **Alternative without CLI**: You can also run this from Railway's dashboard. Go to your service → Settings → add a one-time deploy command: `npm run db:push && npm run start`

---

## Step 6: Get Your Public URL

1. In Railway, click on your service
2. Go to **Settings → Networking**
3. Click **"Generate Domain"**
4. Railway gives you a URL like: `hospitalist-scheduler-production.up.railway.app`

**This is the link you share with your team.**

---

## Step 7: Share with Your Team

Send your team the URL. They can:

1. Open it on their phone or computer browser
2. Bookmark it for quick access
3. Go to the **Staff View** (`/view`)
4. Select their name from the "My Schedule" dropdown
5. Click **"Add to Calendar"** to download an .ics file and import it into their calendar app

### Quick Links to Share

- **Admin Dashboard** (for you, password-protected): `https://YOUR-URL.up.railway.app`
- **Staff View** (for the team, no login needed): `https://YOUR-URL.up.railway.app/#/view`

---

## How It Works Day-to-Day

### As the schedule admin (you):
1. Open the Admin Dashboard and enter your admin password
2. Drag staff names from the sidebar onto the calendar grid
3. Click any shift to edit it, toggle "Extra Shift", or reassign
4. Changes are saved instantly to the database

### As a hospitalist (your team):
1. Open the Staff View link on their phone
2. Select their name from the dropdown
3. See only their shifts for the day/week/month
4. Download .ics to sync with their phone's calendar

---

## Costs

- **Railway free tier**: Includes a small PostgreSQL database and hosting, enough for a small–medium hospitalist group
- **Railway Pro** ($5/month): If you need more reliability or the free tier runs out, this covers it easily
- **No per-user fees** — unlimited staff can view the schedule

---

## Troubleshooting

### "Application error" after deploy
- Check Railway logs (click your service → "Deployments" → latest → "View Logs")
- Make sure `DATABASE_URL` is set (Settings → Variables)
- Make sure you ran `db:push` (Step 5)

### Data disappeared
- If you're running locally without `DATABASE_URL`, data is in-memory and resets on restart
- On Railway with PostgreSQL, data persists permanently

### Need to add more rotations or staff?
- Use the Admin Dashboard — click "+" buttons in the sidebar
- Or directly modify `server/storage.ts` → `seed()` function for default data

---

## Optional: Custom Domain

If you want a cleaner URL (e.g., `schedule.yourhospital.com`):

1. In Railway → Settings → Networking → Custom Domains
2. Add your domain
3. Update your DNS with the CNAME record Railway provides

---

## Need Help?

Railway docs: https://docs.railway.app  
Drizzle ORM docs: https://orm.drizzle.team  
