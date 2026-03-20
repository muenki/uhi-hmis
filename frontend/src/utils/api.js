import axios from 'axios';

const BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: BASE,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Request interceptor: attach token ──────────────────────
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('uhi_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (err) => Promise.reject(err)
);

// ── Response interceptor: auto-refresh on 401 ─────────────
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token)));
  failedQueue = [];
};

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;

    if (err.response?.status === 401 && !original._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => { original.headers.Authorization = `Bearer ${token}`; return api(original); })
          .catch((e) => Promise.reject(e));
      }

      original._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = localStorage.getItem('uhi_refresh');
        if (!refreshToken) throw new Error('No refresh token');

        const { data } = await axios.post(`${BASE}/auth/refresh`, { refreshToken });
        const newToken = data.data.token;
        localStorage.setItem('uhi_token', newToken);
        api.defaults.headers.common.Authorization = `Bearer ${newToken}`;
        processQueue(null, newToken);
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        localStorage.removeItem('uhi_token');
        localStorage.removeItem('uhi_refresh');
        localStorage.removeItem('uhi_user');
        window.location.href = '/login';
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(err);
  }
);

// ── Typed API helpers ──────────────────────────────────────

export const authAPI = {
  login:          (creds)    => api.post('/auth/login', creds),
  logout:         ()         => api.post('/auth/logout'),
  me:             ()         => api.get('/auth/me'),
  changePassword: (body)     => api.post('/auth/change-password', body),
};

export const patientsAPI = {
  list:           (params)   => api.get('/patients', { params }),
  get:            (id)       => api.get(`/patients/${id}`),
  create:         (body)     => api.post('/patients', body),
  update:         (id, body) => api.put(`/patients/${id}`, body),
  addAllergy:     (id, body) => api.post(`/patients/${id}/allergies`, body),
  getVitals:      (id)       => api.get(`/patients/${id}/vitals`),
};

export const encountersAPI = {
  listAppointments:   (params)       => api.get('/encounters/appointments', { params }),
  createAppointment:  (body)         => api.post('/encounters/appointments', body),
  updateApptStatus:   (id, status)   => api.patch(`/encounters/appointments/${id}/status`, { status }),
  list:               (params)       => api.get('/encounters', { params }),
  create:             (body)         => api.post('/encounters', body),
  get:                (id)           => api.get(`/encounters/${id}`),
  update:             (id, body)     => api.put(`/encounters/${id}`, body),
  addVitals:          (id, body)     => api.post(`/encounters/${id}/vitals`, body),
  addDiagnosis:       (id, body)     => api.post(`/encounters/${id}/diagnoses`, body),
  addNote:            (id, body)     => api.post(`/encounters/${id}/notes`, body),
  addPrescription:    (id, body)     => api.post(`/encounters/${id}/prescriptions`, body),
};

export const billingAPI = {
  listBills:       (params)   => api.get('/billing/bills', { params }),
  getBill:         (id)       => api.get(`/billing/bills/${id}`),
  createBill:      (body)     => api.post('/billing/bills', body),
  recordPayment:   (id, body) => api.post(`/billing/bills/${id}/pay`, body),
  dashboard:       ()         => api.get('/billing/dashboard'),
  services:        (params)   => api.get('/billing/services', { params }),
  tariffs:         ()         => api.get('/billing/tariffs'),
};

export const labAPI = {
  tests:       (params)          => api.get('/lab/tests', { params }),
  orders:      (params)          => api.get('/lab/orders', { params }),
  createOrder: (body)            => api.post('/lab/orders', body),
  enterResult: (itemId, body)    => api.patch(`/lab/items/${itemId}/result`, body),
  dashboard:   ()                => api.get('/lab/dashboard'),
};

export const pharmacyAPI = {
  drugs:        (params)   => api.get('/pharmacy/drugs', { params }),
  stock:        ()         => api.get('/pharmacy/stock'),
  prescriptions:(params)   => api.get('/pharmacy/prescriptions', { params }),
  dispense:     (rxId)     => api.patch(`/pharmacy/prescriptions/${rxId}/dispense`),
};

export const ipdAPI = {
  wards:    ()         => api.get('/ipd/wards'),
  beds:     (params)   => api.get('/ipd/beds', { params }),
  admit:    (body)     => api.post('/ipd/admit', body),
  discharge:(id, body) => api.post(`/ipd/admissions/${id}/discharge`, body),
};

export const otAPI = {
  schedule:        (params)       => api.get('/ot/schedule', { params }),
  createCase:      (body)         => api.post('/ot/schedule', body),
  updateStatus:    (id, body)     => api.patch(`/ot/schedule/${id}/status`, body),
  theatres:        ()             => api.get('/ot/theatres'),
};

export const hrAPI = {
  staff:        (params)   => api.get('/hr/staff', { params }),
  getStaff:     (id)       => api.get(`/hr/staff/${id}`),
  leave:        (params)   => api.get('/hr/leave', { params }),
  applyLeave:   (body)     => api.post('/hr/leave', body),
  approveLeave: (id, body) => api.patch(`/hr/leave/${id}/approve`, body),
};

export const inventoryAPI = {
  items:    (params) => api.get('/inventory/items', { params }),
  pos:      ()       => api.get('/inventory/purchase-orders'),
};

export const reportsAPI = {
  dashboard:  () => api.get('/reports/dashboard'),
  opdSummary: (params) => api.get('/reports/opd-summary', { params }),
};

export const refAPI = {
  departments: () => api.get('/departments'),
  doctors:     () => api.get('/staff/doctors'),
  icdCodes:    (search) => api.get('/icd-codes', { params: { search } }),
};

export default api;
