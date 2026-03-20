import React, { useState } from 'react';
import { BedDouble, User, Clock, ArrowRightLeft, LogOut, Plus } from 'lucide-react';
import { ipdAPI } from '../utils/api';
import { useFetch, useAction } from '../hooks/useFetch';
import { Modal, Field, Select, Input, Btn, Card, StatCard, PageLoader, toast } from '../components/UI';

const statusColor = s => s==='occupied'?'#4f7cff':s==='available'?'#34d399':s==='maintenance'?'#ffb84d':'#a78bfa';
const statusBg    = s => s==='occupied'?'rgba(79,124,255,0.1)':s==='available'?'rgba(52,211,153,0.1)':s==='maintenance'?'rgba(255,184,77,0.1)':'rgba(167,139,250,0.1)';

function DischargeModal({ admission, open, onClose, onSaved }) {
  const [form, setForm] = useState({ dischargeType:'Normal', dischargeSummary:'', dischargeCondition:'Improved', followUpDate:'', followUpNotes:'' });
  const { execute, loading } = useAction();
  const set = (k,v) => setForm(p=>({...p,[k]:v}));
  if (!admission) return null;
  return (
    <Modal open={open} onClose={onClose} title={`Discharge — ${admission.patient_name}`} width={500}
      footer={<><Btn variant="secondary" onClick={onClose}>Cancel</Btn><Btn loading={loading} variant="danger" icon={LogOut} onClick={()=>execute(()=>ipdAPI.discharge(admission.admission_id,form),()=>{toast.success('Patient discharged');onSaved?.();onClose();},e=>toast.error(e))}>Confirm Discharge</Btn></>}>
      <Field label="Discharge Type"><Select value={form.dischargeType} onChange={e=>set('dischargeType',e.target.value)}>{['Normal','LAMA','Referral','Deceased','Absconded'].map(t=><option key={t}>{t}</option>)}</Select></Field>
      <Field label="Condition at Discharge"><Select value={form.dischargeCondition} onChange={e=>set('dischargeCondition',e.target.value)}>{['Improved','Unchanged','Deteriorated','Deceased'].map(t=><option key={t}>{t}</option>)}</Select></Field>
      <Field label="Follow-up Date"><Input type="date" value={form.followUpDate} onChange={e=>set('followUpDate',e.target.value)}/></Field>
      <Field label="Discharge Summary / Notes"><textarea rows={4} value={form.dischargeSummary} onChange={e=>set('dischargeSummary',e.target.value)} placeholder="Clinical summary for discharge..." style={{width:'100%',background:'var(--bg3)',border:'1px solid var(--border2)',borderRadius:7,padding:'8px 11px',color:'var(--text)',fontSize:13,outline:'none',resize:'vertical',boxSizing:'border-box'}}/></Field>
    </Modal>
  );
}

function BedCard({ bed, onDischarge, onRefresh }) {
  const sc = statusColor(bed.status);
  const sb = statusBg(bed.status);
  return (
    <div style={{ background:sb, border:`1px solid ${sc}44`, borderRadius:10, padding:'12px 14px', minWidth:170, position:'relative' }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
        <span style={{ fontFamily:'var(--font-head)', fontSize:13, fontWeight:700 }}>{bed.bed_number}</span>
        <span style={{ fontSize:9, fontWeight:700, color:sc, background:`${sc}20`, borderRadius:99, padding:'1px 7px' }}>{bed.status.toUpperCase()}</span>
      </div>
      {bed.status==='occupied' ? (
        <>
          <div style={{ fontSize:12, fontWeight:600, display:'flex', alignItems:'center', gap:5 }}><User size={11}/>{bed.patient_name}</div>
          <div style={{ fontSize:10, color:'var(--text3)', marginTop:3 }}>{bed.diagnosis_on_admission}</div>
          <div style={{ fontSize:10, color:'var(--text3)', marginTop:2, display:'flex', alignItems:'center', gap:4 }}><Clock size={9}/>{bed.admitted_at ? new Date(bed.admitted_at).toLocaleDateString('en-GB') : '—'}</div>
          <div style={{ fontSize:10, color:'var(--text2)', marginTop:1 }}>{bed.doctor_name}</div>
          <button onClick={()=>onDischarge(bed)} style={{ marginTop:9, width:'100%', background:'rgba(255,91,122,0.12)', border:'1px solid rgba(255,91,122,0.25)', borderRadius:6, padding:'5px', color:'var(--rose)', fontSize:11, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:4 }}>
            <LogOut size={11}/> Discharge
          </button>
        </>
      ) : bed.status==='available' ? (
        <div style={{ fontSize:11, color:'#34d399', marginTop:4 }}>Ready for admission</div>
      ) : (
        <div style={{ fontSize:11, color:'var(--amber)', marginTop:4 }}>Under Maintenance</div>
      )}
    </div>
  );
}

export default function IPDBed() {
  const [activeWard, setActiveWard] = useState('All');
  const [dischargeBed, setDischargeBed] = useState(null);
  const { data: wards = [], loading: wardsLoading } = useFetch(ipdAPI.wards);
  const { data: beds  = [], loading: bedsLoading, refetch } = useFetch(() => ipdAPI.beds({ wardId: activeWard==='All'?undefined:activeWard }), [activeWard]);

  const totals = wards.reduce((a,w) => ({
    total: a.total+parseInt(w.total_beds||0),
    occupied: a.occupied+parseInt(w.occupied||0),
    available: a.available+parseInt(w.available||0),
    maintenance: a.maintenance+parseInt(w.maintenance||0),
  }), { total:0, occupied:0, available:0, maintenance:0 });

  if (wardsLoading) return <PageLoader/>;

  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <DischargeModal admission={dischargeBed} open={!!dischargeBed} onClose={()=>setDischargeBed(null)} onSaved={()=>{ refetch(); setDischargeBed(null); }}/>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:20 }}>
        <StatCard label="Total Beds" value={totals.total} color="var(--text2)" icon={BedDouble}/>
        <StatCard label="Occupied" value={totals.occupied} color="#4f7cff" icon={User}/>
        <StatCard label="Available" value={totals.available} color="#34d399" icon={BedDouble}/>
        <StatCard label="Maintenance" value={totals.maintenance} color="#ffb84d" icon={BedDouble}/>
      </div>

      <Card title="Ward Overview" style={{ marginBottom:18 }}>
        <div style={{ padding:'8px 18px 14px', display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:10 }}>
          {wards.map(w => {
            const pct = w.total_beds > 0 ? Math.round((w.occupied/w.total_beds)*100) : 0;
            const barColor = pct>85?'var(--rose)':pct>60?'var(--amber)':'var(--primary)';
            return (
              <button key={w.id} onClick={()=>setActiveWard(activeWard===w.id?'All':w.id)} style={{ background: activeWard===w.id?'rgba(79,124,255,0.12)':'var(--bg3)', border:`1px solid ${activeWard===w.id?'var(--primary)':'var(--border)'}`, borderRadius:9, padding:'12px 14px', textAlign:'left', cursor:'pointer' }}>
                <div style={{ display:'flex', justifyContent:'space-between', marginBottom:6 }}>
                  <span style={{ fontSize:12, fontWeight:600 }}>{w.name}</span>
                  {w.ward_type==='ICU'&&<span style={{ fontSize:9, background:'rgba(255,91,122,0.2)', color:'var(--rose)', borderRadius:99, padding:'1px 7px', fontWeight:700 }}>ICU</span>}
                </div>
                <div style={{ fontSize:11, color:'var(--text2)', marginBottom:6 }}>{w.occupied}/{w.total_beds} occupied</div>
                <div style={{ height:4, background:'var(--surface2)', borderRadius:99 }}>
                  <div style={{ height:4, borderRadius:99, width:`${pct}%`, background:barColor }}/>
                </div>
                <div style={{ fontSize:10, color:'var(--text3)', marginTop:3 }}>{pct}% occupancy</div>
              </button>
            );
          })}
        </div>
      </Card>

      <Card title="Bed Details" action={
        <div style={{ display:'flex', gap:6 }}>
          <button onClick={()=>setActiveWard('All')} style={{ padding:'4px 12px', borderRadius:99, border:'none', background:activeWard==='All'?'var(--primary)':'var(--surface2)', color:activeWard==='All'?'#fff':'var(--text2)', fontSize:11, cursor:'pointer' }}>All</button>
        </div>
      }>
        <div style={{ padding:'8px 18px 14px' }}>
          {bedsLoading ? <div style={{ textAlign:'center', padding:30, color:'var(--text3)' }}>Loading beds...</div> : (
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(175px,1fr))', gap:10 }}>
              {beds.map(b => <BedCard key={b.id} bed={b} onDischarge={b2 => setDischargeBed({ ...b2, admission_id:b2.admission_id })} onRefresh={refetch}/>)}
              {!beds.length && <div style={{ gridColumn:'1/-1', textAlign:'center', padding:30, color:'var(--text3)' }}>No beds found for this ward</div>}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
