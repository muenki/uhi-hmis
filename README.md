# 🏥 CarePulse HMIS
### Uganda Heart Institute — Hospital Management Information System

<p align="center">
  <img src="https://img.shields.io/badge/Status-Active%20Development-brightgreen" />
  <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react" />
  <img src="https://img.shields.io/badge/Node.js-20%20LTS-339933?logo=node.js" />
  <img src="https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql" />
  <img src="https://img.shields.io/badge/License-Proprietary-red" />
</p>

---

A comprehensive, integrated Hospital Management Information System built for the **Uganda Heart Institute (UHI)**, Kampala. CarePulse HMIS digitises and streamlines all clinical, administrative, and financial operations — from patient registration through discharge, billing, and post-discharge follow-up.

## ✨ Features

| Module | Description |
|--------|-------------|
| 🏠 **Dashboard** | Real-time KPIs, charts, alerts, bed occupancy, revenue trends |
| 👤 **Patient Registration** | Register patients with NID, next-of-kin, allergies; full search & history |
| 🎫 **Queue Management** | Token-based queue, counter assignments, wait time tracking |
| 📋 **EMR / Clinical** | ICD-10 diagnoses, CPOE e-prescribing, vitals, clinical notes, investigations |
| 🛏️ **IPD / Bed Management** | Ward census, admit/transfer/discharge with full audit trail |
| 🧪 **Laboratory** | Lab orders, result entry, critical flagging, turnaround tracking |
| 💊 **Pharmacy** | Prescription queue, dispense with FIFO stock deduction, expiry alerts |
| 🔬 **OT Management** | Surgical scheduling, case status (Scheduled → In Progress → Complete) |
| 🧾 **Billing** | Multi-payer billing (Cash, Insurance, NHIF, MoH, Corporate), receipts |
| 📦 **Inventory** | Stock levels, reorder alerts, purchase order management |
| 👥 **HR & Payroll** | Staff directory, leave requests & approval, payroll structure |
| 📊 **MIS Reports** | OPD/IPD trends, revenue charts, department activity, quick reports |

## 🛠️ Tech Stack

```
Frontend  →  React 18 + Axios + Recharts
Backend   →  Node.js 20 + Express 4
Database  →  PostgreSQL 15 (40+ tables)
Auth      →  JWT (8h) + Refresh tokens (7d) + bcrypt
```

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- PostgreSQL 15+
- npm 10+

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/uhi-hmis.git
cd uhi-hmis
```

### 2. Set up the database

```bash
# Create DB and user
sudo -u postgres psql -c "CREATE USER hmis_user WITH PASSWORD 'your_password';"
sudo -u postgres psql -c "CREATE DATABASE uhi_hmis OWNER hmis_user;"

# Run migrations + seed UHI data
cd backend
cp .env.example .env        # Edit with your DB credentials and secrets
npm install
npm run migrate
```

### 3. Start the backend API

```bash
# Still in /backend
npm start
# ✅ API running on http://localhost:5001
# ✅ Health check: http://localhost:5001/health
```

### 4. Start the frontend

```bash
cd ../frontend
npm install
npm run dev
# ✅ App running on http://localhost:3001
```

> **Note:** The frontend runs on **port 3001** to avoid conflicts with other local services.
> The backend API runs on **port 5001**.

### 5. Login

Open [http://localhost:3001](http://localhost:3001) and sign in with any demo account:

| Username | Password | Role |
|----------|----------|------|
| `admin` | `UHI@2025!` | Administrator (full access) |
| `dr.rutabaha` | `UHI@2025!` | Doctor — Cardiology |
| `sr.namuli` | `UHI@2025!` | Nurse — ICU |
| `mr.kwikiriza` | `UHI@2025!` | Finance |
| `mr.barungi` | `UHI@2025!` | HR |

---

## 📁 Project Structure

```
uhi-hmis/
├── backend/
│   ├── src/
│   │   ├── server.js              # Express entry point
│   │   ├── config/database.js     # PostgreSQL pool
│   │   ├── middleware/
│   │   │   ├── auth.js            # JWT + RBAC + audit logging
│   │   │   └── response.js        # Standardised API responses
│   │   ├── routes/
│   │   │   ├── auth.js            # Login, logout, refresh, /me
│   │   │   ├── patients.js        # Patient CRUD + kin + allergies
│   │   │   ├── encounters.js      # Appointments, EMR, vitals, Rx
│   │   │   ├── billing.js         # Bills, payments, services
│   │   │   └── modules.js         # Lab, Pharmacy, IPD, OT, HR, Inventory, Reports
│   │   └── utils/numbering.js     # UHI/YYYY/NNNNN ID generation
│   ├── migrations/
│   │   ├── 001_schema.sql         # Complete 40-table schema
│   │   ├── 002_seed.sql           # UHI departments, staff, sample data
│   │   └── run.js                 # Migration runner
│   ├── .env.example               # Environment variable template
│   └── package.json
└── frontend/
    ├── src/
    │   ├── App.js                 # Root: auth routing + sidebar
    │   ├── store/AuthContext.js   # Global auth state
    │   ├── hooks/useFetch.js      # Data fetching hooks
    │   ├── utils/api.js           # Axios client + all API functions
    │   ├── components/UI.js       # Shared UI: Modal, Table, Badge, Toast...
    │   ├── pages/LoginPage.js     # Login screen
    │   └── modules/               # 12 feature modules
    ├── .env.example
    └── package.json
```

---

## 🔐 Environment Variables

### Backend (`backend/.env`)

```env
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=uhi_hmis
DB_USER=hmis_user
DB_PASSWORD=your_secure_password

# Generate secrets with: npm run generate-secret
JWT_SECRET=64_char_random_hex
JWT_EXPIRES_IN=8h
JWT_REFRESH_SECRET=different_64_char_random_hex
JWT_REFRESH_EXPIRES_IN=7d

# Server
PORT=5001
NODE_ENV=development
FRONTEND_URL=http://localhost:3001
```

### Frontend (`frontend/.env`)

```env
REACT_APP_API_URL=http://localhost:5001/api
PORT=3001
```

---

## 🗄️ Database Schema

40+ tables across these domains:

- **Reference:** departments, wards, beds, ICD-10 codes, drug master, service catalog, tariffs
- **Auth:** users, staff, refresh_tokens, audit_logs
- **Patients:** patients, patient_kin, patient_allergies, vitals_history
- **Clinical:** appointments, encounters, diagnoses, clinical_notes, referrals
- **IPD:** admissions, bed_transfers, nursing_vitals, intake_output, nursing_notes
- **Pharmacy:** prescriptions, prescription_items, drug_administration, pharmacy_stock
- **Lab:** lab_test_catalog, lab_orders, lab_order_items
- **OT:** operation_theatres, ot_schedules
- **Blood Bank:** blood_donors, blood_inventory, blood_issues
- **Billing:** bills, bill_items, payments, insurance_companies, patient_sponsors
- **Inventory:** inventory_items, suppliers, purchase_orders, po_items
- **HR:** leave_types, leave_requests, payroll_runs, payroll_items

---

## 🔒 Security

- ✅ Passwords hashed with bcrypt (cost factor 12)
- ✅ JWT access tokens (8h) + refresh tokens (7d)
- ✅ Account lockout after 5 failed login attempts
- ✅ Role-based access control (9 roles)
- ✅ Full audit trail on all data changes
- ✅ Rate limiting (500 req/15min; 20 on login)
- ✅ Helmet.js security headers
- ✅ CORS restricted to configured frontend URL
- ✅ Parameterised SQL queries (no injection)

---

## 🌍 Production Deployment

```bash
# 1. Build frontend
cd frontend && npm run build

# 2. Start API with PM2
cd backend && pm2 start src/server.js --name uhi-hmis-api

# 3. Nginx config (see docs/Technical_Guide.docx)
#    - Serve frontend build/ as static files
#    - Proxy /api/* to localhost:5001
#    - Enable HTTPS with Certbot
```

---

## 📋 API Endpoints (Summary)

```
POST   /api/auth/login                    Login
GET    /api/patients                      List / search patients
POST   /api/patients                      Register patient
GET    /api/patients/:id                  Patient detail + kin + allergies
POST   /api/encounters                    Open visit/encounter
POST   /api/encounters/:id/vitals         Record vitals
POST   /api/encounters/:id/diagnoses      Add ICD-10 diagnosis
POST   /api/encounters/:id/prescriptions  Create prescription (CPOE)
GET    /api/billing/bills                 List bills
POST   /api/billing/bills                 Generate bill
POST   /api/billing/bills/:id/pay         Record payment
GET    /api/lab/orders                    Lab order queue
POST   /api/lab/orders                    Create lab order
PATCH  /api/lab/items/:id/result          Enter lab result
GET    /api/ipd/beds                      Bed census
POST   /api/ipd/admit                     Admit patient
POST   /api/ipd/admissions/:id/discharge  Discharge patient
GET    /api/ot/schedule                   OT schedule
POST   /api/ot/schedule                   Book OT case
GET    /api/reports/dashboard             MIS dashboard data
```

Full API reference: see `docs/UHI_HMIS_Technical_Guide.docx`

---

## 🗺️ Roadmap

- [x] Phase 1 — Core system (all 12 modules, auth, RBAC, full DB schema)
- [ ] Phase 2 — Discharge summary PDF, Blood bank module, Africa's Talking SMS
- [ ] Phase 3 — NHIF electronic claims, payroll processing, HL7/FHIR
- [ ] Phase 4 — Docker deployment, CI/CD, offline-first ward workstations

---

## 🏛️ About Uganda Heart Institute

The Uganda Heart Institute (UHI) is Uganda's national referral centre for cardiac care, located in Kampala. It is the only specialised cardiac centre in the country, providing prevention, diagnosis, treatment, and rehabilitation for cardiovascular disease.

- **Website:** [uhi.go.ug](http://uhi.go.ug)
- **Location:** Plot 7 Lower Kololo Terrace, Mulago Hill, Kampala
- **Phone:** +256 414 230 222

---

## 📄 License

Proprietary — Uganda Heart Institute. All rights reserved.

This software is developed exclusively for the Uganda Heart Institute. Unauthorised copying, distribution, or use is prohibited.
