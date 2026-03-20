# UHI HMIS — Backend API

Express + PostgreSQL REST API for the Uganda Heart Institute HMIS.

## Setup

```bash
cp .env.example .env     # Fill in your values
npm install
npm run migrate          # Run DB schema + seed
npm start                # Production (port 5001)
npm run dev              # Development with nodemon
```

## Generate JWT secrets

```bash
npm run generate-secret  # Outputs a 64-char hex string
```

Run this twice — once for `JWT_SECRET`, once for `JWT_REFRESH_SECRET`.

## Health check

```
GET http://localhost:5001/health
```

## Migration

```bash
node migrations/run.js
```

Runs `001_schema.sql` then `002_seed.sql` in order. Safe to re-run (uses `IF NOT EXISTS` and `ON CONFLICT DO NOTHING`).
