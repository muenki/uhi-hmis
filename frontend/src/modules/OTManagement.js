import React, { useState } from 'react';
import { Scissors, Plus } from 'lucide-react';
import { otAPI } from '../utils/api';
import { useFetch, useAction } from '../hooks/useFetch';
import { StatusBadge, Btn, Card, StatCard, PageLoader, toast } from '../components/UI';

const statusColor = s => s==='Completed'?'#34d399':s==='In Progress'?'#4f7cff':s==='Scheduled'?'#ffb84d':'#5a6e94';

export default function OTManagement() {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const { data: schedule = [], loading, refetch } = useFetch(() => otAPI.schedule({ date }), [date]);
  const { execute } = useAction();

  const updateStatus = (id, status) => execute(
    () => otAPI.updateStatus(id, { status }),
    () => { toast.success(`Case status updated to ${status}`); refetch(); },
    e => toast.error(e)
  );

  const cases = Array.isArray(schedule) ? schedule : [];
  const completed  = cases.filter(c=>c.status==='Completed').length;
  const inProgress = cases.filter(c=>c.status==='In Progress').length;
  const scheduled  = cases.filter(c=>c.status==='Scheduled').length;

  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:18 }}>
        <StatCard label="Scheduled Today" value={cases.length} color="var(--primary)" icon={Scissors}/>
        <StatCard label="Completed" value={completed} color="#34d399" icon={Scissors}/>
        <StatCard label="In Progress" value={inProgress} color="#4f7cff" icon={Scissors}/>
        <StatCard label="Upcoming" value={scheduled} color="#ffb84d" icon={Scissors}/>
      </div>

      <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:16 }}>
        <input type="date" value={date} onChange={e=>setDate(e.target.value)} style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:8, padding:'7px 12px', color:'var(--text)', fontSize:12, outline:'none' }}/>
        <span style={{ fontSize:12, color:'var(--text3)' }}>{cases.length} cases scheduled</span>
      </div>

      {loading ? <PageLoader/> : (
        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
          {cases.length === 0 && <div style={{ textAlign:'center', padding:40, color:'var(--text3)', fontSize:13 }}>No OT cases scheduled for this date</div>}
          {cases.map(c => {
            const sc = statusColor(c.status);
            return (
              <div key={c.id} style={{ background:'var(--surface)', border:`1px solid ${sc}33`, borderRadius:'var(--r2)', padding:'16px 20px', borderLeft:`3px solid ${sc}` }}>
                <div style={{ display:'flex', gap:16, alignItems:'flex-start' }}>
                  <div style={{ textAlign:'center', background:'var(--bg3)', borderRadius:9, padding:'10px 14px', minWidth:70 }}>
                    <div style={{ fontFamily:'var(--font-head)', fontSize:18, fontWeight:800, color:sc }}>{c.scheduled_time?.slice(0,5)}</div>
                    <div style={{ fontSize:10, color:'var(--text3)' }}>{c.estimated_duration_mins}min</div>
                  </div>
                  <div style={{ flex:1 }}>
                    <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:6, flexWrap:'wrap' }}>
                      <span style={{ fontFamily:'var(--font-head)', fontSize:14, fontWeight:700 }}>{c.procedure_name}</span>
                      <StatusBadge status={c.status}/>
                      <span style={{ marginLeft:'auto', fontSize:11, background:'var(--bg3)', color:'var(--text2)', borderRadius:99, padding:'2px 10px' }}>{c.ot_name}</span>
                    </div>
                    <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:10 }}>
                      {[['Patient',c.patient_name],['Surgeon',c.surgeon_name],['Anaesthetist',c.anaesthetist_name||'—'],['Pre-op',c.preop_completed?'✓ Complete':'⚠ Pending']].map(([k,v]) => (
                        <div key={k}><div style={{ fontSize:10, color:'var(--text3)', marginBottom:2 }}>{k}</div>
                          <div style={{ fontSize:12, fontWeight:500, color:k==='Pre-op'?(c.preop_completed?'#34d399':'#ffb84d'):'var(--text)' }}>{v}</div>
                        </div>
                      ))}
                    </div>
                    <div style={{ display:'flex', gap:8, marginTop:12 }}>
                      {c.status==='Scheduled'  && <Btn size="sm" onClick={()=>updateStatus(c.id,'In Progress')}>▶ Start Case</Btn>}
                      {c.status==='In Progress' && <Btn size="sm" variant="success" onClick={()=>updateStatus(c.id,'Completed')}>✓ Mark Complete</Btn>}
                      {c.status==='Scheduled'  && <Btn size="sm" variant="danger" onClick={()=>updateStatus(c.id,'Postponed')}>Postpone</Btn>}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
