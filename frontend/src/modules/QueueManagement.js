import React, { useState, useEffect } from 'react';
import { Bell, Monitor, Clock, Check, User } from 'lucide-react';
import { Card, StatCard } from '../components/UI';

// Queue module uses local state (real-time would use WebSockets in production)
const INIT_QUEUE = [
  { token:'T-001', name:'Amelia Nakato', id:'UHI/2025/00142', dept:'Cardiology', doctor:'Dr. Rutabaha', type:'OPD', wait:8, status:'called' },
  { token:'T-002', name:'James Okello', id:'UHI/2025/00141', dept:'Emergency', doctor:'Dr. Nabbaaale', type:'Emergency', wait:2, status:'seeing' },
  { token:'T-003', name:'Robert Ssali', id:'UHI/2025/00139', dept:'Cardiology', doctor:'Dr. Rutabaha', type:'OPD', wait:22, status:'waiting' },
  { token:'T-004', name:'Fatima Hassan', id:'UHI/2025/00138', dept:'Radiology', doctor:'Technician', type:'OPD', wait:35, status:'waiting' },
  { token:'T-005', name:'Peter Wanyama', id:'UHI/2025/00137', dept:'General Med', doctor:'Dr. Nakanwagi', type:'OPD', wait:41, status:'waiting' },
  { token:'T-006', name:'Sarah Achieng', id:'UHI/2025/00143', dept:'Lab', doctor:'Lab Tech', type:'OPD', wait:15, status:'waiting' },
];
const COUNTERS = [
  { id:1, name:'Counter 1 — Cardiology', doctor:'Dr. Rutabaha E.', status:'active' },
  { id:2, name:'Counter 2 — Emergency', doctor:'Dr. Nabbaaale M.', status:'active' },
  { id:3, name:'Counter 3 — General Med', doctor:'Dr. Nakanwagi S.', status:'break' },
  { id:4, name:'Counter 4 — Lab/Radiology', doctor:'Technician', status:'active' },
];

const typeColor = t => t==='Emergency'?'var(--rose)':t==='OPD'?'var(--primary)':'var(--teal)';
const statusColor = s => s==='seeing'?'#34d399':s==='called'?'#4f7cff':s==='waiting'?'#ffb84d':'#5a6e94';

export default function QueueManagement() {
  const [queue, setQueue] = useState(INIT_QUEUE);

  const waiting = queue.filter(q=>q.status==='waiting').length;
  const seeing  = queue.filter(q=>q.status==='seeing').length;
  const called  = queue.filter(q=>q.status==='called').length;
  const done    = queue.filter(q=>q.status==='done').length;

  const callNext = () => setQueue(prev => {
    const next = prev.find(q=>q.status==='waiting');
    if (!next) return prev;
    return prev.map(q => q.token===next.token ? {...q,status:'called'} : q);
  });
  const markDone = (token) => setQueue(prev => prev.map(q => q.token===token ? {...q,status:'done'} : q));

  // Derive counters current/next from queue
  const countersWithTokens = COUNTERS.map(c => {
    const deptQ = queue.filter(q => q.dept.toLowerCase().includes(c.name.split('—')[1]?.trim().toLowerCase().split(' ')[0]||'') );
    const current = queue.find(q => q.status==='seeing'||q.status==='called');
    const next = queue.find(q => q.status==='waiting');
    return { ...c, current: current?.token||'—', next: next?.token||'—' };
  });

  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:20 }}>
        <StatCard label="Waiting" value={waiting} color="#ffb84d" icon={Clock}/>
        <StatCard label="Called" value={called} color="#4f7cff" icon={Bell}/>
        <StatCard label="With Doctor" value={seeing} color="#34d399" icon={User}/>
        <StatCard label="Completed Today" value={done+38} color="#a78bfa" icon={Check}/>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'1.3fr 1fr', gap:16 }}>
        <Card title="Live Queue Board" action={
          <button onClick={callNext} style={{ background:'var(--primary)', border:'none', borderRadius:7, padding:'6px 14px', color:'#fff', fontSize:12, fontWeight:600, display:'flex', alignItems:'center', gap:5, cursor:'pointer' }}>
            <Bell size={12}/> Call Next
          </button>
        }>
          <div style={{ padding:'4px 18px 14px' }}>
            {queue.filter(q=>q.status==='called'||q.status==='seeing').slice(0,1).map(q => (
              <div key={q.token} style={{ background:`${statusColor(q.status)}12`, border:`1px solid ${statusColor(q.status)}44`, borderRadius:10, padding:'14px 16px', marginBottom:14 }}>
                <div style={{ fontSize:10, color:'var(--text3)', textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:3 }}>Now Calling</div>
                <div style={{ fontFamily:'var(--font-head)', fontSize:36, fontWeight:800, color:statusColor(q.status), lineHeight:1 }}>{q.token}</div>
                <div style={{ fontSize:13, fontWeight:600, marginTop:5 }}>{q.name}</div>
                <div style={{ fontSize:11, color:'var(--text2)' }}>{q.dept} · {q.doctor}</div>
                <button onClick={()=>markDone(q.token)} style={{ marginTop:10, background:'rgba(52,211,153,0.15)', border:'1px solid rgba(52,211,153,0.3)', borderRadius:6, padding:'5px 14px', color:'#34d399', fontSize:12, cursor:'pointer', display:'flex', alignItems:'center', gap:5 }}>
                  <Check size={12}/> Mark Done
                </button>
              </div>
            ))}
            {queue.filter(q=>q.status==='waiting').map((q,i) => (
              <div key={q.token} style={{ display:'flex', alignItems:'center', gap:10, padding:'8px 10px', background:'var(--bg3)', borderRadius:8, border:'1px solid var(--border)', marginBottom:6 }}>
                <div style={{ fontFamily:'var(--font-head)', fontSize:14, fontWeight:700, color:'var(--text2)', width:44 }}>{q.token}</div>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:12, fontWeight:600 }}>{q.name}</div>
                  <div style={{ fontSize:10, color:'var(--text3)' }}>{q.dept}</div>
                </div>
                <span style={{ fontSize:10, background:`${typeColor(q.type)}22`, color:typeColor(q.type), borderRadius:99, padding:'1px 7px' }}>{q.type}</span>
                <div style={{ fontSize:11, color:'var(--amber)', display:'flex', alignItems:'center', gap:3 }}><Clock size={11}/>{q.wait}m</div>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Counter Status">
          <div style={{ padding:'4px 18px 14px' }}>
            {countersWithTokens.map(c => (
              <div key={c.id} style={{ background:'var(--bg3)', border:'1px solid var(--border)', borderRadius:9, padding:'12px 14px', marginBottom:10 }}>
                <div style={{ display:'flex', alignItems:'center', gap:7, marginBottom:8 }}>
                  <div style={{ width:7, height:7, borderRadius:'50%', background:c.status==='active'?'#34d399':'#ffb84d', boxShadow:`0 0 5px ${c.status==='active'?'#34d399':'#ffb84d'}` }}/>
                  <span style={{ fontSize:12, fontWeight:700, flex:1 }}>{c.name}</span>
                  <span style={{ fontSize:10, color:'var(--text3)' }}>{c.doctor}</span>
                </div>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                  <div style={{ background:'var(--surface2)', borderRadius:7, padding:'7px 10px' }}>
                    <div style={{ fontSize:9, color:'var(--text3)' }}>Current Token</div>
                    <div style={{ fontFamily:'var(--font-head)', fontSize:17, fontWeight:700, color:c.current!=='—'?'#34d399':'var(--text3)' }}>{c.current}</div>
                  </div>
                  <div style={{ background:'var(--surface2)', borderRadius:7, padding:'7px 10px' }}>
                    <div style={{ fontSize:9, color:'var(--text3)' }}>Next Token</div>
                    <div style={{ fontFamily:'var(--font-head)', fontSize:17, fontWeight:700, color:c.next!=='—'?'#ffb84d':'var(--text3)' }}>{c.next}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
