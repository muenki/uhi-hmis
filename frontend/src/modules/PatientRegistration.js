import React, { useState, useCallback } from 'react';
import { UserPlus, Eye, Edit, ChevronRight } from 'lucide-react';
import { patientsAPI, refAPI } from '../utils/api';
import { usePaginatedFetch, useFetch, useAction } from '../hooks/useFetch';
import { DataTable, Pagination, SearchInput, StatusBadge, Modal, Field, Input, Select, Btn, Avatar, Card, Tabs, toast } from '../components/UI';

const GENDERS = ['Male','Female','Other'];
const RELIGIONS = ['Christian','Muslim','Hindu','Other'];
const MARITAL = ['Single','Married','Widowed','Divorced'];
const BLOOD_GROUPS = ['A+','A-','B+','B-','AB+','AB-','O+','O-'];

function NewPatientModal({ open, onClose, onSaved }) {
  const { data: doctors } = useFetch(refAPI.doctors);
  const { execute, loading } = useAction();
  const [form, setForm] = useState({
    firstName:'', lastName:'', gender:'Male', phone:'', nationalId:'',
    dateOfBirth:'', religion:'', maritalStatus:'', district:'',
    bloodGroup:'', email:'', encounterType:'OPD', departmentId:'',
    sponsorType:'Self-Pay',
    kinName:'', kinRelationship:'Spouse', kinPhone:'',
  });

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleSave = () => execute(
    () => patientsAPI.create(form),
    (res) => { toast.success(`Patient ${res.data?.patient_number} registered!`); onSaved?.(); onClose(); },
    (err) => toast.error(err)
  );

  return (
    <Modal open={open} onClose={onClose} title="Register New Patient" width={760}
      footer={<><Btn variant="secondary" onClick={onClose}>Cancel</Btn><Btn loading={loading} onClick={handleSave} icon={UserPlus}>Register Patient</Btn></>}>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
        <div>
          <div style={{ fontSize:12, fontWeight:700, color:'var(--primary-light)', marginBottom:12, textTransform:'uppercase', letterSpacing:'0.08em' }}>Personal Information</div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            <div style={{ gridColumn:'span 2' }}><Field label="First Name" required><Input value={form.firstName} onChange={e=>set('firstName',e.target.value)} placeholder="First name"/></Field></div>
            <div style={{ gridColumn:'span 2' }}><Field label="Last Name" required><Input value={form.lastName} onChange={e=>set('lastName',e.target.value)} placeholder="Last name"/></Field></div>
            <Field label="Gender" required><Select value={form.gender} onChange={e=>set('gender',e.target.value)}>{GENDERS.map(g=><option key={g}>{g}</option>)}</Select></Field>
            <Field label="Date of Birth"><Input type="date" value={form.dateOfBirth} onChange={e=>set('dateOfBirth',e.target.value)}/></Field>
            <div style={{ gridColumn:'span 2' }}><Field label="National ID"><Input value={form.nationalId} onChange={e=>set('nationalId',e.target.value)} placeholder="CM90123456ABCD"/></Field></div>
            <div style={{ gridColumn:'span 2' }}><Field label="Phone" required><Input value={form.phone} onChange={e=>set('phone',e.target.value)} placeholder="0772-XXX-XXX"/></Field></div>
            <Field label="Religion"><Select value={form.religion} onChange={e=>set('religion',e.target.value)}><option value="">Select</option>{RELIGIONS.map(r=><option key={r}>{r}</option>)}</Select></Field>
            <Field label="Blood Group"><Select value={form.bloodGroup} onChange={e=>set('bloodGroup',e.target.value)}><option value="">Unknown</option>{BLOOD_GROUPS.map(b=><option key={b}>{b}</option>)}</Select></Field>
            <div style={{ gridColumn:'span 2' }}><Field label="District"><Input value={form.district} onChange={e=>set('district',e.target.value)} placeholder="e.g. Kampala"/></Field></div>
          </div>
        </div>
        <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
          <div>
            <div style={{ fontSize:12, fontWeight:700, color:'var(--teal)', marginBottom:12, textTransform:'uppercase', letterSpacing:'0.08em' }}>Next of Kin</div>
            <Field label="Kin Full Name"><Input value={form.kinName} onChange={e=>set('kinName',e.target.value)} placeholder="Full name"/></Field>
            <Field label="Relationship"><Select value={form.kinRelationship} onChange={e=>set('kinRelationship',e.target.value)}>{['Spouse','Parent','Sibling','Child','Other'].map(r=><option key={r}>{r}</option>)}</Select></Field>
            <Field label="Phone"><Input value={form.kinPhone} onChange={e=>set('kinPhone',e.target.value)} placeholder="0700-XXX-XXX"/></Field>
          </div>
          <div>
            <div style={{ fontSize:12, fontWeight:700, color:'var(--amber)', marginBottom:12, textTransform:'uppercase', letterSpacing:'0.08em' }}>Visit Information</div>
            <Field label="Encounter Type"><Select value={form.encounterType} onChange={e=>set('encounterType',e.target.value)}>{['OPD','Emergency','Referral'].map(t=><option key={t}>{t}</option>)}</Select></Field>
            <Field label="Sponsor / Payer"><Select value={form.sponsorType} onChange={e=>set('sponsorType',e.target.value)}>{['Self-Pay','UAP Insurance','NHIF','Ministry of Health','Corporate (Stanbic)','Corporate (Other)'].map(s=><option key={s}>{s}</option>)}</Select></Field>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default function PatientRegistration() {
  const [search, setSearch]   = useState('');
  const [modal, setModal]     = useState(false);
  const [selected, setSelected] = useState(null);
  const { items, total, page, pages, loading, load } = usePaginatedFetch(
    patientsAPI.list, { search, limit: 20 }
  );

  const { data: patient } = useFetch(
    useCallback(() => selected ? patientsAPI.get(selected.id) : Promise.resolve({ data: { data: null } }), [selected?.id])
  );

  const columns = [
    { key:'patient_number', label:'Patient ID', width:130, render: v => <span style={{ fontFamily:'monospace', fontSize:12, color:'var(--primary-light)' }}>{v}</span> },
    { key:'first_name', label:'Name', render: (v,r) => (
      <div style={{ display:'flex', alignItems:'center', gap:8 }}>
        <Avatar name={`${r.first_name} ${r.last_name}`} size={28}/>
        <span style={{ fontWeight:500 }}>{r.first_name} {r.last_name}</span>
      </div>
    )},
    { key:'age', label:'Age/Sex', render: (v,r) => `${v||'—'}y / ${r.gender?.[0]||'—'}` },
    { key:'phone', label:'Phone' },
    { key:'district', label:'District' },
    { key:'blood_group', label:'Blood Grp', render: v => v ? <span style={{ fontWeight:700, color:'var(--rose)' }}>{v}</span> : '—' },
    { key:'status', label:'Status', render: v => <StatusBadge status={v}/> },
    { key:'created_at', label:'Reg. Date', render: v => v ? new Date(v).toLocaleDateString('en-GB') : '—' },
  ];

  if (selected && patient) return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:20 }}>
        <Btn variant="secondary" icon={ChevronRight} onClick={() => setSelected(null)} style={{ transform:'scaleX(-1)' }}>Back</Btn>
        <Avatar name={`${patient.first_name} ${patient.last_name}`} size={38}/>
        <div>
          <div style={{ fontFamily:'var(--font-head)', fontSize:16, fontWeight:700 }}>{patient.title} {patient.first_name} {patient.last_name}</div>
          <div style={{ fontSize:11, color:'var(--text3)' }}>{patient.patient_number} · Registered {patient.created_at ? new Date(patient.created_at).toLocaleDateString('en-GB') : ''}</div>
        </div>
        <StatusBadge status={patient.status}/>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
        <Card title="Personal Details">
          <div style={{ padding:'4px 18px 14px', display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
            {[['Patient ID', patient.patient_number],['Gender', patient.gender],['Age', patient.age ? `${patient.age} years` : '—'],['National ID', patient.national_id||'—'],['Phone', patient.phone],['Blood Group', patient.blood_group||'Unknown'],['Religion', patient.religion||'—'],['District', patient.district||'—']].map(([k,v]) => (
              <div key={k} style={{ background:'var(--bg3)', borderRadius:8, padding:'10px 12px' }}>
                <div style={{ fontSize:10, color:'var(--text3)', marginBottom:2 }}>{k}</div>
                <div style={{ fontSize:12, fontWeight:600 }}>{v}</div>
              </div>
            ))}
          </div>
        </Card>

        <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
          <Card title="Next of Kin">
            <div style={{ padding:'4px 18px 14px' }}>
              {patient.kin?.length ? patient.kin.map((k,i) => (
                <div key={i} style={{ padding:'8px 0', borderBottom: i<patient.kin.length-1?'1px solid var(--border)':'' }}>
                  <div style={{ fontWeight:600, fontSize:13 }}>{k.kin_name}</div>
                  <div style={{ fontSize:11, color:'var(--text3)' }}>{k.relationship} · {k.phone}</div>
                </div>
              )) : <div style={{ fontSize:12, color:'var(--text3)', padding:'8px 0' }}>No next of kin on record</div>}
            </div>
          </Card>
          <Card title="Known Allergies">
            <div style={{ padding:'4px 18px 14px' }}>
              {patient.allergies?.length ? patient.allergies.map((a,i) => (
                <div key={i} style={{ display:'flex', alignItems:'center', gap:8, padding:'6px 0' }}>
                  <span style={{ background:'rgba(255,91,122,0.15)', color:'var(--rose)', borderRadius:99, padding:'2px 10px', fontSize:12, fontWeight:600 }}>{a.allergen}</span>
                  <span style={{ fontSize:11, color:'var(--text3)' }}>{a.severity} · {a.reaction}</span>
                </div>
              )) : <div style={{ fontSize:12, color:'var(--text3)', padding:'8px 0' }}>No known allergies</div>}
            </div>
          </Card>
        </div>

        <Card title="Recent Encounters" style={{ gridColumn:'span 2' }}>
          <div style={{ padding:'4px 18px 14px' }}>
            {patient.recentEncounters?.length ? patient.recentEncounters.map((e,i) => (
              <div key={i} style={{ display:'flex', alignItems:'center', gap:12, padding:'9px 0', borderBottom:i<patient.recentEncounters.length-1?'1px solid var(--border)':'' }}>
                <StatusBadge status={e.encounter_type}/>
                <span style={{ fontFamily:'monospace', fontSize:11, color:'var(--text3)' }}>{e.encounter_number}</span>
                <span style={{ flex:1, fontSize:12 }}>{e.dept_name} — {e.doctor_name}</span>
                <span style={{ fontSize:11, color:'var(--text3)' }}>{e.encounter_date ? new Date(e.encounter_date).toLocaleDateString('en-GB') : ''}</span>
                <StatusBadge status={e.status}/>
              </div>
            )) : <div style={{ fontSize:12, color:'var(--text3)', padding:'8px 0' }}>No encounters yet</div>}
          </div>
        </Card>
      </div>
    </div>
  );

  return (
    <div style={{ height:'100%', display:'flex', flexDirection:'column', padding:20 }}>
      <NewPatientModal open={modal} onClose={() => setModal(false)} onSaved={() => load(1)}/>
      <div style={{ display:'flex', gap:12, marginBottom:16, alignItems:'center' }}>
        <SearchInput value={search} onChange={v => { setSearch(v); load(1, { search: v }); }} placeholder="Search by name, ID, phone, NID..." style={{ maxWidth:340 }}/>
        <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:8, padding:'7px 14px', fontSize:12, color:'var(--text2)' }}>
          Total: <b style={{ color:'var(--text)' }}>{total}</b>
        </div>
        <Btn icon={UserPlus} onClick={() => setModal(true)} style={{ marginLeft:'auto' }}>New Patient</Btn>
      </div>
      <Card style={{ flex:1, overflow:'hidden', display:'flex', flexDirection:'column' }}>
        <div style={{ flex:1, overflowY:'auto' }}>
          <DataTable columns={columns} rows={items} loading={loading} onRow={r => setSelected(r)} keyField="id" emptyText="No patients found"/>
        </div>
        <Pagination page={page} pages={pages} total={total} limit={20} onPage={p => load(p)}/>
      </Card>
    </div>
  );
}
