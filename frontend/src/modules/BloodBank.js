import React, { useState } from 'react';
import { Droplets, Plus, AlertTriangle, User, Calendar, Check } from 'lucide-react';
import { useFetch, useAction } from '../hooks/useFetch';
import { DataTable, StatusBadge, Modal, Field, Input, Select, Btn, Card, StatCard, Tabs, toast, Badge } from '../components/UI';
import api from '../utils/api';

const bloodAPI = {
  summary:    () => api.get('/blood/summary'),
  inventory:  (p) => api.get('/blood/inventory', { params: p }),
  donors:     (p) => api.get('/blood/donors', { params: p }),
  issues:     (p) => api.get('/blood/issues', { params: p }),
  expiring:   () => api.get('/blood/expiring'),
  addDonor:   (b) => api.post('/blood/donors', b),
  addUnit:    (b) => api.post('/blood/inventory', b),
  crossmatch: (b) => api.post('/blood/crossmatch', b),
  issue:      (b) => api.post('/blood/issue', b),
};

const BG_COLORS = {
  'A+':'#4f7cff','A-':'#7da0ff','B+':'#00d4b4','B-':'#00b09a',
  'AB+':'#a78bfa','AB-':'#7c5fc0','O+':'#ff5b7a','O-':'#c0374d',
};

function AddUnitModal({ open, onClose, onSaved }) {
  const [form, setForm] = useState({ bloodGroup:'O+', component:'Whole Blood', collectionDate:'', expiryDate:'', volumeMl:450 });
  const { execute, loading } = useAction();
  const set = (k, v) => setForm(p => ({...p, [k]: v}));

  return (
    <Modal open={open} onClose={onClose} title="Add Blood Unit to Inventory" width={480}
      footer={<><Btn variant="secondary" onClick={onClose}>Cancel</Btn>
        <Btn loading={loading} icon={Plus} onClick={() => execute(
          () => bloodAPI.addUnit(form),
          (r) => { toast.success(r.message); onSaved?.(); onClose(); },
          e => toast.error(e)
        )}>Add Unit</Btn></>}>
      <Field label="Blood Group" required>
        <Select value={form.bloodGroup} onChange={e => set('bloodGroup', e.target.value)}>
          {['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g => <option key={g}>{g}</option>)}
        </Select>
      </Field>
      <Field label="Component" required>
        <Select value={form.component} onChange={e => set('component', e.target.value)}>
          {['Whole Blood','Packed RBCs','Fresh Frozen Plasma','Platelets','Cryoprecipitate'].map(c => <option key={c}>{c}</option>)}
        </Select>
      </Field>
      <Field label="Collection Date"><Input type="date" value={form.collectionDate} onChange={e => set('collectionDate', e.target.value)}/></Field>
      <Field label="Expiry Date" required><Input type="date" value={form.expiryDate} onChange={e => set('expiryDate', e.target.value)}/></Field>
      <Field label="Volume (mL)"><Input type="number" value={form.volumeMl} onChange={e => set('volumeMl', e.target.value)}/></Field>
    </Modal>
  );
}

function AddDonorModal({ open, onClose, onSaved }) {
  const [form, setForm] = useState({ fullName:'', bloodGroup:'O+', phone:'', gender:'Male', dateOfBirth:'' });
  const { execute, loading } = useAction();
  const set = (k, v) => setForm(p => ({...p, [k]: v}));

  return (
    <Modal open={open} onClose={onClose} title="Register Blood Donor" width={440}
      footer={<><Btn variant="secondary" onClick={onClose}>Cancel</Btn>
        <Btn loading={loading} icon={User} onClick={() => execute(
          () => bloodAPI.addDonor(form),
          (r) => { toast.success(r.message); onSaved?.(); onClose(); },
          e => toast.error(e)
        )}>Register Donor</Btn></>}>
      <Field label="Full Name" required><Input value={form.fullName} onChange={e => set('fullName', e.target.value)} placeholder="Donor full name"/></Field>
      <Field label="Blood Group" required>
        <Select value={form.bloodGroup} onChange={e => set('bloodGroup', e.target.value)}>
          {['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g => <option key={g}>{g}</option>)}
        </Select>
      </Field>
      <Field label="Gender"><Select value={form.gender} onChange={e => set('gender', e.target.value)}><option>Male</option><option>Female</option></Select></Field>
      <Field label="Phone"><Input value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="0772-XXX-XXX"/></Field>
      <Field label="Date of Birth"><Input type="date" value={form.dateOfBirth} onChange={e => set('dateOfBirth', e.target.value)}/></Field>
    </Modal>
  );
}

export default function BloodBank() {
  const [tab, setTab]         = useState('stock');
  const [addUnit, setAddUnit] = useState(false);
  const [addDonor, setAddDonor] = useState(false);

  const { data: summary = {}, loading: sumLoading, refetch: refetchSummary } = useFetch(bloodAPI.summary);
  const { data: inventory = [], loading: invLoading, refetch: refetchInv } = useFetch(() => bloodAPI.inventory({ status: 'Available' }));
  const { data: donors = [],    loading: donorLoading } = useFetch(bloodAPI.donors);
  const { data: issues = [],    loading: issueLoading } = useFetch(() => bloodAPI.issues({}));
  const { data: expiring = [] } = useFetch(bloodAPI.expiring);

  const byGroup = summary.byGroup || [];
  const bloodGroups = ['A+','A-','B+','B-','AB+','AB-','O+','O-'];
  const invArr   = Array.isArray(inventory) ? inventory : (inventory?.data || []);
  const donorArr = Array.isArray(donors)    ? donors    : (donors?.data   || []);
  const issueArr = Array.isArray(issues)    ? issues    : (issues?.data   || []);
  const expArr   = Array.isArray(expiring)  ? expiring  : (expiring?.data || []);

  const totalAvailable = byGroup.reduce((s, g) => s + parseInt(g.available || 0), 0);

  const refetchAll = () => { refetchSummary(); refetchInv(); };

  const donorCols = [
    { key:'donor_number', label:'Donor ID', render: v => <span style={{ fontFamily:'monospace', fontSize:11, color:'var(--teal)' }}>{v}</span> },
    { key:'full_name',    label:'Name',     render: (v, r) => <div><div style={{ fontWeight:600, fontSize:12 }}>{v}</div><div style={{ fontSize:10, color:'var(--text3)' }}>{r.phone}</div></div> },
    { key:'blood_group',  label:'Blood Group', render: v => <span style={{ fontFamily:'var(--font-head)', fontSize:14, fontWeight:800, color: BG_COLORS[v] || 'var(--rose)' }}>{v}</span> },
    { key:'gender',       label:'Gender' },
    { key:'last_donation', label:'Last Donation', render: v => v ? new Date(v).toLocaleDateString('en-GB') : 'Never' },
    { key:'total_donations', label:'Donations', render: v => <b style={{ color:'var(--teal)' }}>{v || 0}</b> },
  ];

  const issueCols = [
    { key:'bag_number',    label:'Bag #',   render: v => <span style={{ fontFamily:'monospace', fontSize:11, color:'var(--amber)' }}>{v}</span> },
    { key:'patient_name',  label:'Patient', render:(v,r)=><div><div style={{fontWeight:600,fontSize:12}}>{v}</div><div style={{fontSize:10,color:'var(--text3)'}}>{r.patient_number}</div></div> },
    { key:'blood_group',   label:'Blood Grp', render: v => <span style={{ fontWeight:800, color: BG_COLORS[v]||'var(--rose)' }}>{v}</span> },
    { key:'component',     label:'Component' },
    { key:'issued_at',     label:'Issued', render: v => v ? new Date(v).toLocaleString('en-GB', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' }) : '—' },
    { key:'status',        label:'Status', render: v => <StatusBadge status={v}/> },
  ];

  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <AddUnitModal  open={addUnit}  onClose={() => setAddUnit(false)}  onSaved={refetchAll}/>
      <AddDonorModal open={addDonor} onClose={() => setAddDonor(false)} onSaved={refetchAll}/>

      {/* Stats */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:18 }}>
        <StatCard label="Units Available"    value={totalAvailable}       color="var(--rose)"    icon={Droplets}/>
        <StatCard label="Issued Today"       value={summary.issuedToday||0} color="#ffb84d"     icon={Droplets}/>
        <StatCard label="Expiring (7 days)"  value={expArr.length}        color="#ff5b7a"        icon={AlertTriangle}/>
        <StatCard label="Registered Donors"  value={donorArr.length}      color="var(--primary)" icon={User}/>
      </div>

      {/* Blood group stock grid */}
      <Card title="Blood Stock by Group" style={{ marginBottom:18 }}
        action={<div style={{ display:'flex', gap:8 }}>
          <Btn size="sm" variant="secondary" icon={User}     onClick={() => setAddDonor(true)}>Add Donor</Btn>
          <Btn size="sm"                     icon={Plus}     onClick={() => setAddUnit(true)}>Add Unit</Btn>
        </div>}>
        <div style={{ padding:'8px 18px 16px', display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:10 }}>
          {bloodGroups.map(bg => {
            const grpData = byGroup.filter(g => g.blood_group === bg);
            const avail   = grpData.reduce((s, g) => s + parseInt(g.available||0), 0);
            const xm      = grpData.reduce((s, g) => s + parseInt(g.cross_matched||0), 0);
            const color   = BG_COLORS[bg] || '#4f7cff';
            return (
              <div key={bg} style={{ background:`${color}12`, border:`1px solid ${color}33`, borderRadius:10, padding:'14px 16px' }}>
                <div style={{ fontFamily:'var(--font-head)', fontSize:28, fontWeight:800, color, lineHeight:1, marginBottom:6 }}>{bg}</div>
                <div style={{ fontSize:12, color:'var(--text2)', marginBottom:2 }}>Available: <b style={{ color:'var(--text)', fontSize:15 }}>{avail}</b></div>
                <div style={{ fontSize:11, color:'var(--text3)' }}>Cross-matched: {xm}</div>
                {avail < 3 && <div style={{ fontSize:10, background:'rgba(255,91,122,0.2)', color:'var(--rose)', borderRadius:4, padding:'2px 6px', marginTop:6, fontWeight:700 }}>⚠ LOW STOCK</div>}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Expiring soon alert */}
      {expArr.length > 0 && (
        <div style={{ background:'rgba(255,184,77,0.1)', border:'1px solid rgba(255,184,77,0.3)', borderRadius:10, padding:'12px 18px', marginBottom:14, display:'flex', alignItems:'center', gap:12 }}>
          <AlertTriangle size={18} color="var(--amber)"/>
          <div>
            <div style={{ fontSize:13, fontWeight:600, color:'var(--amber)' }}>{expArr.length} unit(s) expiring within 7 days</div>
            <div style={{ fontSize:12, color:'var(--text2)', marginTop:2 }}>
              {expArr.map(u => `${u.bag_number} (${u.blood_group} — ${u.days_left}d left)`).join('  ·  ')}
            </div>
          </div>
        </div>
      )}

      <Tabs tabs={[
        { id:'stock',   label:'Inventory',      count: invArr.length },
        { id:'donors',  label:'Donors',          count: donorArr.length },
        { id:'issues',  label:'Issue History',   count: issueArr.length },
      ]} active={tab} onChange={setTab}/>

      <div style={{ marginTop:14 }}>
        {tab === 'stock' && (
          <Card>
            <DataTable loading={invLoading} keyField="id" emptyText="No blood units in inventory"
              columns={[
                { key:'bag_number',    label:'Bag #',       render: v => <span style={{ fontFamily:'monospace', fontSize:11, color:'var(--teal)' }}>{v}</span> },
                { key:'blood_group',   label:'Blood Group', render: v => <span style={{ fontFamily:'var(--font-head)', fontSize:16, fontWeight:800, color: BG_COLORS[v]||'var(--rose)' }}>{v}</span> },
                { key:'component',     label:'Component' },
                { key:'volume_ml',     label:'Volume',      render: v => `${v || 450} mL` },
                { key:'collection_date', label:'Collected', render: v => v ? new Date(v).toLocaleDateString('en-GB') : '—' },
                { key:'expiry_date',   label:'Expires',     render: v => {
                  if (!v) return '—';
                  const days = Math.ceil((new Date(v) - new Date()) / (1000*60*60*24));
                  const color = days <= 3 ? 'var(--rose)' : days <= 7 ? 'var(--amber)' : 'var(--text2)';
                  return <span style={{ color, fontWeight: days <= 7 ? 700 : 400 }}>{new Date(v).toLocaleDateString('en-GB')} {days <= 7 ? `(${days}d)` : ''}</span>;
                }},
                { key:'donor_name',    label:'Donor' },
                { key:'status',        label:'Status',      render: v => <StatusBadge status={v}/> },
              ]}
              rows={invArr}/>
          </Card>
        )}
        {tab === 'donors' && (
          <Card><DataTable columns={donorCols} rows={donorArr} loading={donorLoading} keyField="id" emptyText="No donors registered yet"/></Card>
        )}
        {tab === 'issues' && (
          <Card><DataTable columns={issueCols} rows={issueArr} loading={issueLoading} keyField="id" emptyText="No blood issues recorded today"/></Card>
        )}
      </div>
    </div>
  );
}
