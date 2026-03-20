import React from 'react';
import { AreaChart, Area, BarChart, Bar, XAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { BarChart3, TrendingUp, Download } from 'lucide-react';
import { reportsAPI } from '../utils/api';
import { useFetch } from '../hooks/useFetch';
import { Card, StatCard, Btn, PageLoader } from '../components/UI';

const CTip = ({ active, payload, label }) => {
  if (!active||!payload?.length) return null;
  return <div style={{ background:'var(--surface2)', border:'1px solid var(--border)', borderRadius:8, padding:'8px 12px', fontSize:12 }}>
    <div style={{ color:'var(--text2)', marginBottom:3 }}>{label}</div>
    {payload.map((p,i)=><div key={i} style={{ color:p.color||'var(--teal)' }}>{p.value?.toLocaleString?.()??p.value}</div>)}
  </div>;
};

export default function Reports() {
  const { data, loading } = useFetch(reportsAPI.dashboard, [], { initialData:{today:{},beds:{},monthlyRevenue:[],monthlyOPD:[],deptActivity:[]} });

  if (loading) return <PageLoader/>;
  const today = data?.today||{};
  const revData = (data?.monthlyRevenue||[]).map(r=>({ month:r.month, amount:parseFloat(r.total)/1e6 }));
  const opdData = (data?.monthlyOPD||[]).map(r=>({ month:r.month, visits:parseInt(r.count) }));

  const QUICK_REPORTS = [
    'Daily OPD Summary','IPD Census Report','Lab TAT Report','Revenue Summary',
    'Drug Consumption','HR Attendance','Bed Occupancy','Insurance Claims',
    'Discharge Summary','Patient Statistics','Staff Payroll','Inventory Status',
  ];

  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:20 }}>
        <StatCard label="Today OPD" value={today.opd||0} color="var(--primary)" icon={TrendingUp} trend="up" trendVal="+12%"/>
        <StatCard label="Current IPD" value={today.ipd||0} color="#a78bfa" icon={TrendingUp}/>
        <StatCard label="Today Revenue" value={today.revenue ? `UGX ${(today.revenue/1e6).toFixed(1)}M` : 'UGX 0'} color="#34d399" icon={TrendingUp} trend="up" trendVal="+18%"/>
        <StatCard label="Month Revenue" value={data?.monthRevenue ? `UGX ${(data.monthRevenue/1e6).toFixed(1)}M` : 'UGX 0'} color="#ffb84d" icon={TrendingUp}/>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:16 }}>
        <Card title="OPD Visits — Last 6 Months">
          <div style={{ padding:'4px 18px 14px' }}>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={opdData.length?opdData:[{month:'—',visits:0}]}>
                <XAxis dataKey="month" tick={{fontSize:10,fill:'#5a6e94'}} axisLine={false} tickLine={false}/>
                <Tooltip content={<CTip/>}/>
                <Bar dataKey="visits" name="Visits" fill="#4f7cff" radius={[5,5,0,0]}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Revenue Trend — UGX Millions">
          <div style={{ padding:'4px 18px 14px' }}>
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={revData.length?revData:[{month:'—',amount:0}]}>
                <defs><linearGradient id="rg3" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#34d399" stopOpacity={0.3}/><stop offset="95%" stopColor="#34d399" stopOpacity={0}/></linearGradient></defs>
                <XAxis dataKey="month" tick={{fontSize:10,fill:'#5a6e94'}} axisLine={false} tickLine={false}/>
                <Tooltip content={<CTip/>}/>
                <Area type="monotone" dataKey="amount" name="UGX M" stroke="#34d399" fill="url(#rg3)" strokeWidth={2}/>
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card title="Department Activity Today" style={{ marginBottom:14 }}>
        <div style={{ padding:'8px 18px 14px' }}>
          {(data?.deptActivity?.length ? data.deptActivity : [
            {name:'Cardiology',visits:28},{name:'Emergency',visits:18},{name:'General Med',visits:14},
          ]).map((d,i) => (
            <div key={i} style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10 }}>
              <div style={{ fontSize:12, color:'var(--text2)', width:130, flexShrink:0 }}>{d.name}</div>
              <div style={{ flex:1, height:5, background:'var(--bg3)', borderRadius:99 }}>
                <div style={{ height:5, borderRadius:99, background:'var(--primary)', width:`${Math.min(100,(d.visits/100)*100)}%` }}/>
              </div>
              <div style={{ fontSize:11, color:'var(--text3)', width:28, textAlign:'right' }}>{d.visits}</div>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Quick Reports">
        <div style={{ padding:'8px 18px 16px', display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:9 }}>
          {QUICK_REPORTS.map(r => (
            <button key={r} style={{ background:'var(--bg3)', border:'1px solid var(--border)', borderRadius:8, padding:'10px 12px', color:'var(--text2)', fontSize:12, cursor:'pointer', textAlign:'left', display:'flex', alignItems:'center', gap:6 }}
              onClick={() => alert(`Generating: ${r}`)}>
              <Download size={12} color="var(--primary)"/>{r}
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
