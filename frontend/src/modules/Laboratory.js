import React, { useState } from 'react';
import { FlaskConical, Plus, RefreshCw } from 'lucide-react';
import { labAPI } from '../utils/api';
import { usePaginatedFetch, useFetch, useAction } from '../hooks/useFetch';
import { DataTable, Pagination, SearchInput, StatusBadge, Modal, Field, Select, Input, Btn, Card, StatCard, Tabs, toast } from '../components/UI';

const PRIORITIES = ['Routine','Urgent','Critical'];
const FLAG_COLOR = { normal:'#34d399', low:'#ffb84d', high:'#ffb84d', critical_low:'#ff5b7a', critical_high:'#ff5b7a' };

function ResultModal({ item, open, onClose, onSaved }) {
  const [form, setForm] = useState({ resultValue:'', resultUnit:'', referenceRange:'', flag:'normal', resultNotes:'' });
  const { execute, loading } = useAction();
  const set = (k,v) => setForm(p => ({...p,[k]:v}));
  const save = () => execute(
    () => labAPI.enterResult(item.id, form),
    () => { toast.success('Result entered'); onSaved?.(); onClose(); },
    e => toast.error(e)
  );
  if (!item) return null;
  return (
    <Modal open={open} onClose={onClose} title={`Enter Result — ${item.test_name || item.test}`} width={500}
      footer={<><Btn variant="secondary" onClick={onClose}>Cancel</Btn><Btn loading={loading} onClick={save}>Save Result</Btn></>}>
      <Field label="Result Value" required><Input value={form.resultValue} onChange={e=>set('resultValue',e.target.value)} placeholder="e.g. 11.8 or Negative"/></Field>
      <Field label="Unit"><Input value={form.resultUnit} onChange={e=>set('resultUnit',e.target.value)} placeholder="e.g. g/dL, mmol/L"/></Field>
      <Field label="Reference Range"><Input value={form.referenceRange} onChange={e=>set('referenceRange',e.target.value)} placeholder="e.g. 12.0 – 16.0 g/dL"/></Field>
      <Field label="Flag"><Select value={form.flag} onChange={e=>set('flag',e.target.value)}>
        {['normal','low','high','critical_low','critical_high'].map(f => <option key={f} value={f}>{f.replace('_',' ')}</option>)}
      </Select></Field>
      <Field label="Notes"><Input value={form.resultNotes} onChange={e=>set('resultNotes',e.target.value)} placeholder="Additional comments..."/></Field>
    </Modal>
  );
}

export default function Laboratory() {
  const [tab, setTab]       = useState('orders');
  const [resultItem, setResultItem] = useState(null);
  const { data: dash } = useFetch(labAPI.dashboard, [], { initialData: { stats:{}, pendingTests:[], criticalResults:[] } });
  const { items: orders, total, page, pages, loading, load } = usePaginatedFetch(labAPI.orders, { limit:25 });

  const stats = dash?.stats || {};

  const cols = [
    { key:'order_number', label:'Order ID', render: v => <span style={{ fontFamily:'monospace', fontSize:11, color:'var(--teal)' }}>{v}</span> },
    { key:'patient_name', label:'Patient', render:(v,r)=><div><div style={{fontWeight:600,fontSize:12}}>{v}</div><div style={{fontSize:10,color:'var(--text3)'}}>{r.patient_number}</div></div> },
    { key:'items', label:'Tests', render: v => (
      <div style={{ display:'flex', flexWrap:'wrap', gap:4 }}>
        {(v||[]).slice(0,3).map((t,i) => (
          <span key={i} style={{ fontSize:10, background:t.flag?`${FLAG_COLOR[t.flag]}22`:'var(--bg3)', color:t.flag?FLAG_COLOR[t.flag]:'var(--text2)', borderRadius:99, padding:'1px 7px', fontWeight:500 }}>{t.test}</span>
        ))}
        {(v||[]).length > 3 && <span style={{ fontSize:10, color:'var(--text3)' }}>+{v.length-3} more</span>}
      </div>
    )},
    { key:'priority', label:'Priority', render: v => {
      const c = v==='Critical'?'#ff5b7a':v==='Urgent'?'#ffb84d':'#4f7cff';
      return <span style={{ fontSize:11, background:`${c}22`, color:c, borderRadius:99, padding:'2px 9px', fontWeight:700 }}>{v}</span>;
    }},
    { key:'ordered_by_name', label:'Ordered By', render: v => <span style={{ fontSize:11, color:'var(--text2)' }}>{v}</span> },
    { key:'ordered_at', label:'Time', render: v => v ? new Date(v).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}) : '—' },
    { key:'items', label:'Action', render:(v,r) => {
      const pending = (v||[]).filter(i => i.status !== 'Completed' && i.status !== 'Cancelled');
      return pending.length ? (
        <Btn size="sm" onClick={e=>{e.stopPropagation();setResultItem({...pending[0], order:r});}} icon={FlaskConical}>Enter Result</Btn>
      ) : <span style={{ fontSize:11, color:'#34d399', fontWeight:600 }}>✓ Complete</span>;
    }},
  ];

  const critCols = [
    { key:'patient', label:'Patient' },
    { key:'name', label:'Test' },
    { key:'result_value', label:'Result', render:(v,r) => <span style={{ fontWeight:700, color:FLAG_COLOR[r.flag]||'var(--rose)' }}>{v}</span> },
    { key:'flag', label:'Flag', render: v => <span style={{ fontSize:11, background:`${FLAG_COLOR[v]||'#ff5b7a'}22`, color:FLAG_COLOR[v]||'#ff5b7a', borderRadius:99, padding:'2px 8px', fontWeight:700 }}>{v?.replace('_',' ')}</span> },
  ];

  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <ResultModal item={resultItem} open={!!resultItem} onClose={()=>setResultItem(null)} onSaved={()=>load(page)}/>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:18 }}>
        <StatCard label="Today's Orders" value={stats.today_orders||0} color="#00d4b4" icon={FlaskConical}/>
        <StatCard label="Pending" value={stats.pending||0} color="#ffb84d" icon={FlaskConical}/>
        <StatCard label="Processing" value={stats.processing||0} color="#4f7cff" icon={FlaskConical}/>
        <StatCard label="Critical Results" value={dash?.criticalResults?.length||0} color="#ff5b7a" icon={FlaskConical}/>
      </div>

      <Tabs tabs={[{id:'orders',label:'All Orders',count:total},{id:'pending',label:'Pending',count:parseInt(stats.pending||0)},{id:'critical',label:'Critical Results',count:dash?.criticalResults?.length||0}]} active={tab} onChange={setTab}/>

      <div style={{ marginTop:14 }}>
        {tab !== 'critical' ? (
          <Card action={<Btn size="sm" icon={RefreshCw} variant="secondary" onClick={()=>load(1)}>Refresh</Btn>}>
            <DataTable columns={cols} rows={orders} loading={loading} keyField="id"/>
            <Pagination page={page} pages={pages} total={total} limit={25} onPage={p=>load(p)}/>
          </Card>
        ) : (
          <Card title="Critical Lab Results — Action Required">
            <DataTable columns={critCols} rows={dash?.criticalResults||[]} loading={false} keyField="id" emptyText="No critical results today"/>
          </Card>
        )}
      </div>
    </div>
  );
}
