# ILA — Setup Guide

Follow these steps **in order**. This guide assumes you have never coded before.

---

## Step 1 — Install the required tools (one-time only)

You need to install 3 free programs. Click each link, download, and install like any normal app.

| Tool | What it's for | Download |
|---|---|---|
| **Node.js** | Runs the website frontend | https://nodejs.org — click the **LTS** button |
| **Go** | Runs the backend server | https://go.dev/dl — pick your operating system |
| **Docker Desktop** | Runs the database | https://www.docker.com/products/docker-desktop |

After installing, **restart your computer**.

---

## Step 2 — Download the project

1. Go to https://github.com/bslleen/ILA
2. Click the green **Code** button
3. Click **Download ZIP**
4. Unzip the folder somewhere easy to find (like your Desktop)

---

## Step 3 — Open a terminal

**On Mac:** Press `Cmd + Space`, type `Terminal`, press Enter.

**On Windows:** Press the Windows key, type `cmd`, press Enter.

---

## Step 4 — Start the database

In the terminal, paste this command and press Enter:

```
docker run -d --name ila-postgres -e POSTGRES_USER=ila -e POSTGRES_PASSWORD=ilapassword -e POSTGRES_DB=ila_db -p 5432:5432 postgres:17-alpine
```

Wait about 10 seconds for it to start.

---

## Step 5 — Set up the backend

In the terminal, navigate to the backend folder.

**On Mac** (replace `YOUR_USERNAME` with your Mac username):
```
cd /Users/YOUR_USERNAME/Desktop/ILA-main/backend
```

**On Windows** (replace `YOUR_USERNAME` with your Windows username):
```
cd C:\Users\YOUR_USERNAME\Desktop\ILA-main\backend
```

Then run these commands one by one, pressing Enter after each:

```
cp .env.example .env
```
```
go mod tidy
```

Now run the database migrations (copy and paste the whole block at once):
```
docker exec -i ila-postgres psql -U ila -d ila_db < migrations/001_create_users.sql
docker exec -i ila-postgres psql -U ila -d ila_db < migrations/002_create_products.sql
docker exec -i ila-postgres psql -U ila -d ila_db < migrations/003_create_product_variants.sql
docker exec -i ila-postgres psql -U ila -d ila_db < migrations/004_create_orders.sql
docker exec -i ila-postgres psql -U ila -d ila_db < migrations/005_create_order_items.sql
docker exec -i ila-postgres psql -U ila -d ila_db < migrations/seed.sql
```

Start the backend server:
```
go run ./cmd/server
```

You should see: `ILA backend listening on :8080`

**Leave this terminal window open.**

---

## Step 6 — Set up the frontend

Open a **second terminal window** (don't close the first one).

Navigate to the frontend folder:

**On Mac:**
```
cd /Users/YOUR_USERNAME/Desktop/ILA-main/frontend
```

**On Windows:**
```
cd C:\Users\YOUR_USERNAME\Desktop\ILA-main\frontend
```

Run these commands one by one:

```
npm install
```
```
npm run dev
```

You should see: `Local: http://localhost:5173/`

---

## Step 7 — Open the app

Open your browser and go to:

**http://localhost:5173**

The ILA store is live.

---

## Stopping the app

- In each terminal: press `Ctrl + C`

## Starting again next time

You only need Steps 5 and 6 again. But first, make sure Docker Desktop is open and run:

```
docker start ila-postgres
```

Then start the backend and frontend as before.

---

## Something went wrong?

| Problem | Solution |
|---|---|
| `command not found: go` | Go wasn't installed correctly — reinstall from https://go.dev/dl and restart your computer |
| `command not found: npm` | Node.js wasn't installed — reinstall from https://nodejs.org and restart |
| `Cannot connect to Docker` | Open Docker Desktop and wait for it to fully start, then try again |
| Port already in use | Restart your computer and try again |
