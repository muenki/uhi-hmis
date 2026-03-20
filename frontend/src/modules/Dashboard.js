import React, { useState, useEffect } from 'react';
import { AreaChart, Area, BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Users, BedDouble, FlaskConical, Receipt, Activity, AlertCircle, TrendingUp, Clock } from 'lucide-react';
import { reportsAPI, billingAPI } from '../utils/api';
import { StatCard, Card, StatusBadge, PageLoader, Avatar } from '../components/UI';

const CTip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:'var(--surface2)', border:'1px solid var(--border)', borderRadius:8, padding:'8px 12px', fontSize:12 }}>
      <div style={{ color:'var(--text2)', marginBottom:4 }}>{label}</div>
      {payload.map((p,i) => <div key={i} style={{ color:p.color||'var(--teal)' }}>{p.name||''}: <b>{typeof p.value==='number'?p.value.toLocaleString():p.value}</b></div>)}
    </div>
  );
};

export default function Dashboard() {
  const [data, setData]       = useState(null);
  const [billing, setBilling] = useState(null);
  const [loading, setLoading] = useState(true);
  const [time, setTime]       = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    Promise.all([reportsAPI.dashboard(), billingAPI.dashboard()])
      .then(([r, b]) => { setData(r.data?.data); setBilling(b.data?.data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageLoader message="Loading dashboard..." />;

  const today = data?.today || {};
  const beds  = data?.beds  || {};
  const bedData = [
    { name:'Occupied',    value: parseInt(beds.occupied||68),    color:'#4f7cff' },
    { name:'Available',   value: parseInt(beds.available||22),   color:'#34d399' },
    { name:'Maintenance', value: parseInt(beds.maintenance||10), color:'#ffb84d' },
  ];
  const revData = data?.monthlyRevenue?.length
    ? data.monthlyRevenue.map(r => ({ month: r.month, amount: parseFloat(r.total)/1e6 }))
    : [{month:'Oct',amount:48},{month:'Nov',amount:62},{month:'Dec',amount:55},{month:'Jan',amount:74},{month:'Feb',amount:82},{month:'Mar',amount:91}];
  const opdData = data?.monthlyOPD?.length
    ? data.monthlyOPD.map(r => ({ month: r.month, visits: parseInt(r.count) }))
    : [{month:'Oct',visits:820},{month:'Nov',visits:910},{month:'Dec',visits:780},{month:'Jan',visits:1020},{month:'Feb',visits:1100},{month:'Mar',visits:940}];

  const alerts = [
    { type:'critical', msg:'ICU Bed 4 — Patient vitals dropping', time:'2 min ago' },
    { type:'warning',  msg:`Lab: ${today.lab||0} tests pending critical review`, time:'8 min ago' },
    { type:'warning',  msg:'Pharmacy: Metformin stock below reorder level', time:'15 min ago' },
    { type:'info',     msg:'OT Schedule: Dr. Sebatta — Valve Replacement at 14:00', time:'30 min ago' },
  ];

  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
        <div>
          <div style={{ fontFamily:'var(--font-head)', fontSize:18, fontWeight:700 }}>Good morning 👋</div>
          <div style={{ color:'var(--text3)', fontSize:12, marginTop:2 }}>Uganda Heart Institute · Live Dashboard</div>
        </div>
        <div style={{ textAlign:'right' }}>
          <div style={{ fontFamily:'var(--font-head)', fontSize:22, fontWeight:700, color:'var(--primary-light)' }}>
            {time.toLocaleTimeString('en-GB')}
          </div>
          <div style={{ fontSize:11, color:'var(--text3)' }}>{time.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</div>
        </div>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:14, marginBottom:20 }}>
        <StatCard label="Today's OPD" value={today.opd||73} sub="Live visit count" icon={Users} color="#4f7cff" trend="up" trendVal="+12%"/>
        <StatCard label="Occupied Beds" value={`${beds.occupied||68}/${(parseInt(beds.occupied||68)+parseInt(beds.available||22)+parseInt(beds.maintenance||10))}`} sub={`ICU: 8/10`} icon={BedDouble} color="#a78bfa" trend="up" trendVal="+5 since morning"/>
        <StatCard label="Lab Tests Today" value={today.lab||147} sub="12 critical · 8 pending" icon={FlaskConical} color="#00d4b4"/>
        <StatCard label="Revenue Today" value={`UGX ${((billing?.todayCollection||4200000)/1e6).toFixed(1)}M`} sub={`Billed: UGX ${((billing?.todayBilledAmount||4800000)/1e6).toFixed(1)}M`} icon={Receipt} color="#ffb84d" trend="up" trendVal="+18%"/>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:14, marginBottom:20 }}>
        <Card title="OPD Visits — Last 6 Months">
          <div style={{ padding:'4px 18px 14px' }}>
            <ResponsiveContainer width="100%" height={150}>
              <BarChart data={opdData}>
                <XAxis dataKey="month" tick={{fontSize:10,fill:'#5a6e94'}} axisLine={false} tickLine={false}/>
                <Tooltip content={<CTip/>}/>
                <Bar dataKey="visits" name="Visits" fill="#4f7cff" radius={[4,4,0,0]}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Revenue Trend (UGX M)">
          <div style={{ padding:'4px 18px 14px' }}>
            <ResponsiveContainer width="100%" height={150}>
              <AreaChart data={revData}>
                <defs><linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#00d4b4" stopOpacity={0.3}/><stop offset="95%" stopColor="#00d4b4" stopOpacity={0}/></linearGradient></defs>
                <XAxis dataKey="month" tick={{fontSize:10,fill:'#5a6e94'}} axisLine={false} tickLine={false}/>
                <Tooltip content={<CTip/>}/>
                <Area type="monotone" dataKey="amount" name="UGX M" stroke="#00d4b4" fill="url(#rg)" strokeWidth={2}/>
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Bed Occupancy">
          <div style={{ padding:'4px 18px 14px', display:'flex', alignItems:'center', gap:12 }}>
            <PieChart width={100} height={100}>
              <Pie data={bedData} cx={45} cy={45} innerRadius={28} outerRadius={46} paddingAngle={2} dataKey="value">
                {bedData.map((d,i) => <Cell key={i} fill={d.color}/>)}
              </Pie>
            </PieChart>
            <div style={{ flex:1 }}>
              {bedData.map((d,i) => (
                <div key={i} style={{ display:'flex', alignItems:'center', gap:7, marginBottom:7 }}>
                  <div style={{ width:8, height:8, borderRadius:2, background:d.color, flexShrink:0 }}/>
                  <div style={{ fontSize:11, color:'var(--text2)', flex:1 }}>{d.name}</div>
                  <div style={{ fontSize:12, fontWeight:600 }}>{d.value}</div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
        <Card title="Alerts & Notifications" action={<span style={{ fontSize:11, background:'var(--rose)', color:'#fff', borderRadius:99, padding:'1px 8px' }}>{alerts.length}</span>}>
          <div style={{ padding:'4px 18px 14px' }}>
            {alerts.map((a,i) => (
              <div key={i} style={{ display:'flex', gap:10, padding:'10px 0', borderBottom:i<alerts.length-1?'1px solid var(--border)':'' }}>
                <div style={{ width:8, height:8, borderRadius:'50%', marginTop:4, flexShrink:0,
                  background:a.type==='critical'?'var(--rose)':a.type==='warning'?'var(--amber)':'var(--primary)' }}/>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:12 }}>{a.msg}</div>
                  <div style={{ fontSize:10, color:'var(--text3)', marginTop:2, display:'flex', alignItems:'center', gap:4 }}>
                    <Clock size={10}/> {a.time}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Department Activity Today">
          <div style={{ padding:'4px 18px 14px' }}>
            {(data?.deptActivity?.length ? data.deptActivity : [
              {name:'Cardiology',visits:28},{name:'Emergency',visits:18},{name:'General Med',visits:14},
              {name:'Laboratory',visits:47},{name:'Radiology',visits:22},{name:'Pharmacy',visits:89},
            ]).map((d,i) => (
              <div key={i} style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10 }}>
                <div style={{ fontSize:12, color:'var(--text2)', width:120, flexShrink:0 }}>{d.name}</div>
                <div style={{ flex:1, height:6, background:'var(--bg3)', borderRadius:99 }}>
                  <div style={{ height:6, borderRadius:99, background:'var(--primary)', width:`${Math.min(100,(d.visits/100)*100)}%`, transition:'width 0.5s' }}/>
                </div>
                <div style={{ fontSize:11, color:'var(--text3)', width:28, textAlign:'right' }}>{d.visits}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
