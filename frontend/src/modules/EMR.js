import React, { useState } from 'react';
import { Search, FileText, Plus, ChevronRight, Activity, Pill, FlaskConical, AlertTriangle } from 'lucide-react';

const PATIENTS_EMR = [
  { id:'UHI/2025/00142', name:'Amelia Nakato', age:34, gender:'F', dept:'Cardiology', doctor:'Dr. Rutabaha', lastVisit:'20 Mar 2025', diagnosis:'Hypertensive Heart Disease', status:'OPD' },
  { id:'UHI/2025/00141', name:'James Okello', age:52, gender:'M', dept:'Emergency', doctor:'Dr. Nabbaaale', lastVisit:'20 Mar 2025', diagnosis:'Acute Chest Pain (Under Investigation)', status:'Emergency' },
  { id:'IPD/2025/00045', name:'Grace Namuli', age:28, gender:'F', dept:'ICU', doctor:'Dr. Rutabaha', lastVisit:'19 Mar 2025', diagnosis:'Post-CABG Recovery', status:'IPD' },
];

const VITALS = { bp:'138/88', pulse:76, temp:'37.1°C', rr:16, spo2:'98%', weight:'68 kg', height:'162 cm' };

const Tab = ({ label, active, onClick }) => (
  <button onClick={onClick} style={{ padding:'8px 16px', border:'none', borderBottom: active?'2px solid var(--primary)':'2px solid transparent', background:'transparent', color: active?'var(--primary-light)':'var(--text2)', fontSize:12, fontWeight: active?600:400, cursor:'pointer', transition:'all 0.15s', whiteSpace:'nowrap' }}>
    {label}
  </button>
);

function EMRDetail({ patient, onBack }) {
  const [tab, setTab] = useState('vitals');
  const tabs = ['vitals','complaints','diagnosis','prescriptions','investigations','notes'];

  return (
    <div style={{ height:'100%', display:'flex', flexDirection:'column' }}>
      {/* Patient header */}
      <div style={{ padding:'14px 20px', background:'var(--surface)', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', gap:14 }}>
        <button onClick={onBack} style={{ background:'var(--bg3)', border:'1px solid var(--border)', borderRadius:7, padding:'5px 10px', color:'var(--text2)', fontSize:12, display:'flex', alignItems:'center', gap:4 }}>
          <ChevronRight size={13} style={{ transform:'rotate(180deg)' }}/> Back
        </button>
        <div style={{ width:38, height:38, borderRadius:10, background:'linear-gradient(135deg,#4f7cff,#a78bfa)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, fontWeight:700 }}>
          {patient.name.split(' ').map(n=>n[0]).join('')}
        </div>
        <div>
          <div style={{ fontFamily:'var(--font-head)', fontSize:15, fontWeight:700 }}>{patient.name}</div>
          <div style={{ fontSize:11, color:'var(--text2)' }}>{patient.id} · {patient.age}y/{patient.gender} · {patient.dept} · {patient.doctor}</div>
        </div>
        <div style={{ marginLeft:'auto', display:'flex', gap:8 }}>
          {patient.diagnosis.toLowerCase().includes('emergency') || patient.status==='Emergency' ? <span style={{ fontSize:11, background:'rgba(255,91,122,0.2)', color:'var(--rose)', borderRadius:99, padding:'3px 10px', fontWeight:600 }}>⚡ Emergency</span> : null}
          <span style={{ fontSize:11, background:'rgba(79,124,255,0.15)', color:'var(--primary-light)', borderRadius:99, padding:'3px 10px', fontWeight:600 }}>{patient.status}</span>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', borderBottom:'1px solid var(--border)', background:'var(--surface)', padding:'0 20px', overflowX:'auto', gap:4 }}>
        {tabs.map(t => <Tab key={t} label={t.charAt(0).toUpperCase()+t.slice(1)} active={tab===t} onClick={()=>setTab(t)}/>)}
      </div>

      {/* Tab content */}
      <div style={{ flex:1, overflowY:'auto', padding:20 }}>
        {tab === 'vitals' && (
          <div>
            <div style={{ fontFamily:'var(--font-head)', fontSize:13, fontWeight:700, marginBottom:14, color:'var(--teal)' }}>Latest Vitals — 20 Mar 2025, 09:15</div>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:20 }}>
              {Object.entries({
                'Blood Pressure':VITALS.bp, 'Pulse Rate':`${VITALS.pulse} bpm`,
                'Temperature':VITALS.temp, 'Resp. Rate':`${VITALS.rr} /min`,
                'SpO2':VITALS.spo2, 'Weight':VITALS.weight,
                'Height':VITALS.height, 'BMI':'25.9',
              }).map(([k,v]) => (
                <div key={k} style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:9, padding:'12px 14px' }}>
                  <div style={{ fontSize:10, color:'var(--text3)', marginBottom:4 }}>{k}</div>
                  <div style={{ fontFamily:'var(--font-head)', fontSize:18, fontWeight:700, color: k==='Blood Pressure'?'#ff5b7a':'var(--teal)' }}>{v}</div>
                </div>
              ))}
            </div>
            <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:16 }}>
              <div style={{ fontSize:12, fontWeight:600, color:'var(--amber)', marginBottom:8, display:'flex', alignItems:'center', gap:6 }}>
                <AlertTriangle size={13}/> Drug Allergies on Record
              </div>
              <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                {['Penicillin','Sulfonamides'].map(a => (
                  <span key={a} style={{ background:'rgba(255,91,122,0.15)', color:'var(--rose)', borderRadius:99, padding:'3px 12px', fontSize:12, fontWeight:600 }}>{a}</span>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'complaints' && (
          <div>
            <div style={{ fontFamily:'var(--font-head)', fontSize:13, fontWeight:700, marginBottom:14 }}>Presenting Complaints</div>
            <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:16, marginBottom:14 }}>
              <div style={{ fontSize:11, color:'var(--text3)', marginBottom:10 }}>Chief Complaint</div>
              <div style={{ fontSize:13, color:'var(--text)', lineHeight:1.8 }}>
                Chest tightness and shortness of breath on exertion for the past 2 weeks. Associated with occasional palpitations. Worsening with activity. No associated syncope.
              </div>
            </div>
            <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:16 }}>
              <div style={{ fontSize:11, color:'var(--text3)', marginBottom:10 }}>History of Presenting Illness</div>
              <div style={{ fontSize:13, color:'var(--text)', lineHeight:1.8 }}>
                Patient is a 34-year-old female with known hypertension on treatment. Presents with 2-week history of worsening dyspnoea on exertion (NYHA Class II-III). Last seen 3 months ago with BP well-controlled on Amlodipine 5mg.
              </div>
            </div>
          </div>
        )}

        {tab === 'diagnosis' && (
          <div>
            <div style={{ fontFamily:'var(--font-head)', fontSize:13, fontWeight:700, marginBottom:14 }}>Diagnosis</div>
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {[
                { type:'Primary', icd:'I11.0', label:'Hypertensive Heart Disease with Heart Failure', status:'Confirmed' },
                { type:'Secondary', icd:'I10', label:'Essential Hypertension', status:'Confirmed' },
              ].map((d,i) => (
                <div key={i} style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:'14px 16px', display:'flex', gap:14, alignItems:'center' }}>
                  <span style={{ background:'rgba(79,124,255,0.15)', color:'var(--primary-light)', borderRadius:6, padding:'4px 10px', fontSize:11, fontWeight:600, flexShrink:0 }}>{d.type}</span>
                  <span style={{ background:'var(--bg3)', color:'var(--teal)', borderRadius:6, padding:'4px 10px', fontSize:11, fontWeight:700, flexShrink:0, fontFamily:'monospace' }}>{d.icd}</span>
                  <span style={{ flex:1, fontSize:13, color:'var(--text)' }}>{d.label}</span>
                  <span style={{ fontSize:11, background:'rgba(52,211,153,0.15)', color:'#34d399', borderRadius:99, padding:'2px 10px', fontWeight:600 }}>{d.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'prescriptions' && (
          <div>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
              <div style={{ fontFamily:'var(--font-head)', fontSize:13, fontWeight:700 }}>Current Prescriptions</div>
              <button style={{ background:'var(--primary)', border:'none', borderRadius:7, padding:'6px 14px', color:'#fff', fontSize:12, fontWeight:600, display:'flex', alignItems:'center', gap:5 }}>
                <Plus size={13}/> Add Drug
              </button>
            </div>
            {[
              { drug:'Amlodipine 5mg', route:'Oral', freq:'Once daily', duration:'30 days', notes:'Take at night' },
              { drug:'Furosemide 40mg', route:'Oral', freq:'Once daily', duration:'14 days', notes:'Monitor K+ levels' },
              { drug:'Lisinopril 5mg', route:'Oral', freq:'Once daily', duration:'30 days', notes:'Start low, titrate' },
            ].map((rx,i) => (
              <div key={i} style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:'12px 16px', marginBottom:8, display:'grid', gridTemplateColumns:'2fr 1fr 1fr 1fr 2fr', gap:12, alignItems:'center' }}>
                <div><div style={{ fontSize:12, fontWeight:600, color:'var(--text)', display:'flex', alignItems:'center', gap:6 }}><Pill size={13} color="var(--amber)"/>{rx.drug}</div></div>
                <div><div style={{ fontSize:10, color:'var(--text3)' }}>Route</div><div style={{ fontSize:12, color:'var(--text)' }}>{rx.route}</div></div>
                <div><div style={{ fontSize:10, color:'var(--text3)' }}>Frequency</div><div style={{ fontSize:12, color:'var(--text)' }}>{rx.freq}</div></div>
                <div><div style={{ fontSize:10, color:'var(--text3)' }}>Duration</div><div style={{ fontSize:12, color:'var(--text)' }}>{rx.duration}</div></div>
                <div><div style={{ fontSize:10, color:'var(--text3)' }}>Notes</div><div style={{ fontSize:12, color:'var(--text2)' }}>{rx.notes}</div></div>
              </div>
            ))}
          </div>
        )}

        {tab === 'investigations' && (
          <div>
            <div style={{ fontFamily:'var(--font-head)', fontSize:13, fontWeight:700, marginBottom:14 }}>Investigations Ordered</div>
            {[
              { test:'ECG', ordered:'20 Mar 2025', status:'Completed', result:'Sinus rhythm, LVH pattern', flag:'abnormal' },
              { test:'Echocardiogram', ordered:'20 Mar 2025', status:'Pending', result:'—', flag:null },
              { test:'FBC / CBC', ordered:'20 Mar 2025', status:'Completed', result:'Hb 11.8 g/dL (low), WBC 7.2, Plt 280K', flag:'abnormal' },
              { test:'Renal Function Tests', ordered:'20 Mar 2025', status:'Completed', result:'Creatinine 88 µmol/L, eGFR 78', flag:'normal' },
              { test:'Chest X-Ray', ordered:'20 Mar 2025', status:'Completed', result:'Cardiomegaly noted', flag:'abnormal' },
            ].map((inv,i) => (
              <div key={i} style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:9, padding:'11px 14px', marginBottom:8, display:'flex', alignItems:'center', gap:14 }}>
                <FlaskConical size={15} color={inv.flag==='abnormal'?'var(--rose)':inv.flag==='normal'?'var(--green)':'var(--text3)'}/>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:13, fontWeight:600, color:'var(--text)' }}>{inv.test}</div>
                  <div style={{ fontSize:11, color:'var(--text3)' }}>Ordered: {inv.ordered}</div>
                </div>
                <div style={{ flex:2, fontSize:12, color:'var(--text2)' }}>{inv.result}</div>
                <span style={{ fontSize:11, background: inv.status==='Completed'?'rgba(52,211,153,0.15)':'rgba(255,184,77,0.15)', color:inv.status==='Completed'?'#34d399':'#ffb84d', borderRadius:99, padding:'2px 10px', fontWeight:600 }}>{inv.status}</span>
              </div>
            ))}
          </div>
        )}

        {tab === 'notes' && (
          <div>
            <div style={{ fontFamily:'var(--font-head)', fontSize:13, fontWeight:700, marginBottom:14 }}>Doctor Progress Notes</div>
            <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:16, marginBottom:14 }}>
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
                <span style={{ fontSize:12, fontWeight:600, color:'var(--primary-light)' }}>Dr. Rutabaha E. — Cardiology</span>
                <span style={{ fontSize:11, color:'var(--text3)' }}>20 Mar 2025, 09:30</span>
              </div>
              <div style={{ fontSize:13, color:'var(--text)', lineHeight:1.9 }}>
                Patient reviewed today. BP remains elevated at 138/88 despite current medication. ECG shows LVH pattern consistent with longstanding hypertension. Chest X-ray confirms cardiomegaly. Plan: Add Furosemide 40mg OD for 2 weeks, recheck Echo to assess LV function. Patient counselled on sodium restriction and medication compliance. Follow-up in 2 weeks or sooner if symptoms worsen.
              </div>
            </div>
            <textarea placeholder="Add new note..." rows={4} style={{ width:'100%', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:14, color:'var(--text)', fontSize:13, outline:'none', resize:'vertical' }}/>
            <button style={{ marginTop:8, background:'var(--primary)', border:'none', borderRadius:7, padding:'8px 18px', color:'#fff', fontSize:13, fontWeight:600 }}>Save Note</button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function EMR() {
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState('');

  if (selected) return <EMRDetail patient={selected} onBack={()=>setSelected(null)}/>;

  const filtered = PATIENTS_EMR.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.id.toLowerCase().includes(search.toLowerCase())
  );

  const statusColor = s => s==='Emergency'?'var(--rose)':s==='IPD'?'var(--violet)':'var(--primary-light)';

  return (
    <div style={{ height:'100%', display:'flex', flexDirection:'column', padding:20 }}>
      <div style={{ display:'flex', gap:12, marginBottom:16, alignItems:'center' }}>
        <div style={{ position:'relative', flex:1, maxWidth:300 }}>
          <Search size={13} style={{ position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', color:'var(--text3)' }}/>
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search patient..." style={{ width:'100%', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:8, padding:'8px 12px 8px 30px', color:'var(--text)', fontSize:12, outline:'none' }}/>
        </div>
        <div style={{ marginLeft:'auto', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:8, padding:'7px 14px', fontSize:12, color:'var(--text2)' }}>
          {filtered.length} records
        </div>
      </div>

      <div style={{ display:'flex', flexDirection:'column', gap:10, flex:1, overflowY:'auto' }}>
        {filtered.map(p => (
          <div key={p.id} onClick={()=>setSelected(p)} style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:'var(--r2)', padding:'16px 18px', cursor:'pointer', display:'flex', alignItems:'center', gap:14, transition:'border-color 0.15s' }}
            onMouseEnter={e=>e.currentTarget.style.borderColor='var(--primary)'}
            onMouseLeave={e=>e.currentTarget.style.borderColor='var(--border)'}>
            <div style={{ width:44, height:44, borderRadius:12, background:'linear-gradient(135deg,#4f7cff22,#a78bfa22)', border:'1px solid var(--border)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:14, fontWeight:700, color:'var(--primary-light)', flexShrink:0 }}>
              {p.name.split(' ').map(n=>n[0]).join('')}
            </div>
            <div style={{ flex:1 }}>
              <div style={{ fontFamily:'var(--font-head)', fontSize:14, fontWeight:700, marginBottom:3 }}>{p.name}</div>
              <div style={{ fontSize:11, color:'var(--text2)' }}>{p.id} · {p.age}y/{p.gender} · {p.dept}</div>
              <div style={{ fontSize:11, color:'var(--text3)', marginTop:2 }}>{p.diagnosis}</div>
            </div>
            <div style={{ textAlign:'right' }}>
              <div style={{ fontSize:11, color:'var(--text3)', marginBottom:5 }}>Last visit: {p.lastVisit}</div>
              <div style={{ fontSize:11, color:'var(--text2)', marginBottom:5 }}>{p.doctor}</div>
              <span style={{ fontSize:11, background:`${statusColor(p.status)}22`, color:statusColor(p.status), borderRadius:99, padding:'2px 10px', fontWeight:600 }}>{p.status}</span>
            </div>
            <ChevronRight size={16} color="var(--text3)"/>
          </div>
        ))}
      </div>
    </div>
  );
}
