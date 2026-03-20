import React, { useState } from 'react';
import { FileText, Send, Download, Check, Search, Clock, User } from 'lucide-react';
import { ipdAPI } from '../utils/api';
import api from '../utils/api';
import { useFetch, useAction } from '../hooks/useFetch';
import { Field, Input, Select, Btn, Card, StatCard, PageLoader, toast, StatusBadge, SearchInput } from '../components/UI';

const dischargeAPI = {
  getAdmission:    (id)   => api.get(`/discharge/admissions/${id}`),
  saveSummary:     (id,b) => api.post(`/discharge/admissions/${id}/summary`, b),
  discharge:       (id,b) => api.post(`/discharge/admissions/${id}/discharge`, b),
  sendLabSMS:      (id)   => api.post(`/discharge/sms/lab-results/${id}`),
  sendReminderSMS: ()     => api.post('/discharge/sms/appointment-reminder'),
  pdfUrl:          (id)   => `/api/discharge/admissions/${id}/pdf`,
};

function AdmissionCard({ adm, onSelect }) {
  const days = adm.admitted_at ? Math.ceil((new Date() - new Date(adm.admitted_at)) / (1000*60*60*24)) : 0;
  return (
    <div onClick={() => onSelect(adm)} style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:'14px 18px', cursor:'pointer', transition:'border-color 0.15s' }}
      onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--primary)'}
      onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}>
      <div style={{ display:'flex', alignItems:'center', gap:12 }}>
        <div style={{ width:38, height:38, borderRadius:10, background:'rgba(79,124,255,0.15)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:14, fontWeight:700, color:'var(--primary-light)', flexShrink:0 }}>
          {adm.first_name?.[0]}{adm.last_name?.[0]}
        </div>
        <div style={{ flex:1 }}>
          <div style={{ fontWeight:600, fontSize:13 }}>{adm.title} {adm.first_name} {adm.last_name}</div>
          <div style={{ fontSize:11, color:'var(--text3)', marginTop:2 }}>
            {adm.admission_number} · {adm.ward_name} · Bed {adm.bed_number}
          </div>
        </div>
        <div style={{ textAlign:'right' }}>
          <div style={{ fontSize:12, color:'var(--amber)', fontWeight:600 }}>{days}d stay</div>
          <div style={{ fontSize:10, color:'var(--text3)', marginTop:2 }}>
            Admitted {adm.admitted_at ? new Date(adm.admitted_at).toLocaleDateString('en-GB') : '—'}
          </div>
        </div>
      </div>
    </div>
  );
}

function DischargeSummaryForm({ admissionId, onBack }) {
  const { data: adm, loading } = useFetch(() => dischargeAPI.getAdmission(admissionId), [admissionId]);
  const { execute, loading: saving } = useAction();
  const { execute: discharging, loading: dischLoading } = useAction();

  const [form, setForm] = useState({
    dischargeSummary: '', dischargeType: 'Normal', dischargeCondition: 'Improved',
    followUpDate: '', followUpNotes: '', referringEntity: '', referringDoctor: '',
    sendSmsToPatient: true,
  });
  const [discharged, setDischarged] = useState(false);
  const set = (k, v) => setForm(p => ({...p, [k]: v}));

  if (loading) return <PageLoader message="Loading admission data..."/>;
  if (!adm)    return <div style={{ padding:40, textAlign:'center', color:'var(--text3)' }}>Admission not found</div>;

  const alreadyDischarged = !!adm.discharged_at;

  const saveSummary = () => execute(
    () => dischargeAPI.saveSummary(admissionId, form),
    () => toast.success('Discharge summary saved'),
    e  => toast.error(e)
  );

  const handleDischarge = () => discharging(
    () => dischargeAPI.discharge(admissionId, form),
    (res) => {
      toast.success('Patient discharged successfully');
      if (res.data?.sms?.sent) toast.success('SMS sent to patient');
      setDischarged(true);
    },
    e => toast.error(e)
  );

  const downloadPdf = () => {
    const token = localStorage.getItem('uhi_token');
    fetch(dischargeAPI.pdfUrl(admissionId), { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.blob())
      .then(blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Discharge_${adm.patient_number}_${adm.admission_number}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('Discharge summary PDF downloaded');
      })
      .catch(() => toast.error('Failed to generate PDF'));
  };

  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:20 }}>
        <Btn variant="secondary" onClick={onBack} size="sm">← Back</Btn>
        <div style={{ flex:1 }}>
          <div style={{ fontFamily:'var(--font-head)', fontSize:16, fontWeight:700 }}>
            Discharge Summary — {adm.title} {adm.first_name} {adm.last_name}
          </div>
          <div style={{ fontSize:11, color:'var(--text3)' }}>
            {adm.admission_number} · {adm.ward_name} Bed {adm.bed_number} · Admitted {adm.admitted_at ? new Date(adm.admitted_at).toLocaleDateString('en-GB') : '—'}
          </div>
        </div>
        {(alreadyDischarged || discharged) && (
          <span style={{ fontSize:12, background:'rgba(52,211,153,0.15)', color:'#34d399', borderRadius:99, padding:'4px 14px', fontWeight:700 }}>✓ Discharged</span>
        )}
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginBottom:16 }}>
        {/* Patient info */}
        <Card title="Patient Details" accent="#4f7cff">
          <div style={{ padding:'8px 18px 14px', display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
            {[
              ['Name',        `${adm.title||''} ${adm.first_name} ${adm.last_name}`.trim()],
              ['Patient ID',  adm.patient_number],
              ['Age / Sex',   `${adm.age||'—'}y / ${adm.gender}`],
              ['Blood Group', adm.blood_group || 'Unknown'],
              ['Admission No',adm.admission_number],
              ['Doctor',      adm.doctor_name || '—'],
              ['Ward / Bed',  `${adm.ward_name} · Bed ${adm.bed_number}`],
              ['Phone',       adm.phone || '—'],
            ].map(([k,v]) => (
              <div key={k} style={{ background:'var(--bg3)', borderRadius:7, padding:'8px 10px' }}>
                <div style={{ fontSize:9.5, color:'var(--text3)' }}>{k}</div>
                <div style={{ fontSize:12, fontWeight:600, marginTop:2 }}>{v}</div>
              </div>
            ))}
          </div>
          {/* Allergies */}
          {adm.allergies?.length > 0 && (
            <div style={{ margin:'0 18px 14px', background:'rgba(255,91,122,0.08)', border:'1px solid rgba(255,91,122,0.2)', borderRadius:8, padding:'8px 12px' }}>
              <div style={{ fontSize:10, fontWeight:700, color:'var(--rose)', marginBottom:4 }}>⚠ KNOWN ALLERGIES</div>
              <div style={{ display:'flex', flexWrap:'wrap', gap:5 }}>
                {adm.allergies.map((a,i) => (
                  <span key={i} style={{ fontSize:11, background:'rgba(255,91,122,0.15)', color:'var(--rose)', borderRadius:99, padding:'2px 9px', fontWeight:600 }}>{a.allergen}</span>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Diagnoses */}
        <Card title="Diagnoses on Record" accent="#00d4b4">
          <div style={{ padding:'8px 18px 14px' }}>
            {adm.encounter?.diagnoses?.length ? adm.encounter.diagnoses.map((d, i) => (
              <div key={i} style={{ padding:'9px 12px', background: d.diag_type==='Primary'?'rgba(79,124,255,0.08)':'var(--bg3)', borderRadius:8, marginBottom:8, display:'flex', alignItems:'center', gap:10 }}>
                <span style={{ fontSize:10, background: d.diag_type==='Primary'?'var(--primary)':'var(--surface2)', color: d.diag_type==='Primary'?'#fff':'var(--text3)', borderRadius:4, padding:'2px 8px', fontWeight:700, flexShrink:0 }}>{d.diag_type}</span>
                <span style={{ fontSize:12, flex:1, color:'var(--text)' }}>{d.description}</span>
                {d.icd_code && <span style={{ fontSize:10, color:'var(--teal)', fontFamily:'monospace' }}>{d.icd_code}</span>}
              </div>
            )) : <div style={{ fontSize:12, color:'var(--text3)', padding:'8px 0' }}>No diagnoses recorded for this encounter.</div>}
          </div>
        </Card>
      </div>

      {/* Discharge form */}
      <Card title="Discharge Information" accent="#ffb84d" style={{ marginBottom:16 }}>
        <div style={{ padding:'8px 18px 18px' }}>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:14, marginBottom:14 }}>
            <Field label="Discharge Type">
              <Select value={form.dischargeType} onChange={e => set('dischargeType', e.target.value)} disabled={alreadyDischarged}>
                {['Normal','LAMA','Referral','Deceased','Absconded'].map(t => <option key={t}>{t}</option>)}
              </Select>
            </Field>
            <Field label="Condition at Discharge">
              <Select value={form.dischargeCondition} onChange={e => set('dischargeCondition', e.target.value)} disabled={alreadyDischarged}>
                {['Improved','Unchanged','Deteriorated','Deceased'].map(t => <option key={t}>{t}</option>)}
              </Select>
            </Field>
            <Field label="Follow-up Date">
              <Input type="date" value={form.followUpDate} onChange={e => set('followUpDate', e.target.value)} disabled={alreadyDischarged}/>
            </Field>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:14 }}>
            <Field label="Referring Entity (if applicable)">
              <Input value={form.referringEntity} onChange={e => set('referringEntity', e.target.value)} placeholder="e.g. Mulago National Referral" disabled={alreadyDischarged}/>
            </Field>
            <Field label="Referring Doctor">
              <Input value={form.referringDoctor} onChange={e => set('referringDoctor', e.target.value)} placeholder="Doctor name if referred" disabled={alreadyDischarged}/>
            </Field>
          </div>
          <Field label="Clinical Discharge Summary">
            <textarea rows={6} value={form.dischargeSummary}
              onChange={e => set('dischargeSummary', e.target.value)}
              disabled={alreadyDischarged}
              placeholder="Enter the full clinical summary: reason for admission, investigations performed, treatment given, response to treatment, plan on discharge, follow-up instructions..."
              style={{ width:'100%', background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:8, padding:'10px 12px', color:'var(--text)', fontSize:13, outline:'none', resize:'vertical', boxSizing:'border-box', opacity: alreadyDischarged ? 0.6 : 1 }}/>
          </Field>
          <Field label="Follow-up Instructions / Notes">
            <textarea rows={2} value={form.followUpNotes}
              onChange={e => set('followUpNotes', e.target.value)}
              disabled={alreadyDischarged}
              placeholder="e.g. Return for review in 2 weeks. Bring medication card. Avoid strenuous activity."
              style={{ width:'100%', background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:8, padding:'8px 12px', color:'var(--text)', fontSize:13, outline:'none', resize:'vertical', boxSizing:'border-box', opacity: alreadyDischarged ? 0.6 : 1 }}/>
          </Field>

          {/* SMS toggle */}
          {!alreadyDischarged && (
            <div style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 14px', background:'rgba(0,212,180,0.08)', border:'1px solid rgba(0,212,180,0.2)', borderRadius:8, marginBottom:14 }}>
              <input type="checkbox" id="smsToggle" checked={form.sendSmsToPatient} onChange={e => set('sendSmsToPatient', e.target.checked)}
                style={{ width:16, height:16, cursor:'pointer' }}/>
              <label htmlFor="smsToggle" style={{ fontSize:12, color:'var(--teal)', cursor:'pointer', fontWeight:600 }}>
                📱 Send discharge SMS to patient ({adm.phone || 'no phone on record'})
              </label>
            </div>
          )}

          {/* Action buttons */}
          <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
            {!alreadyDischarged && !discharged && (
              <>
                <Btn variant="secondary" onClick={saveSummary} loading={saving} icon={FileText}>Save Summary</Btn>
                <Btn variant="danger" onClick={handleDischarge} loading={dischLoading} icon={Check}
                  style={{ background:'rgba(52,211,153,0.15)', border:'1px solid rgba(52,211,153,0.3)', color:'#34d399' }}>
                  Confirm Discharge
                </Btn>
              </>
            )}
            <Btn variant="secondary" onClick={downloadPdf} icon={Download}>Download PDF</Btn>
          </div>
        </div>
      </Card>

      {/* Prescriptions on discharge */}
      {adm.encounter?.prescriptions?.length > 0 && (
        <Card title="Medications on Discharge" accent="#a78bfa">
          <div style={{ padding:'8px 18px 14px' }}>
            {adm.encounter.prescriptions.flatMap(rx => rx.items || []).map((item, i) => (
              <div key={i} style={{ display:'grid', gridTemplateColumns:'2fr 1fr 1fr 1fr 2fr', gap:12, padding:'8px 10px', background: i%2===0?'var(--bg3)':'transparent', borderRadius:6, alignItems:'center' }}>
                <div style={{ fontSize:12, fontWeight:600, color:'var(--text)' }}>{item.drug_name}</div>
                <div style={{ fontSize:11, color:'var(--text2)' }}>{item.dose}</div>
                <div style={{ fontSize:11, color:'var(--text2)' }}>{item.frequency}</div>
                <div style={{ fontSize:11, color:'var(--text2)' }}>{item.duration}</div>
                <div style={{ fontSize:11, color:'var(--text3)' }}>{item.instructions}</div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

export default function DischargeSummary() {
  const [selected, setSelected] = useState(null);
  const { data: beds = [], loading } = useFetch(() => ipdAPI.beds({ status: 'occupied' }));
  const bedArr = Array.isArray(beds) ? beds : (beds?.data || []);
  const admissions = bedArr.filter(b => b.admission_id);

  if (selected) return <DischargeSummaryForm admissionId={selected.admission_id} onBack={() => setSelected(null)}/>;

  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12, marginBottom:20 }}>
        <StatCard label="Current Inpatients" value={admissions.length} color="var(--primary)" icon={User}/>
        <StatCard label="Awaiting Discharge" value={admissions.length} color="#ffb84d" icon={Clock}/>
        <StatCard label="Discharged Today"   value={0}                 color="#34d399" icon={Check}/>
      </div>

      <Card title="Active Admissions — Select to Prepare Discharge Summary">
        <div style={{ padding:'8px 18px 18px', display:'flex', flexDirection:'column', gap:10 }}>
          {loading ? (
            <div style={{ textAlign:'center', padding:30, color:'var(--text3)' }}>Loading active admissions...</div>
          ) : admissions.length === 0 ? (
            <div style={{ textAlign:'center', padding:40, color:'var(--text3)' }}>
              <User size={40} color="var(--text3)" style={{ marginBottom:12 }}/>
              <div>No active admissions found</div>
            </div>
          ) : admissions.map(adm => (
            <AdmissionCard key={adm.id} adm={adm} onSelect={setSelected}/>
          ))}
        </div>
      </Card>
    </div>
  );
}
