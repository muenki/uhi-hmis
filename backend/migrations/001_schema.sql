-- ============================================================
-- UHI HMIS - Complete Database Schema
-- Uganda Heart Institute
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- fuzzy search

-- ============================================================
-- ENUMS
-- ============================================================
DO $$ BEGIN
  CREATE TYPE gender_type       AS ENUM ('Male','Female','Other');
  CREATE TYPE encounter_type    AS ENUM ('OPD','IPD','Emergency','Referral','Teleconsult');
  CREATE TYPE patient_status    AS ENUM ('Active','Admitted','Discharged','Deceased','Transferred');
  CREATE TYPE bed_status        AS ENUM ('available','occupied','maintenance','reserved');
  CREATE TYPE bill_status       AS ENUM ('Draft','Billed','Partial','Paid','Cancelled','Refunded');
  CREATE TYPE test_status       AS ENUM ('Ordered','Sample Collected','Processing','Completed','Cancelled');
  CREATE TYPE rx_status         AS ENUM ('Prescribed','Dispensed','Partial','Cancelled');
  CREATE TYPE ot_status         AS ENUM ('Scheduled','Prep','In Progress','Completed','Cancelled','Postponed');
  CREATE TYPE staff_status      AS ENUM ('Active','On Leave','Resigned','Retired','Suspended');
  CREATE TYPE leave_status      AS ENUM ('Pending','Approved','Rejected','Cancelled');
  CREATE TYPE po_status         AS ENUM ('Draft','Submitted','Approved','Ordered','Received','Cancelled');
  CREATE TYPE flag_type         AS ENUM ('normal','low','high','critical_low','critical_high');
  CREATE TYPE alert_priority    AS ENUM ('info','warning','critical');
  CREATE TYPE payment_method    AS ENUM ('Cash','Card','Mobile Money','Insurance','Corporate','NHIF','MoH','Waiver');
  CREATE TYPE user_role         AS ENUM ('admin','doctor','nurse','lab_tech','pharmacist','receptionist','finance','hr','inventory');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================
-- CORE REFERENCE TABLES
-- ============================================================

CREATE TABLE IF NOT EXISTS departments (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code        VARCHAR(20) UNIQUE NOT NULL,
  name        VARCHAR(100) NOT NULL,
  description TEXT,
  head_id     UUID, -- references staff
  location    VARCHAR(100),
  phone       VARCHAR(20),
  is_active   BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS wards (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name         VARCHAR(100) NOT NULL,
  code         VARCHAR(20) UNIQUE NOT NULL,
  department_id UUID REFERENCES departments(id),
  ward_type    VARCHAR(50) DEFAULT 'General', -- ICU, CCU, General, Private, Paeds
  total_beds   INT DEFAULT 0,
  floor        VARCHAR(20),
  is_active    BOOLEAN DEFAULT TRUE,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS beds (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  bed_number   VARCHAR(20) NOT NULL,
  ward_id      UUID NOT NULL REFERENCES wards(id),
  bed_type     VARCHAR(50) DEFAULT 'Standard',
  status       bed_status DEFAULT 'available',
  daily_rate   NUMERIC(12,2) DEFAULT 0,
  notes        TEXT,
  updated_at   TIMESTAMPTZ DEFAULT NOW(),
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(bed_number, ward_id)
);

CREATE TABLE IF NOT EXISTS icd_codes (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code        VARCHAR(20) UNIQUE NOT NULL,
  description TEXT NOT NULL,
  category    VARCHAR(100),
  is_active   BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS drug_master (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  generic_name    VARCHAR(200) NOT NULL,
  brand_name      VARCHAR(200),
  formulation     VARCHAR(100), -- tablet, injection, syrup
  strength        VARCHAR(100),
  unit            VARCHAR(50),
  category        VARCHAR(100),
  drug_class      VARCHAR(100),
  controlled      BOOLEAN DEFAULT FALSE,
  is_active       BOOLEAN DEFAULT TRUE,
  reorder_level   INT DEFAULT 50,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS service_catalog (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code        VARCHAR(50) UNIQUE NOT NULL,
  name        VARCHAR(200) NOT NULL,
  category    VARCHAR(100), -- Consultation, Lab, Radiology, Surgery, etc.
  department_id UUID REFERENCES departments(id),
  base_price  NUMERIC(12,2) NOT NULL DEFAULT 0,
  is_active   BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tariff_plans (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name          VARCHAR(100) NOT NULL, -- e.g. General, Insurance-UAP, MoH, NHIF
  payer_type    VARCHAR(50),
  discount_pct  NUMERIC(5,2) DEFAULT 0,
  is_active     BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tariff_items (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tariff_plan_id  UUID NOT NULL REFERENCES tariff_plans(id),
  service_id      UUID NOT NULL REFERENCES service_catalog(id),
  price           NUMERIC(12,2) NOT NULL,
  UNIQUE(tariff_plan_id, service_id)
);

-- ============================================================
-- STAFF / USERS
-- ============================================================

CREATE TABLE IF NOT EXISTS staff (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_number          VARCHAR(30) UNIQUE NOT NULL,
  title                 VARCHAR(20),
  first_name            VARCHAR(100) NOT NULL,
  last_name             VARCHAR(100) NOT NULL,
  other_names           VARCHAR(100),
  gender                gender_type NOT NULL,
  date_of_birth         DATE,
  national_id           VARCHAR(30),
  phone                 VARCHAR(20) NOT NULL,
  alt_phone             VARCHAR(20),
  email                 VARCHAR(150) UNIQUE,
  personal_address      TEXT,
  department_id         UUID REFERENCES departments(id),
  designation           VARCHAR(100),
  specialization        VARCHAR(200),
  term_of_employment    VARCHAR(50) DEFAULT 'Permanent',
  date_first_appointment DATE,
  date_present_appointment DATE,
  contract_end_date     DATE,
  basic_salary          NUMERIC(14,2),
  tin_number            VARCHAR(30),
  social_scheme_no      VARCHAR(30),
  swift_code            VARCHAR(30),
  bank_name             VARCHAR(100),
  bank_account          VARCHAR(50),
  insurance_company     VARCHAR(100),
  insurance_number      VARCHAR(50),
  status                staff_status DEFAULT 'Active',
  created_at            TIMESTAMPTZ DEFAULT NOW(),
  updated_at            TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS staff_kin (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_id      UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  kin_name      VARCHAR(200) NOT NULL,
  relationship  VARCHAR(50),
  phone         VARCHAR(20),
  alt_phone     VARCHAR(20),
  email         VARCHAR(150),
  address       TEXT,
  notes         TEXT
);

CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_id      UUID UNIQUE REFERENCES staff(id),
  username      VARCHAR(80) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          user_role NOT NULL DEFAULT 'receptionist',
  is_active     BOOLEAN DEFAULT TRUE,
  last_login    TIMESTAMPTZ,
  failed_attempts INT DEFAULT 0,
  locked_until  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token       VARCHAR(500) NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID REFERENCES users(id),
  action      VARCHAR(100) NOT NULL,
  entity      VARCHAR(100),
  entity_id   UUID,
  old_data    JSONB,
  new_data    JSONB,
  ip_address  INET,
  user_agent  TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- PATIENTS
-- ============================================================

CREATE TABLE IF NOT EXISTS patients (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_number      VARCHAR(30) UNIQUE NOT NULL, -- UHI/2025/00001
  title               VARCHAR(20),
  first_name          VARCHAR(100) NOT NULL,
  last_name           VARCHAR(100) NOT NULL,
  other_names         VARCHAR(100),
  date_of_birth       DATE,
  gender              gender_type NOT NULL,
  national_id         VARCHAR(30),
  passport_number     VARCHAR(30),
  phone               VARCHAR(20) NOT NULL,
  alt_phone           VARCHAR(20),
  email               VARCHAR(150),
  religion            VARCHAR(50),
  marital_status      VARCHAR(30),
  occupation          VARCHAR(100),
  nationality         VARCHAR(80) DEFAULT 'Ugandan',
  district            VARCHAR(100),
  sub_county          VARCHAR(100),
  village             VARCHAR(100),
  address             TEXT,
  blood_group         VARCHAR(10),
  status              patient_status DEFAULT 'Active',
  photo_url           TEXT,
  created_by          UUID REFERENCES users(id),
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_patients_number  ON patients(patient_number);
CREATE INDEX IF NOT EXISTS idx_patients_name    ON patients USING gin(to_tsvector('english', first_name || ' ' || last_name));
CREATE INDEX IF NOT EXISTS idx_patients_nid     ON patients(national_id);
CREATE INDEX IF NOT EXISTS idx_patients_phone   ON patients(phone);

CREATE TABLE IF NOT EXISTS patient_kin (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id    UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  kin_name      VARCHAR(200) NOT NULL,
  relationship  VARCHAR(50),
  phone         VARCHAR(20),
  alt_phone     VARCHAR(20),
  email         VARCHAR(150),
  address       TEXT,
  is_primary    BOOLEAN DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS patient_allergies (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id  UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  allergen    VARCHAR(200) NOT NULL,
  type        VARCHAR(50), -- Drug, Food, Environmental
  reaction    TEXT,
  severity    VARCHAR(20), -- Mild, Moderate, Severe
  noted_by    UUID REFERENCES staff(id),
  noted_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS patient_vitals_history (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id    UUID NOT NULL REFERENCES patients(id),
  encounter_id  UUID,
  bp_systolic   INT,
  bp_diastolic  INT,
  pulse         INT,
  temperature   NUMERIC(4,1),
  resp_rate     INT,
  spo2          NUMERIC(4,1),
  weight_kg     NUMERIC(6,2),
  height_cm     NUMERIC(5,1),
  bmi           NUMERIC(5,2),
  recorded_by   UUID REFERENCES staff(id),
  recorded_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- APPOINTMENTS & ENCOUNTERS
-- ============================================================

CREATE TABLE IF NOT EXISTS appointments (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id      UUID NOT NULL REFERENCES patients(id),
  doctor_id       UUID NOT NULL REFERENCES staff(id),
  department_id   UUID REFERENCES departments(id),
  appointment_date DATE NOT NULL,
  appointment_time TIME NOT NULL,
  duration_mins   INT DEFAULT 20,
  encounter_type  encounter_type DEFAULT 'OPD',
  reason          TEXT,
  status          VARCHAR(30) DEFAULT 'Scheduled', -- Scheduled, Confirmed, Checked-in, Completed, No-show, Cancelled
  notes           TEXT,
  booked_by       UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS encounters (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  encounter_number VARCHAR(30) UNIQUE NOT NULL, -- OPD/2025/00001
  patient_id      UUID NOT NULL REFERENCES patients(id),
  appointment_id  UUID REFERENCES appointments(id),
  encounter_type  encounter_type NOT NULL,
  encounter_date  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  department_id   UUID REFERENCES departments(id),
  doctor_id       UUID REFERENCES staff(id),
  referred_by     VARCHAR(200),
  is_emergency    BOOLEAN DEFAULT FALSE,
  triage_level    VARCHAR(20), -- Red, Orange, Yellow, Green
  chief_complaint TEXT,
  presenting_complaint TEXT,
  hopi            TEXT, -- history of presenting illness
  review_of_systems TEXT,
  past_medical_history TEXT,
  family_history  TEXT,
  social_history  TEXT,
  status          VARCHAR(30) DEFAULT 'Open', -- Open, In Progress, Closed
  closed_at       TIMESTAMPTZ,
  created_by      UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_encounters_patient ON encounters(patient_id);
CREATE INDEX IF NOT EXISTS idx_encounters_date    ON encounters(encounter_date);

CREATE TABLE IF NOT EXISTS diagnoses (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  encounter_id  UUID NOT NULL REFERENCES encounters(id) ON DELETE CASCADE,
  icd_id        UUID REFERENCES icd_codes(id),
  icd_code      VARCHAR(20),
  description   TEXT NOT NULL,
  diag_type     VARCHAR(30) DEFAULT 'Primary', -- Primary, Secondary, Differential
  status        VARCHAR(30) DEFAULT 'Provisional', -- Provisional, Confirmed, Ruled Out
  noted_by      UUID REFERENCES staff(id),
  noted_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS clinical_notes (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  encounter_id  UUID NOT NULL REFERENCES encounters(id),
  note_type     VARCHAR(50), -- Progress, Nurse, Discharge Summary, Referral, etc.
  note_text     TEXT NOT NULL,
  is_finalized  BOOLEAN DEFAULT FALSE,
  finalized_at  TIMESTAMPTZ,
  written_by    UUID REFERENCES staff(id),
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS referrals (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  encounter_id      UUID NOT NULL REFERENCES encounters(id),
  patient_id        UUID NOT NULL REFERENCES patients(id),
  referral_type     VARCHAR(30), -- Internal, External-Out, External-In
  from_doctor_id    UUID REFERENCES staff(id),
  to_doctor_id      UUID REFERENCES staff(id),
  to_department_id  UUID REFERENCES departments(id),
  to_facility       VARCHAR(200),
  reason            TEXT,
  urgency           VARCHAR(20) DEFAULT 'Routine',
  notes             TEXT,
  status            VARCHAR(30) DEFAULT 'Pending',
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- IPD / BED MANAGEMENT
-- ============================================================

CREATE TABLE IF NOT EXISTS admissions (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  admission_number  VARCHAR(30) UNIQUE NOT NULL, -- IPD/2025/00001
  patient_id        UUID NOT NULL REFERENCES patients(id),
  encounter_id      UUID REFERENCES encounters(id),
  bed_id            UUID NOT NULL REFERENCES beds(id),
  ward_id           UUID NOT NULL REFERENCES wards(id),
  admitting_doctor  UUID REFERENCES staff(id),
  admitted_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  discharged_at     TIMESTAMPTZ,
  discharge_type    VARCHAR(50), -- Normal, LAMA, Referral, Death, Absconded
  diagnosis_on_admission TEXT,
  discharge_summary TEXT,
  discharge_condition VARCHAR(50), -- Improved, Unchanged, Deteriorated, Deceased
  follow_up_date    DATE,
  follow_up_notes   TEXT,
  referring_entity  VARCHAR(200),
  referring_doctor  VARCHAR(200),
  created_by        UUID REFERENCES users(id),
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bed_transfers (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  admission_id  UUID NOT NULL REFERENCES admissions(id),
  from_bed_id   UUID NOT NULL REFERENCES beds(id),
  to_bed_id     UUID NOT NULL REFERENCES beds(id),
  reason        TEXT,
  transferred_by UUID REFERENCES staff(id),
  transferred_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- NURSING
-- ============================================================

CREATE TABLE IF NOT EXISTS nursing_vitals (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  admission_id  UUID NOT NULL REFERENCES admissions(id),
  patient_id    UUID NOT NULL REFERENCES patients(id),
  bp_systolic   INT,
  bp_diastolic  INT,
  pulse         INT,
  temperature   NUMERIC(4,1),
  resp_rate     INT,
  spo2          NUMERIC(4,1),
  gcs           INT,
  pain_score    INT,
  recorded_by   UUID REFERENCES staff(id),
  recorded_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS intake_output (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  admission_id  UUID NOT NULL REFERENCES admissions(id),
  record_type   VARCHAR(20) NOT NULL, -- Intake, Output
  category      VARCHAR(50), -- Oral, IV, Urine, Drain, etc.
  amount_ml     NUMERIC(8,2),
  notes         TEXT,
  recorded_by   UUID REFERENCES staff(id),
  recorded_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nursing_notes (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  admission_id  UUID NOT NULL REFERENCES admissions(id),
  note_text     TEXT NOT NULL,
  shift         VARCHAR(20), -- Day, Evening, Night
  written_by    UUID REFERENCES staff(id),
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- PRESCRIPTIONS & PHARMACY
-- ============================================================

CREATE TABLE IF NOT EXISTS prescriptions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  rx_number       VARCHAR(30) UNIQUE NOT NULL,
  encounter_id    UUID NOT NULL REFERENCES encounters(id),
  patient_id      UUID NOT NULL REFERENCES patients(id),
  prescribed_by   UUID NOT NULL REFERENCES staff(id),
  prescribed_at   TIMESTAMPTZ DEFAULT NOW(),
  status          rx_status DEFAULT 'Prescribed',
  notes           TEXT
);

CREATE TABLE IF NOT EXISTS prescription_items (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  prescription_id   UUID NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
  drug_id           UUID NOT NULL REFERENCES drug_master(id),
  drug_name         VARCHAR(200),
  dose              VARCHAR(100),
  route             VARCHAR(50),
  frequency         VARCHAR(100),
  duration          VARCHAR(100),
  quantity          INT,
  instructions      TEXT,
  dispensed_qty     INT DEFAULT 0,
  status            VARCHAR(30) DEFAULT 'Pending'
);

CREATE TABLE IF NOT EXISTS drug_administration (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  prescription_item_id UUID NOT NULL REFERENCES prescription_items(id),
  admission_id        UUID REFERENCES admissions(id),
  patient_id          UUID NOT NULL REFERENCES patients(id),
  scheduled_time      TIMESTAMPTZ,
  given_time          TIMESTAMPTZ,
  dose_given          VARCHAR(100),
  route               VARCHAR(50),
  status              VARCHAR(30), -- Scheduled, Given, Withheld, Not Given
  reason_withheld     TEXT,
  given_by            UUID REFERENCES staff(id),
  witnessed_by        UUID REFERENCES staff(id)
);

CREATE TABLE IF NOT EXISTS pharmacy_stock (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  drug_id         UUID NOT NULL REFERENCES drug_master(id),
  batch_number    VARCHAR(50),
  expiry_date     DATE,
  quantity        INT NOT NULL DEFAULT 0,
  unit_cost       NUMERIC(12,2),
  selling_price   NUMERIC(12,2),
  supplier        VARCHAR(200),
  received_date   DATE,
  received_by     UUID REFERENCES users(id),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- LABORATORY
-- ============================================================

CREATE TABLE IF NOT EXISTS lab_test_catalog (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code            VARCHAR(30) UNIQUE NOT NULL,
  name            VARCHAR(200) NOT NULL,
  category        VARCHAR(100), -- Haematology, Biochemistry, Microbiology, etc.
  department_id   UUID REFERENCES departments(id),
  sample_type     VARCHAR(100),
  turnaround_hrs  INT DEFAULT 4,
  price           NUMERIC(12,2) DEFAULT 0,
  is_active       BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS lab_orders (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_number    VARCHAR(30) UNIQUE NOT NULL, -- LAB/2025/00001
  encounter_id    UUID NOT NULL REFERENCES encounters(id),
  patient_id      UUID NOT NULL REFERENCES patients(id),
  ordered_by      UUID NOT NULL REFERENCES staff(id),
  priority        VARCHAR(20) DEFAULT 'Routine', -- Routine, Urgent, Critical
  clinical_notes  TEXT,
  ordered_at      TIMESTAMPTZ DEFAULT NOW(),
  status          VARCHAR(30) DEFAULT 'Ordered'
);

CREATE TABLE IF NOT EXISTS lab_order_items (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lab_order_id    UUID NOT NULL REFERENCES lab_orders(id) ON DELETE CASCADE,
  test_id         UUID NOT NULL REFERENCES lab_test_catalog(id),
  status          test_status DEFAULT 'Ordered',
  sample_id       VARCHAR(50),
  sample_collected_at TIMESTAMPTZ,
  collected_by    UUID REFERENCES staff(id),
  result_value    TEXT,
  result_unit     VARCHAR(50),
  reference_range VARCHAR(100),
  flag            flag_type,
  result_notes    TEXT,
  verified_by     UUID REFERENCES staff(id),
  result_at       TIMESTAMPTZ,
  reported_at     TIMESTAMPTZ
);

-- ============================================================
-- RADIOLOGY
-- ============================================================

CREATE TABLE IF NOT EXISTS radiology_orders (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_number    VARCHAR(30) UNIQUE NOT NULL,
  encounter_id    UUID NOT NULL REFERENCES encounters(id),
  patient_id      UUID NOT NULL REFERENCES patients(id),
  ordered_by      UUID NOT NULL REFERENCES staff(id),
  modality        VARCHAR(50), -- X-Ray, CT, MRI, Echo, Angio
  body_part       VARCHAR(100),
  clinical_info   TEXT,
  priority        VARCHAR(20) DEFAULT 'Routine',
  status          VARCHAR(30) DEFAULT 'Ordered',
  ordered_at      TIMESTAMPTZ DEFAULT NOW(),
  performed_at    TIMESTAMPTZ,
  performed_by    UUID REFERENCES staff(id),
  findings        TEXT,
  impression      TEXT,
  reported_by     UUID REFERENCES staff(id),
  reported_at     TIMESTAMPTZ,
  pacs_study_id   VARCHAR(100)
);

-- ============================================================
-- OPERATION THEATRE
-- ============================================================

CREATE TABLE IF NOT EXISTS operation_theatres (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        VARCHAR(100) NOT NULL,
  code        VARCHAR(20) UNIQUE NOT NULL,
  ot_type     VARCHAR(50), -- General, Cardiac, Cath Lab, Emergency
  is_active   BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS ot_schedules (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  case_number       VARCHAR(30) UNIQUE NOT NULL,
  patient_id        UUID NOT NULL REFERENCES patients(id),
  encounter_id      UUID REFERENCES encounters(id),
  admission_id      UUID REFERENCES admissions(id),
  ot_id             UUID NOT NULL REFERENCES operation_theatres(id),
  scheduled_date    DATE NOT NULL,
  scheduled_time    TIME NOT NULL,
  estimated_duration_mins INT DEFAULT 120,
  procedure_name    TEXT NOT NULL,
  surgeon_id        UUID NOT NULL REFERENCES staff(id),
  anaesthetist_id   UUID REFERENCES staff(id),
  scrub_nurse_id    UUID REFERENCES staff(id),
  status            ot_status DEFAULT 'Scheduled',
  start_time        TIMESTAMPTZ,
  end_time          TIMESTAMPTZ,
  preop_completed   BOOLEAN DEFAULT FALSE,
  anaesthesia_type  VARCHAR(50),
  preop_notes       TEXT,
  intraop_notes     TEXT,
  postop_notes      TEXT,
  postop_orders     TEXT,
  complications     TEXT,
  created_by        UUID REFERENCES users(id),
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- BLOOD BANK
-- ============================================================

CREATE TABLE IF NOT EXISTS blood_donors (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  donor_number    VARCHAR(30) UNIQUE NOT NULL,
  full_name       VARCHAR(200) NOT NULL,
  blood_group     VARCHAR(10) NOT NULL,
  phone           VARCHAR(20),
  date_of_birth   DATE,
  gender          gender_type,
  last_donation   DATE,
  is_active       BOOLEAN DEFAULT TRUE,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS blood_inventory (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  bag_number      VARCHAR(50) UNIQUE NOT NULL,
  blood_group     VARCHAR(10) NOT NULL,
  component       VARCHAR(50), -- Whole Blood, PRBCs, FFP, Platelets, Cryoprecipitate
  donor_id        UUID REFERENCES blood_donors(id),
  collection_date DATE,
  expiry_date     DATE NOT NULL,
  volume_ml       INT,
  status          VARCHAR(30) DEFAULT 'Available', -- Available, Issued, Expired, Discarded, Cross-matched
  cross_matched_for UUID REFERENCES patients(id),
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS blood_issues (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  bag_id          UUID NOT NULL REFERENCES blood_inventory(id),
  patient_id      UUID NOT NULL REFERENCES patients(id),
  encounter_id    UUID REFERENCES encounters(id),
  requested_by    UUID REFERENCES staff(id),
  cross_matched_by UUID REFERENCES staff(id),
  issued_by       UUID REFERENCES staff(id),
  cross_match_result VARCHAR(50),
  issued_at       TIMESTAMPTZ DEFAULT NOW(),
  transfusion_started TIMESTAMPTZ,
  transfusion_ended TIMESTAMPTZ,
  transfusion_reaction TEXT,
  status          VARCHAR(30) DEFAULT 'Issued'
);

-- ============================================================
-- BILLING & FINANCE
-- ============================================================

CREATE TABLE IF NOT EXISTS insurance_companies (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code        VARCHAR(20) UNIQUE NOT NULL,
  name        VARCHAR(200) NOT NULL,
  phone       VARCHAR(20),
  email       VARCHAR(150),
  address     TEXT,
  tariff_id   UUID REFERENCES tariff_plans(id),
  credit_limit NUMERIC(14,2) DEFAULT 0,
  is_active   BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS patient_sponsors (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id          UUID NOT NULL REFERENCES patients(id),
  encounter_id        UUID REFERENCES encounters(id),
  sponsor_type        VARCHAR(50), -- Self, Insurance, Corporate, MoH, NHIF
  insurance_company_id UUID REFERENCES insurance_companies(id),
  corporate_name      VARCHAR(200),
  policy_number       VARCHAR(100),
  claim_number        VARCHAR(100),
  coverage_limit      NUMERIC(14,2),
  is_active           BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS bills (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  bill_number     VARCHAR(30) UNIQUE NOT NULL, -- BILL/2025/00001
  patient_id      UUID NOT NULL REFERENCES patients(id),
  encounter_id    UUID REFERENCES encounters(id),
  admission_id    UUID REFERENCES admissions(id),
  sponsor_id      UUID REFERENCES patient_sponsors(id),
  tariff_plan_id  UUID REFERENCES tariff_plans(id),
  bill_date       DATE NOT NULL DEFAULT CURRENT_DATE,
  subtotal        NUMERIC(14,2) DEFAULT 0,
  discount_pct    NUMERIC(5,2) DEFAULT 0,
  discount_amt    NUMERIC(14,2) DEFAULT 0,
  tax_amt         NUMERIC(14,2) DEFAULT 0,
  total           NUMERIC(14,2) DEFAULT 0,
  amount_paid     NUMERIC(14,2) DEFAULT 0,
  balance         NUMERIC(14,2) DEFAULT 0,
  status          bill_status DEFAULT 'Draft',
  notes           TEXT,
  generated_by    UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bill_items (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  bill_id         UUID NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
  service_id      UUID REFERENCES service_catalog(id),
  item_name       VARCHAR(300) NOT NULL,
  category        VARCHAR(100),
  quantity        INT DEFAULT 1,
  unit_price      NUMERIC(12,2) NOT NULL,
  total_price     NUMERIC(12,2) NOT NULL,
  discount_pct    NUMERIC(5,2) DEFAULT 0,
  is_cancelled    BOOLEAN DEFAULT FALSE,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  receipt_number  VARCHAR(30) UNIQUE NOT NULL,
  bill_id         UUID NOT NULL REFERENCES bills(id),
  patient_id      UUID NOT NULL REFERENCES patients(id),
  amount          NUMERIC(14,2) NOT NULL,
  payment_method  payment_method NOT NULL,
  reference_number VARCHAR(100),
  claim_number    VARCHAR(100),
  notes           TEXT,
  received_by     UUID REFERENCES users(id),
  payment_date    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS patient_advances (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id      UUID NOT NULL REFERENCES patients(id),
  amount          NUMERIC(14,2) NOT NULL,
  balance         NUMERIC(14,2) NOT NULL,
  payment_method  payment_method,
  notes           TEXT,
  received_by     UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INVENTORY / SUPPLY CHAIN
-- ============================================================

CREATE TABLE IF NOT EXISTS suppliers (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code        VARCHAR(20) UNIQUE NOT NULL,
  name        VARCHAR(200) NOT NULL,
  contact     VARCHAR(100),
  phone       VARCHAR(20),
  email       VARCHAR(150),
  address     TEXT,
  tin         VARCHAR(30),
  is_active   BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inventory_items (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  item_code       VARCHAR(30) UNIQUE NOT NULL,
  name            VARCHAR(200) NOT NULL,
  category        VARCHAR(100),
  unit            VARCHAR(50),
  reorder_level   INT DEFAULT 0,
  current_stock   INT DEFAULT 0,
  unit_cost       NUMERIC(12,2) DEFAULT 0,
  location        VARCHAR(100),
  is_active       BOOLEAN DEFAULT TRUE,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  po_number       VARCHAR(30) UNIQUE NOT NULL,
  supplier_id     UUID NOT NULL REFERENCES suppliers(id),
  department_id   UUID REFERENCES departments(id),
  requested_by    UUID REFERENCES users(id),
  approved_by     UUID REFERENCES users(id),
  po_date         DATE DEFAULT CURRENT_DATE,
  expected_date   DATE,
  status          po_status DEFAULT 'Draft',
  total_amount    NUMERIC(14,2) DEFAULT 0,
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS po_items (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  po_id           UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  item_id         UUID NOT NULL REFERENCES inventory_items(id),
  quantity        INT NOT NULL,
  unit_price      NUMERIC(12,2) NOT NULL,
  total_price     NUMERIC(12,2) NOT NULL,
  received_qty    INT DEFAULT 0
);

-- ============================================================
-- HR & PAYROLL
-- ============================================================

CREATE TABLE IF NOT EXISTS leave_types (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        VARCHAR(100) NOT NULL,
  days_allowed INT DEFAULT 21,
  is_paid     BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS leave_requests (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_id        UUID NOT NULL REFERENCES staff(id),
  leave_type_id   UUID NOT NULL REFERENCES leave_types(id),
  start_date      DATE NOT NULL,
  end_date        DATE NOT NULL,
  days_requested  INT NOT NULL,
  reason          TEXT,
  status          leave_status DEFAULT 'Pending',
  approved_by     UUID REFERENCES staff(id),
  approved_at     TIMESTAMPTZ,
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payroll_runs (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  period_month    INT NOT NULL,
  period_year     INT NOT NULL,
  status          VARCHAR(30) DEFAULT 'Draft', -- Draft, Calculated, Verified_HR, Verified_Audit, Approved, Paid
  total_gross     NUMERIC(14,2) DEFAULT 0,
  total_deductions NUMERIC(14,2) DEFAULT 0,
  total_net       NUMERIC(14,2) DEFAULT 0,
  prepared_by     UUID REFERENCES users(id),
  approved_by     UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(period_month, period_year)
);

CREATE TABLE IF NOT EXISTS payroll_items (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  payroll_run_id  UUID NOT NULL REFERENCES payroll_runs(id),
  staff_id        UUID NOT NULL REFERENCES staff(id),
  basic_salary    NUMERIC(14,2),
  gross_salary    NUMERIC(14,2),
  paye_tax        NUMERIC(14,2) DEFAULT 0,
  nssf            NUMERIC(14,2) DEFAULT 0,
  lst             NUMERIC(14,2) DEFAULT 0,
  other_deductions NUMERIC(14,2) DEFAULT 0,
  net_salary      NUMERIC(14,2),
  arrears         NUMERIC(14,2) DEFAULT 0,
  variation_reason TEXT
);

-- ============================================================
-- NOTIFICATIONS & ALERTS
-- ============================================================

CREATE TABLE IF NOT EXISTS system_alerts (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  priority    alert_priority DEFAULT 'info',
  category    VARCHAR(50), -- Clinical, Lab, Pharmacy, System, Finance
  title       VARCHAR(300) NOT NULL,
  message     TEXT,
  entity      VARCHAR(100),
  entity_id   UUID,
  target_role user_role,
  is_read     BOOLEAN DEFAULT FALSE,
  read_by     UUID REFERENCES users(id),
  read_at     TIMESTAMPTZ,
  expires_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INDEXES for performance
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_encounters_doctor      ON encounters(doctor_id);
CREATE INDEX IF NOT EXISTS idx_admissions_patient     ON admissions(patient_id);
CREATE INDEX IF NOT EXISTS idx_admissions_bed         ON admissions(bed_id);
CREATE INDEX IF NOT EXISTS idx_lab_orders_patient     ON lab_orders(patient_id);
CREATE INDEX IF NOT EXISTS idx_bills_patient          ON bills(patient_id);
CREATE INDEX IF NOT EXISTS idx_bills_status           ON bills(status);
CREATE INDEX IF NOT EXISTS idx_appointments_date      ON appointments(appointment_date);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor    ON appointments(doctor_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_patient  ON prescriptions(patient_id);
CREATE INDEX IF NOT EXISTS idx_pharmacy_stock_drug    ON pharmacy_stock(drug_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user        ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity      ON audit_logs(entity, entity_id);
