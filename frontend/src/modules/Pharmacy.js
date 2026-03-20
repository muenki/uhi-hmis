import React, { useState } from 'react';
import { Pill, Package } from 'lucide-react';
import { pharmacyAPI } from '../utils/api';
import { useFetch, useAction } from '../hooks/useFetch';
import { DataTable, StatusBadge, Btn, Card, StatCard, Tabs, PageLoader, toast } from '../components/UI';

export default function Pharmacy() {
  const [tab, setTab] = useState('prescriptions');
  const { data: rxList = [], loading: rxLoading, refetch: rxRefetch } = useFetch(() => pharmacyAPI.prescriptions({ status:'Prescribed', limit:50 }));
  const { data: stock = [], loading: stockLoading } = useFetch(pharmacyAPI.stock);
  const { execute } = useAction();

  const dispense = (rxId) => execute(
    () => pharmacyAPI.dispense(rxId),
    () => { toast.success('Prescription dispensed'); rxRefetch(); },
    e => toast.error(e)
  );

  const pending  = (rxList?.data||rxList||[]).filter(r => r.status==='Prescribed');
  const dispensed = (rxList?.data||rxList||[]).filter(r => r.status!=='Prescribed');
  const allRx = rxList?.data || rxList || [];

  const lowStock  = (stock||[]).filter(s => s.stock_status==='Low').length;
  const outStock  = (stock||[]).filter(s => s.stock_status==='Out').length;
  const statusColor = s => s==='Out'?'var(--rose)':s==='Low'?'var(--amber)':'var(--green)';

  const rxCols = [
    { key:'rx_number', label:'Rx #', render: v => <span style={{ fontFamily:'monospace', fontSize:11, color:'var(--violet)' }}>{v}</span> },
    { key:'patient_name', label:'Patient', render:(v,r)=><div><div style={{fontWeight:600,fontSize:12}}>{v}</div><div style={{fontSize:10,color:'var(--text3)'}}>{r.patient_number}</div></div> },
    { key:'items', label:'Drugs', render: v => <div style={{ display:'flex', flexWrap:'wrap', gap:4 }}>{(v||[]).map((d,i)=><span key={i} style={{ fontSize:10, background:'rgba(255,184,77,0.15)', color:'var(--amber)', borderRadius:99, padding:'1px 7px' }}>{d.drug_name} {d.dose}</span>)}</div> },
    { key:'doctor_name', label:'Prescriber', render: v => <span style={{ fontSize:11 }}>{v}</span> },
    { key:'prescribed_at', label:'Time', render: v => v ? new Date(v).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}) : '—' },
    { key:'status', label:'Status', render: v => <StatusBadge status={v}/> },
    { key:'id', label:'', render:(_,r) => r.status==='Prescribed' ? <Btn size="sm" onClick={e=>{e.stopPropagation();dispense(r.id);}}>Dispense</Btn> : null },
  ];

  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:18 }}>
        <StatCard label="Pending Rx" value={pending.length} color="#ffb84d" icon={Pill}/>
        <StatCard label="Dispensed Today" value={dispensed.length} color="#34d399" icon={Pill}/>
        <StatCard label="Low Stock Items" value={lowStock} color="#ff5b7a" icon={Package}/>
        <StatCard label="Out of Stock" value={outStock} color="#ff5b7a" icon={Package}/>
      </div>

      <Tabs tabs={[{id:'prescriptions',label:'Prescriptions',count:allRx.length},{id:'stock',label:'Drug Stock',count:(stock||[]).length}]} active={tab} onChange={setTab}/>

      <div style={{ marginTop:14 }}>
        {tab==='prescriptions' ? (
          <Card><DataTable columns={rxCols} rows={allRx} loading={rxLoading} keyField="id"/></Card>
        ) : (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(240px,1fr))', gap:10 }}>
            {stockLoading ? <div style={{ gridColumn:'1/-1', textAlign:'center', padding:30, color:'var(--text3)' }}>Loading...</div> :
              (stock||[]).map(s => (
                <div key={s.id} style={{ background:'var(--surface)', border:`1px solid ${statusColor(s.stock_status)}44`, borderRadius:10, padding:'14px 16px' }}>
                  <div style={{ display:'flex', justifyContent:'space-between', marginBottom:5 }}>
                    <span style={{ fontSize:13, fontWeight:600, flex:1 }}>{s.generic_name} {s.strength}</span>
                    <span style={{ fontSize:10, background:`${statusColor(s.stock_status)}20`, color:statusColor(s.stock_status), borderRadius:99, padding:'2px 8px', fontWeight:700, flexShrink:0 }}>{s.stock_status}</span>
                  </div>
                  <div style={{ fontSize:11, color:'var(--text3)', marginBottom:8 }}>{s.category} · {s.formulation}</div>
                  <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, color:'var(--text2)', marginBottom:5 }}>
                    <span>In stock: <b style={{ color:'var(--text)' }}>{s.current_stock}</b></span>
                    <span>Reorder: <b>{s.reorder_level}</b></span>
                  </div>
                  <div style={{ height:4, background:'var(--bg3)', borderRadius:99 }}>
                    <div style={{ height:4, borderRadius:99, width:`${Math.min(100,(s.current_stock/Math.max(1,s.reorder_level))*100)}%`, background:statusColor(s.stock_status) }}/>
                  </div>
                  {s.earliest_expiry && <div style={{ fontSize:10, color:'var(--text3)', marginTop:5 }}>Earliest expiry: {new Date(s.earliest_expiry).toLocaleDateString('en-GB')}</div>}
                </div>
              ))
            }
          </div>
        )}
      </div>
    </div>
  );
}
