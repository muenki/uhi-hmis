-- ============================================================
-- UHI HMIS - Seed Data
-- Uganda Heart Institute
-- ============================================================

-- ============================================================
-- DEPARTMENTS
-- ============================================================
INSERT INTO departments (id, code, name, description, location) VALUES
  ('d1000000-0000-0000-0000-000000000001', 'CARD', 'Cardiology',        'Cardiac care and heart disease management', 'Wing A, Floor 2'),
  ('d1000000-0000-0000-0000-000000000002', 'EMER', 'Emergency',          'Emergency and Casualty Department',         'Ground Floor, Main Block'),
  ('d1000000-0000-0000-0000-000000000003', 'ICU',  'ICU / CCU',          'Intensive Care & Coronary Care Unit',       'Wing B, Floor 2'),
  ('d1000000-0000-0000-0000-000000000004', 'LAB',  'Laboratory',         'Pathology and Clinical Laboratory',         'Wing C, Floor 1'),
  ('d1000000-0000-0000-0000-000000000005', 'RAD',  'Radiology',          'Imaging and Radiology Department',          'Wing C, Ground Floor'),
  ('d1000000-0000-0000-0000-000000000006', 'PHAR', 'Pharmacy',           'Dispensary and Drug Management',            'Ground Floor, Main Block'),
  ('d1000000-0000-0000-0000-000000000007', 'OT',   'Operation Theatre',  'Surgical and Cath Lab Suite',               'Wing A, Floor 3'),
  ('d1000000-0000-0000-0000-000000000008', 'GENM', 'General Medicine',   'General Medical Outpatient Clinic',         'Wing D, Floor 1'),
  ('d1000000-0000-0000-0000-000000000009', 'PEDS', 'Paediatrics',        'Children\'s Ward',                          'Wing E, Floor 1'),
  ('d1000000-0000-0000-0000-000000000010', 'FIN',  'Finance',            'Billing and Revenue Management',            'Admin Block'),
  ('d1000000-0000-0000-0000-000000000011', 'HR',   'Human Resources',    'Staff Management',                          'Admin Block'),
  ('d1000000-0000-0000-0000-000000000012', 'ADMIN','Administration',     'Hospital Administration',                   'Admin Block')
ON CONFLICT (code) DO NOTHING;

-- ============================================================
-- WARDS
-- ============================================================
INSERT INTO wards (id, name, code, department_id, ward_type, total_beds, floor) VALUES
  ('w1000000-0000-0000-0000-000000000001', 'ICU / CCU',         'ICU-CCU', 'd1000000-0000-0000-0000-000000000003', 'ICU',      10, 'Floor 2'),
  ('w1000000-0000-0000-0000-000000000002', 'Cardiology Ward',   'CARD-W',  'd1000000-0000-0000-0000-000000000001', 'General',  20, 'Floor 2'),
  ('w1000000-0000-0000-0000-000000000003', 'General Ward A',    'GEN-A',   'd1000000-0000-0000-0000-000000000008', 'General',  30, 'Floor 1'),
  ('w1000000-0000-0000-0000-000000000004', 'General Ward B',    'GEN-B',   'd1000000-0000-0000-0000-000000000008', 'General',  20, 'Floor 1'),
  ('w1000000-0000-0000-0000-000000000005', 'Private Rooms',     'PRIV',    'd1000000-0000-0000-0000-000000000001', 'Private',  10, 'Floor 3'),
  ('w1000000-0000-0000-0000-000000000006', 'Paediatric Ward',   'PAEDS',   'd1000000-0000-0000-0000-000000000009', 'Paeds',    10, 'Floor 1')
ON CONFLICT (code) DO NOTHING;

-- ============================================================
-- OPERATION THEATRES
-- ============================================================
INSERT INTO operation_theatres (id, name, code, ot_type) VALUES
  ('ot100000-0000-0000-0000-000000000001', 'OT 1 — Cardiac',   'OT-1',   'Cardiac'),
  ('ot100000-0000-0000-0000-000000000002', 'OT 2 — General',   'OT-2',   'General'),
  ('ot100000-0000-0000-0000-000000000003', 'Catheterization Lab', 'CATH', 'Cath Lab'),
  ('ot100000-0000-0000-0000-000000000004', 'Emergency OT',     'OT-EM',  'Emergency')
ON CONFLICT (code) DO NOTHING;

-- ============================================================
-- TARIFF PLANS
-- ============================================================
INSERT INTO tariff_plans (id, name, payer_type, discount_pct) VALUES
  ('tp100000-0000-0000-0000-000000000001', 'General / Self-Pay',   'Self',        0),
  ('tp100000-0000-0000-0000-000000000002', 'UAP Insurance',        'Insurance',   10),
  ('tp100000-0000-0000-0000-000000000003', 'NHIF',                 'NHIF',        20),
  ('tp100000-0000-0000-0000-000000000004', 'Ministry of Health',   'MoH',         100),
  ('tp100000-0000-0000-0000-000000000005', 'Corporate (Standard)', 'Corporate',   15)
ON CONFLICT DO NOTHING;

-- ============================================================
-- INSURANCE COMPANIES
-- ============================================================
INSERT INTO insurance_companies (code, name, tariff_id) VALUES
  ('UAP',    'UAP Insurance Uganda',        'tp100000-0000-0000-0000-000000000002'),
  ('JUBILEE','Jubilee Insurance Uganda',    'tp100000-0000-0000-0000-000000000002'),
  ('LIBERTY','Liberty Health Uganda',       'tp100000-0000-0000-0000-000000000002'),
  ('ICEA',   'ICEA Lion Insurance',         'tp100000-0000-0000-0000-000000000002'),
  ('NHIF',   'National Health Insurance Fund','tp100000-0000-0000-0000-000000000003')
ON CONFLICT (code) DO NOTHING;

-- ============================================================
-- SERVICE CATALOG
-- ============================================================
INSERT INTO service_catalog (code, name, category, department_id, base_price) VALUES
  ('CONS-CARD',  'Cardiology Consultation',       'Consultation', 'd1000000-0000-0000-0000-000000000001', 60000),
  ('CONS-GEN',   'General Consultation',          'Consultation', 'd1000000-0000-0000-0000-000000000008', 40000),
  ('CONS-EM',    'Emergency Consultation',        'Consultation', 'd1000000-0000-0000-0000-000000000002', 80000),
  ('LAB-FBC',    'Full Blood Count (FBC/CBC)',     'Laboratory',   'd1000000-0000-0000-0000-000000000004', 35000),
  ('LAB-RFT',    'Renal Function Tests',           'Laboratory',   'd1000000-0000-0000-0000-000000000004', 55000),
  ('LAB-LFT',    'Liver Function Tests',           'Laboratory',   'd1000000-0000-0000-0000-000000000004', 55000),
  ('LAB-TROP',   'Troponin I (Cardiac)',           'Laboratory',   'd1000000-0000-0000-0000-000000000004', 85000),
  ('LAB-LIPID',  'Lipid Profile',                  'Laboratory',   'd1000000-0000-0000-0000-000000000004', 65000),
  ('LAB-HBA1C',  'HbA1c',                          'Laboratory',   'd1000000-0000-0000-0000-000000000004', 70000),
  ('RAD-CXR',    'Chest X-Ray',                    'Radiology',    'd1000000-0000-0000-0000-000000000005', 80000),
  ('RAD-ECG',    'ECG (12-lead)',                   'Radiology',    'd1000000-0000-0000-0000-000000000005', 45000),
  ('RAD-ECHO',   'Echocardiogram',                  'Radiology',    'd1000000-0000-0000-0000-000000000005', 250000),
  ('RAD-CT',     'CT Scan (Chest)',                 'Radiology',    'd1000000-0000-0000-0000-000000000005', 600000),
  ('RAD-MRI',    'MRI Scan',                        'Radiology',    'd1000000-0000-0000-0000-000000000005', 900000),
  ('RAD-ANGIO',  'Coronary Angiogram',              'Procedure',    'd1000000-0000-0000-0000-000000000007', 2500000),
  ('OT-CABG',    'CABG (Coronary Artery Bypass)',  'Surgery',      'd1000000-0000-0000-0000-000000000007', 18000000),
  ('OT-AVR',     'Aortic Valve Replacement',        'Surgery',      'd1000000-0000-0000-0000-000000000007', 15000000),
  ('OT-PCI',     'Percutaneous Coronary Intervention','Surgery',   'd1000000-0000-0000-0000-000000000007', 8000000),
  ('OT-PM',      'Pacemaker Implant',               'Surgery',      'd1000000-0000-0000-0000-000000000007', 12000000),
  ('IPD-BED-GEN','Ward Bed (General) per day',     'Admission',    NULL,                                    80000),
  ('IPD-BED-ICU','ICU Bed per day',                'Admission',    NULL,                                    400000),
  ('IPD-BED-PVT','Private Room per day',           'Admission',    NULL,                                    200000)
ON CONFLICT (code) DO NOTHING;

-- ============================================================
-- ICD-10 CODES (Cardiac focus for UHI)
-- ============================================================
INSERT INTO icd_codes (code, description, category) VALUES
  ('I10',   'Essential (primary) hypertension',                     'Cardiovascular'),
  ('I11.0', 'Hypertensive heart disease with heart failure',        'Cardiovascular'),
  ('I20.0', 'Unstable angina',                                      'Cardiovascular'),
  ('I21.0', 'ST elevation myocardial infarction (STEMI)',           'Cardiovascular'),
  ('I21.4', 'Non-ST elevation myocardial infarction (NSTEMI)',      'Cardiovascular'),
  ('I25.1', 'Atherosclerotic heart disease',                        'Cardiovascular'),
  ('I34.0', 'Mitral valve regurgitation',                           'Cardiovascular'),
  ('I35.0', 'Aortic valve stenosis',                                'Cardiovascular'),
  ('I42.0', 'Dilated cardiomyopathy',                               'Cardiovascular'),
  ('I48.0', 'Paroxysmal atrial fibrillation',                       'Cardiovascular'),
  ('I50.0', 'Congestive heart failure',                             'Cardiovascular'),
  ('I63.9', 'Cerebral infarction, unspecified',                     'Neurological'),
  ('E11.9', 'Type 2 diabetes mellitus without complications',       'Endocrine'),
  ('J18.9', 'Pneumonia, unspecified',                               'Respiratory'),
  ('N18.9', 'Chronic kidney disease, unspecified',                  'Renal')
ON CONFLICT (code) DO NOTHING;

-- ============================================================
-- LEAVE TYPES
-- ============================================================
INSERT INTO leave_types (name, days_allowed, is_paid) VALUES
  ('Annual Leave',      21, TRUE),
  ('Sick Leave',        10, TRUE),
  ('Maternity Leave',   60, TRUE),
  ('Paternity Leave',    4, TRUE),
  ('Study Leave',       14, TRUE),
  ('Emergency Leave',    3, TRUE),
  ('Unpaid Leave',       0, FALSE)
ON CONFLICT DO NOTHING;

-- ============================================================
-- STAFF  (password for all demo users: UHI@2025!)
-- bcrypt hash of 'UHI@2025!'
-- ============================================================
INSERT INTO staff (id, staff_number, title, first_name, last_name, gender, phone, email, department_id, designation, specialization, term_of_employment, date_first_appointment, basic_salary) VALUES
  ('sf100000-0000-0000-0000-000000000001','UHI-DR-001','Dr.','Emmanuel','Rutabaha',    'Male',  '0772100001','e.rutabaha@uhi.go.ug',   'd1000000-0000-0000-0000-000000000001','Consultant Cardiologist',    'Interventional Cardiology','Permanent','2018-01-15',8500000),
  ('sf100000-0000-0000-0000-000000000002','UHI-DR-002','Dr.','Moses',    'Nabbaaale',  'Male',  '0772100002','m.nabbaaale@uhi.go.ug',  'd1000000-0000-0000-0000-000000000002','Emergency Physician',        'Emergency Medicine',       'Permanent','2019-03-01',7200000),
  ('sf100000-0000-0000-0000-000000000003','UHI-DR-003','Dr.','Peter',    'Sebatta',    'Male',  '0772100003','p.sebatta@uhi.go.ug',    'd1000000-0000-0000-0000-000000000007','Cardiothoracic Surgeon',     'Cardiac Surgery',          'Permanent','2016-06-01',9500000),
  ('sf100000-0000-0000-0000-000000000004','UHI-DR-004','Dr.','Sylvia',   'Nakanwagi',  'Female','0772100004','s.nakanwagi@uhi.go.ug',  'd1000000-0000-0000-0000-000000000008','Consultant Physician',       'Internal Medicine',        'Permanent','2020-01-10',7000000),
  ('sf100000-0000-0000-0000-000000000005','UHI-NR-001','Sr.','Flavia',   'Namuli',     'Female','0782100005','f.namuli@uhi.go.ug',     'd1000000-0000-0000-0000-000000000003','Senior Nursing Officer',     'Critical Care Nursing',    'Permanent','2017-04-01',2400000),
  ('sf100000-0000-0000-0000-000000000006','UHI-AD-001','Mr.','Ronald',   'Kwikiriza',  'Male',  '0701100006','r.kwikiriza@uhi.go.ug',  'd1000000-0000-0000-0000-000000000010','Revenue Manager',            'Healthcare Finance',       'Permanent','2019-07-01',3100000),
  ('sf100000-0000-0000-0000-000000000007','UHI-AD-002','Mr.','Patrick',  'Barungi',    'Male',  '0701100007','p.barungi@uhi.go.ug',    'd1000000-0000-0000-0000-000000000011','HR Officer',                 'Human Resources',          'Permanent','2021-02-01',2600000),
  ('sf100000-0000-0000-0000-000000000008','UHI-NR-002','Sr.','Aisha',    'Madina',     'Female','0782100008','a.madina@uhi.go.ug',     'd1000000-0000-0000-0000-000000000001','Nursing Officer',            'Cardiac Nursing',          'Contract','2022-05-01', 1800000)
ON CONFLICT (staff_number) DO NOTHING;

-- Users (bcrypt hash of 'UHI@2025!')
INSERT INTO users (id, staff_id, username, password_hash, role) VALUES
  ('u1000000-0000-0000-0000-000000000001','sf100000-0000-0000-0000-000000000001','dr.rutabaha',  '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj2n4TU1Mm0q','doctor'),
  ('u1000000-0000-0000-0000-000000000002','sf100000-0000-0000-0000-000000000002','dr.nabbaaale', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj2n4TU1Mm0q','doctor'),
  ('u1000000-0000-0000-0000-000000000003','sf100000-0000-0000-0000-000000000003','dr.sebatta',   '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj2n4TU1Mm0q','doctor'),
  ('u1000000-0000-0000-0000-000000000004','sf100000-0000-0000-0000-000000000004','dr.nakanwagi', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj2n4TU1Mm0q','doctor'),
  ('u1000000-0000-0000-0000-000000000005','sf100000-0000-0000-0000-000000000005','sr.namuli',    '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj2n4TU1Mm0q','nurse'),
  ('u1000000-0000-0000-0000-000000000006','sf100000-0000-0000-0000-000000000006','mr.kwikiriza', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj2n4TU1Mm0q','finance'),
  ('u1000000-0000-0000-0000-000000000007','sf100000-0000-0000-0000-000000000007','mr.barungi',   '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj2n4TU1Mm0q','hr'),
  ('u1000000-0000-0000-0000-000000000008',NULL,                                  'admin',        '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj2n4TU1Mm0q','admin')
ON CONFLICT (username) DO NOTHING;

-- ============================================================
-- SAMPLE PATIENTS
-- ============================================================
INSERT INTO patients (id, patient_number, first_name, last_name, date_of_birth, gender, national_id, phone, religion, district, blood_group, created_by) VALUES
  ('pt100000-0000-0000-0000-000000000001','UHI/2025/00142','Amelia',  'Nakato',    '1991-05-12','Female','CM90123456ABCD','0772445123','Christian','Kampala',    'O+','u1000000-0000-0000-0000-000000000008'),
  ('pt100000-0000-0000-0000-000000000002','UHI/2025/00141','James',   'Okello',    '1973-09-04','Male',  'CM68234567EFGH','0701884772','Christian','Wakiso',     'A+','u1000000-0000-0000-0000-000000000008'),
  ('pt100000-0000-0000-0000-000000000003','UHI/2025/00140','Grace',   'Namuli',    '1997-03-22','Female','CM97567890IJKL','0782331009','Muslim',   'Mukono',     'B+','u1000000-0000-0000-0000-000000000008'),
  ('pt100000-0000-0000-0000-000000000004','UHI/2025/00139','Robert',  'Ssali',     '1964-11-30','Male',  'CM64890123MNOP','0756112445','Christian','Jinja',      'AB-','u1000000-0000-0000-0000-000000000008'),
  ('pt100000-0000-0000-0000-000000000005','UHI/2025/00138','Fatima',  'Hassan',    '1980-07-15','Female','CM80234567QRST','0714663218','Muslim',   'Kampala',    'O-','u1000000-0000-0000-0000-000000000008'),
  ('pt100000-0000-0000-0000-000000000006','UHI/2025/00137','Peter',   'Wanyama',   '1987-02-28','Male',  'CM87456789UVWX','0788901334','Christian','Mbale',      'A-','u1000000-0000-0000-0000-000000000008')
ON CONFLICT (patient_number) DO NOTHING;

-- Patient Allergies
INSERT INTO patient_allergies (patient_id, allergen, type, severity, reaction) VALUES
  ('pt100000-0000-0000-0000-000000000001', 'Penicillin',   'Drug',  'Severe',   'Anaphylaxis'),
  ('pt100000-0000-0000-0000-000000000001', 'Sulfonamides', 'Drug',  'Moderate', 'Rash and urticaria'),
  ('pt100000-0000-0000-0000-000000000002', 'Aspirin',      'Drug',  'Mild',     'GI upset')
ON CONFLICT DO NOTHING;
