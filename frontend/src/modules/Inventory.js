import React, { useState } from 'react';
import { Package } from 'lucide-react';
import { inventoryAPI } from '../utils/api';
import { useFetch } from '../hooks/useFetch';
import { SearchInput, Btn, Card, StatCard, Tabs, PageLoader } from '../components/UI';

export default function Inventory() {
  const [search, setSearch] = useState('');
  const [showLow, setShowLow] = useState(false);
  const { data: items = [], loading } = useFetch(() => inventoryAPI.items({ search, lowStock:showLow }), [search, showLow]);
  const { data: pos = [], loading: posLoading } = useFetch(inventoryAPI.pos);

  const arr = Array.isArray(items) ? items : (items?.data||[]);
  const statusColor = s => s==='Out'?'var(--rose)':s==='Low'?'var(--amber)':'var(--green)';
  const low = arr.filter(i=>i.stock_status==='Low').length;
  const out = arr.filter(i=>i.stock_status==='Out').length;
  const posArr = Array.isArray(pos) ? pos : (pos?.data||[]);

  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:18 }}>
        <StatCard label="Total SKUs" value={arr.length} color="var(--primary)" icon={Package}/>
        <StatCard label="Low Stock" value={low} color="#ffb84d" icon={Package}/>
        <StatCard label="Out of Stock" value={out} color="#ff5b7a" icon={Package}/>
        <StatCard label="Pending POs" value={posArr.filter(p=>p.status==='Submitted').length} color="#a78bfa" icon={Package}/>
      </div>
      <div style={{ display:'flex', gap:10, marginBottom:14, alignItems:'center' }}>
        <SearchInput value={search} onChange={setSearch} placeholder="Search items..." style={{ maxWidth:280 }}/>
        <button onClick={()=>setShowLow(!showLow)} style={{ padding:'7px 14px', borderRadius:8, border:'none', background:showLow?'var(--amber)':'var(--surface)', color:showLow?'#000':'var(--text2)', fontSize:12, fontWeight:600, cursor:'pointer' }}>
          {showLow?'Show All':'Low Stock Only'}
        </button>
      </div>
      {loading ? <PageLoader/> : (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(240px,1fr))', gap:10 }}>
          {arr.map(item => (
            <div key={item.id} style={{ background:'var(--surface)', border:`1px solid ${statusColor(item.stock_status)}44`, borderRadius:10, padding:'14px 16px' }}>
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:5 }}>
                <span style={{ fontSize:13, fontWeight:600, flex:1, paddingRight:8 }}>{item.name}</span>
                <span style={{ fontSize:10, background:`${statusColor(item.stock_status)}20`, color:statusColor(item.stock_status), borderRadius:99, padding:'2px 8px', fontWeight:700, flexShrink:0 }}>{item.stock_status}</span>
              </div>
              <div style={{ fontSize:11, color:'var(--text3)', marginBottom:8 }}>{item.category} · {item.unit}</div>
              <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, color:'var(--text2)', marginBottom:5 }}>
                <span>Stock: <b style={{ color:'var(--text)' }}>{item.current_stock} {item.unit}</b></span>
                <span>Reorder: {item.reorder_level}</span>
              </div>
              <div style={{ height:4, background:'var(--bg3)', borderRadius:99 }}>
                <div style={{ height:4, borderRadius:99, width:`${Math.min(100,(item.current_stock/Math.max(1,item.reorder_level))*100)}%`, background:statusColor(item.stock_status) }}/>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
