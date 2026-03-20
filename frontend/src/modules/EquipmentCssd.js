import React, { useState } from 'react';
import { Settings, Plus, Wrench, Package } from 'lucide-react';
import api from '../utils/api';
import { useFetch, useAction } from '../hooks/useFetch';
import { DataTable, Modal, Field, Input, Select, Btn, Card, StatCard, Tabs, toast, StatusBadge, SearchInput, PageLoader } from '../components/UI';

const assetAPI = {
  list:        (p) => api.get('/assets', { params: p }),
  create:      (b) => api.post('/assets', b),
  maintenance: (id, b) => api.post(`/assets/${id}/maintenance`, b),
  getMaint:    (id)    => api.get(`/assets/${id}/maintenance`),
};

const cssdAPI = {
  sets:        () => api.get('/cssd/sets'),
  cycles:      (p)=> api.get('/cssd/cycles', { params: p }),
  createSet:   (b) => api.post('/cssd/sets', b),
  createCycle: (b) => api.post('/cssd/cycles', b),
  updateStatus:(id,b) => api.patch(`/cssd/cycles/${id}/status`, b),
};

const conditionColor = c => ({ Excellent:'#34d399', Good:'var(--primary)', Fair:'#ffb84d', Poor:'var(--rose)', 'Out of Service':'#5a6e94' })[c] || 'var(--text3)';
const cycleStatusColor = s => ({ Received:'#5a6e94', Decontaminated:'#ffb84d', Packed:'#4f7cff', Sterilised:'#a78bfa', Dispatched:'#34d399' })[s] || 'var(--text3)';

function AddAssetModal({ open, onClose, onSaved }) {
  const [form, setForm] = useState({ name:'', category:'Medical Equipment', brand:'', model:'', serialNumber:'', location:'', purchaseCost:'', warrantyExpiry:'', nextService:'' });
  const { execute, loading } = useAction();
  const set = (k,v) => setForm(p=>({...p,[k]:v}));
  return (
    <Modal open={open} onClose={onClose} title="Register New Asset" width={560}
      footer={<><Btn variant="secondary" onClick={onClose}>Cancel</Btn>
        <Btn loading={loading} icon={Plus} onClick={() => execute(() => assetAPI.create(form),
          (r)=>{toast.success(r.message);onSaved?.();onClose();}, e=>toast.error(e))}>Register Asset</Btn></>}>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
        <div style={{ gridColumn:'span 2' }}><Field label="Asset Name" required><Input value={form.name} onChange={e=>set('name',e.target.value)} placeholder="e.g. ECG Machine 12-lead"/></Field></div>
        <Field label="Category"><Select value={form.category} onChange={e=>set('category',e.target.value)}>
          {['Medical Equipment','Furniture','IT Equipment','Vehicle','Laboratory Equipment','Imaging Equipment','Surgical Equipment','Other'].map(c=><option key={c}>{c}</option>)}
        </Select></Field>
        <Field label="Brand / Manufacturer"><Input value={form.brand} onChange={e=>set('brand',e.target.value)} placeholder="e.g. Philips"/></Field>
        <Field label="Model"><Input value={form.model} onChange={e=>set('model',e.target.value)} placeholder="Model number"/></Field>
        <Field label="Serial Number"><Input value={form.serialNumber} onChange={e=>set('serialNumber',e.target.value)} placeholder="Serial / Tag number"/></Field>
        <Field label="Location"><Input value={form.location} onChange={e=>set('location',e.target.value)} placeholder="e.g. Cardiology Ward, Room 4"/></Field>
        <Field label="Purchase Cost (UGX)"><Input type="number" value={form.purchaseCost} onChange={e=>set('purchaseCost',e.target.value)} placeholder="0"/></Field>
        <Field label="Warranty Expiry"><Input type="date" value={form.warrantyExpiry} onChange={e=>set('warrantyExpiry',e.target.value)}/></Field>
        <Field label="Next Service Due"><Input type="date" value={form.nextService} onChange={e=>set('nextService',e.target.value)}/></Field>
      </div>
    </Modal>
  );
}

function AssetsTab() {
  const [search, setSearch] = useState('');
  const [modal, setModal]   = useState(false);
  const { data, loading, refetch } = useFetch(() => assetAPI.list({ search }), [search]);
  const assets = Array.isArray(data) ? data : (data?.data || []);

  const total     = assets.length;
  const active    = assets.filter(a => a.status === 'Active').length;
  const serviceDue = assets.filter(a => a.next_service && new Date(a.next_service) <= new Date(Date.now() + 7*24*60*60*1000)).length;

  return (
    <>
      <AddAssetModal open={modal} onClose={() => setModal(false)} onSaved={refetch}/>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:16 }}>
        <StatCard label="Total Assets"    value={total}       color="var(--primary)" icon={Settings}/>
        <StatCard label="Active"          value={active}      color="#34d399"        icon={Settings}/>
        <StatCard label="Service Due (7d)" value={serviceDue} color="var(--amber)"   icon={Wrench}/>
        <StatCard label="Out of Service"  value={assets.filter(a=>a.status==='Out of Service').length} color="var(--rose)" icon={Settings}/>
      </div>
      <div style={{ display:'flex', gap:10, marginBottom:12, alignItems:'center' }}>
        <SearchInput value={search} onChange={setSearch} placeholder="Search assets..." style={{ maxWidth:280 }}/>
        <Btn icon={Plus} onClick={() => setModal(true)} style={{ marginLeft:'auto' }}>Register Asset</Btn>
      </div>
      <Card>
        <DataTable loading={loading} keyField="id" emptyText="No assets registered"
          columns={[
            { key:'asset_number', label:'Asset #', render:v=><span style={{fontFamily:'monospace',fontSize:11,color:'var(--teal)'}}>{v}</span> },
            { key:'name',         label:'Asset',   render:(v,r)=><div><div style={{fontWeight:600,fontSize:12}}>{v}</div><div style={{fontSize:10,color:'var(--text3)'}}>{r.brand} {r.model}</div></div> },
            { key:'category',     label:'Category',render:v=><span style={{fontSize:11}}>{v}</span> },
            { key:'dept_name',    label:'Department' },
            { key:'location',     label:'Location',  render:v=><span style={{fontSize:11,color:'var(--text2)'}}>{v||'—'}</span> },
            { key:'condition',    label:'Condition', render:v=><span style={{fontSize:11,fontWeight:600,color:conditionColor(v)}}>{v||'—'}</span> },
            { key:'next_service', label:'Next Service', render:v => {
              if (!v) return '—';
              const d = new Date(v); const now = new Date();
              const days = Math.ceil((d-now)/(1000*60*60*24));
              const c = days <= 0?'var(--rose)':days<=7?'var(--amber)':'var(--text2)';
              return <span style={{fontSize:11,color:c,fontWeight:days<=7?700:400}}>{d.toLocaleDateString('en-GB')}{days<=7?` (${days}d)`:''}</span>;
            }},
            { key:'status', label:'Status', render:v=><StatusBadge status={v}/> },
          ]}
          rows={assets}/>
      </Card>
    </>
  );
}

function CssdTab() {
  const [modal, setModal] = useState(null); // 'set' | 'cycle'
  const { data: sets = [],   refetch: refetchSets }   = useFetch(cssdAPI.sets);
  const { data: cycles = [], refetch: refetchCycles } = useFetch(() => cssdAPI.cycles({}));
  const { execute } = useAction();

  const setsArr   = Array.isArray(sets)   ? sets   : (sets?.data || []);
  const cyclesArr = Array.isArray(cycles) ? cycles : (cycles?.data || []);

  const advance = (cycle) => {
    const NEXT = { Received:'Decontaminated', Decontaminated:'Packed', Packed:'Sterilised', Sterilised:'Dispatched' };
    const nextStatus = NEXT[cycle.status];
    if (!nextStatus) return;
    execute(
      () => cssdAPI.updateStatus(cycle.id, { status: nextStatus }),
      () => { toast.success(`Status → ${nextStatus}`); refetchCycles(); },
      e  => toast.error(e)
    );
  };

  const statusOrder = ['Received','Decontaminated','Packed','Sterilised','Dispatched'];

  return (
    <>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:16 }}>
        {['Received','Decontaminated','Packed','Sterilised'].map(s => (
          <StatCard key={s} label={s} value={cyclesArr.filter(c=>c.status===s).length} color={cycleStatusColor(s)} icon={Package}/>
        ))}
      </div>
      <div style={{ display:'flex', gap:8, marginBottom:14 }}>
        <Btn icon={Plus} size="sm" variant="secondary" onClick={() => setModal('set')}>Add Instrument Set</Btn>
        <Btn icon={Plus} size="sm" onClick={() => setModal('cycle')}>Start Cycle</Btn>
      </div>

      {/* Active cycles */}
      <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
        {cyclesArr.filter(c => c.status !== 'Dispatched').map(cycle => {
          const sc = cycleStatusColor(cycle.status);
          const stepIdx = statusOrder.indexOf(cycle.status);
          const NEXT = { Received:'Decontaminate', Decontaminated:'Pack', Packed:'Sterilise', Sterilised:'Dispatch' };
          return (
            <div key={cycle.id} style={{ background:'var(--surface)', border:`1px solid ${sc}33`, borderRadius:10, padding:'14px 18px', borderLeft:`3px solid ${sc}` }}>
              <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:8 }}>
                <div style={{ fontFamily:'var(--font-head)', fontSize:13, fontWeight:700, flex:1 }}>{cycle.set_name}</div>
                <span style={{ fontFamily:'monospace', fontSize:11, color:'var(--text3)' }}>{cycle.cycle_number}</span>
                <span style={{ fontSize:11, background:`${sc}20`, color:sc, borderRadius:99, padding:'2px 9px', fontWeight:700 }}>{cycle.status}</span>
              </div>
              {/* Progress */}
              <div style={{ display:'flex', gap:2, marginBottom:10 }}>
                {statusOrder.slice(0,-1).map((s,i) => (
                  <div key={s} style={{ flex:1, textAlign:'center' }}>
                    <div style={{ height:4, borderRadius:99, background:i<=stepIdx?cycleStatusColor(s):'var(--bg3)', marginBottom:4 }}/>
                    <div style={{ fontSize:9, color:i<=stepIdx?cycleStatusColor(s):'var(--text3)' }}>{s}</div>
                  </div>
                ))}
              </div>
              {NEXT[cycle.status] && (
                <Btn size="sm" onClick={() => advance(cycle)}>→ Mark as {NEXT[cycle.status]}d</Btn>
              )}
            </div>
          );
        })}
        {cyclesArr.filter(c => c.status !== 'Dispatched').length === 0 && (
          <div style={{ textAlign:'center', padding:30, color:'var(--text3)', fontSize:13 }}>No active sterilisation cycles</div>
        )}
      </div>
    </>
  );
}

export default function EquipmentCssd() {
  const [tab, setTab] = useState('assets');
  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <Tabs tabs={[{ id:'assets', label:'Equipment & Assets' }, { id:'cssd', label:'CSSD Sterilisation' }]} active={tab} onChange={setTab}/>
      <div style={{ marginTop:14 }}>
        {tab === 'assets' ? <AssetsTab/> : <CssdTab/>}
      </div>
    </div>
  );
}
