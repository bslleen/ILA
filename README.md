# ILA

Minimal fashion e-commerce store. React frontend + Go backend.

## Stack

| | Tech |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS v4 |
| Backend | Go 1.22, Chi router, PostgreSQL 17, JWT |

## Structure

```
ILA/
├── frontend/   # Vite + React 19 app
└── backend/    # Go REST API
```

## Quick start

**Backend**
```bash
cd backend
cp .env.example .env   # fill in DB credentials + JWT_SECRET
go mod tidy
psql -U <user> -d <db> -f migrations/001_create_users.sql
# ... run all migrations in order
go run ./cmd/server
```

**Frontend**
```bash
cd frontend
npm install
npm run dev
```

API runs on `:8080`, frontend on `:5174`.
