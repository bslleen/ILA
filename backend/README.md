# ILA Backend

Go REST API for the ILA fashion store. Chi router · PostgreSQL · JWT auth.

## Stack

| Layer | Technology |
|---|---|
| Language | Go 1.22 |
| Router | [chi v5](https://github.com/go-chi/chi) |
| Database | PostgreSQL 15+ via [pgx v5](https://github.com/jackc/pgx) |
| Auth | JWT (HS256) via [golang-jwt v5](https://github.com/golang-jwt/jwt) |
| Passwords | bcrypt |
| Rate limiting | [httprate](https://github.com/go-chi/httprate) |

## Project layout

```
ila-backend/
├── cmd/server/main.go          # Entry point, router wiring
├── internal/
│   ├── auth/jwt.go             # Token generation & validation
│   ├── database/db.go          # pgxpool connection
│   ├── handlers/
│   │   ├── auth.go             # POST /auth/register, /auth/login
│   │   ├── products.go         # CRUD + stock update
│   │   ├── orders.go           # GET /orders/my, POST /orders
│   │   ├── owner.go            # GET /owner/stock
│   │   └── helpers.go          # writeJSON / writeError utilities
│   ├── middleware/auth.go      # JWT middleware + role guard
│   └── models/                 # Shared domain types
├── migrations/                 # Plain SQL, run in numbered order
└── .env.example
```

## Prerequisites

- Go 1.22+
- PostgreSQL 15+
- `psql` CLI (for running migrations)

## Setup

### 1. Clone and install dependencies

```bash
cd ila-backend
go mod tidy
```

### 2. Create the database

```bash
psql -U postgres -c "CREATE DATABASE ila_db;"
```

### 3. Run migrations (in order)

```bash
psql -U postgres -d ila_db -f migrations/001_create_users.sql
psql -U postgres -d ila_db -f migrations/002_create_products.sql
psql -U postgres -d ila_db -f migrations/003_create_product_variants.sql
psql -U postgres -d ila_db -f migrations/004_create_orders.sql
psql -U postgres -d ila_db -f migrations/005_create_order_items.sql
```

### 4. Configure environment

```bash
cp .env.example .env
# Edit .env — set DB_PASSWORD and JWT_SECRET at minimum
```

Generate a secure JWT secret:
```bash
openssl rand -hex 32
```

### 5. Create the first owner account

Register normally, then promote via SQL:
```sql
UPDATE users SET role = 'owner' WHERE email = 'your@email.com';
```

### 6. Run

```bash
go run ./cmd/server
# or build first:
go build -o ila-server ./cmd/server && ./ila-server
```

---

## API reference

### Auth

| Method | Path | Body | Auth | Description |
|--------|------|------|------|-------------|
| POST | `/auth/register` | `{email, password}` | — | Create account, returns JWT |
| POST | `/auth/login` | `{email, password}` | — | Returns JWT |

> Auth endpoints are rate-limited to **10 requests / minute / IP**.

### Products (public)

| Method | Path | Query | Description |
|--------|------|-------|-------------|
| GET | `/products` | `?category=PANTS` | List all products with variants |
| GET | `/products/:id` | — | Single product with variants |

### Orders (JWT required)

| Method | Path | Body | Description |
|--------|------|------|-------------|
| GET | `/orders/my` | — | Current user's orders |
| POST | `/orders` | `{items:[{product_id,variant_id,quantity}]}` | Place order |

`POST /orders` validates stock atomically (row-level lock), decrements on success, and returns `409` if any item is out of stock.

### Owner only (JWT + role=owner)

| Method | Path | Body | Description |
|--------|------|------|-------------|
| POST | `/products` | `{name,description,category,price,images,variants}` | Create product |
| PUT | `/products/:id` | partial fields | Update product |
| DELETE | `/products/:id` | — | Delete product (cascades to variants) |
| PATCH | `/products/:id/stock` | `{variant_id,stock_quantity}` | Set variant stock |
| GET | `/owner/stock` | — | All products with full stock breakdown |

### Example requests

**Register**
```bash
curl -X POST http://localhost:8080/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@ila.dz","password":"secret123"}'
```

**Login**
```bash
curl -X POST http://localhost:8080/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@ila.dz","password":"secret123"}'
# → {"token":"eyJ...","user":{...}}
```

**Create product (owner)**
```bash
curl -X POST http://localhost:8080/products \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "SILK WIDE-LEG TROUSERS",
    "description": "High-waist wide-leg trousers with a fluid drape.",
    "category": "PANTS",
    "price": 8900,
    "images": ["https://example.com/img1.jpg"],
    "variants": [
      {"color": "BLACK", "stock_quantity": 12},
      {"color": "IVORY", "stock_quantity": 5}
    ]
  }'
```

**Place order**
```bash
curl -X POST http://localhost:8080/orders \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"items":[{"product_id":1,"variant_id":1,"quantity":2}]}'
```

---

## Security notes

- Passwords hashed with **bcrypt** (cost 10)
- JWT tokens expire after **24 hours** (HS256)
- Login returns identical error for wrong email and wrong password (prevents user enumeration)
- Stock updates use **`SELECT … FOR UPDATE`** inside a transaction — safe under concurrent orders
- Role check is enforced in middleware before any handler runs
- CORS restricted to `localhost:5173/5174/5175` (update for production)
