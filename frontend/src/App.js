import React, { useState } from 'react';
import './index.css';
import { AuthProvider, useAuth } from './store/AuthContext';
import { ToastContainer } from './components/UI';
import LoginPage from './pages/LoginPage';

import Dashboard from './modules/Dashboard';
import PatientRegistration from './modules/PatientRegistration';
import QueueManagement from './modules/QueueManagement';
import EMR from './modules/EMR';
import IPDBed from './modules/IPDBed';
import Laboratory from './modules/Laboratory';
import Pharmacy from './modules/Pharmacy';
import OTManagement from './modules/OTManagement';
import Billing from './modules/Billing';
import HRPayroll from './modules/HRPayroll';
import Inventory from './modules/Inventory';
import Reports from './modules/Reports';

import {
  LayoutDashboard, Users, ListOrdered, ClipboardList, BedDouble,
  FlaskConical, Pill, Scissors, Receipt, UserCog, Package,
  BarChart3, ChevronLeft, ChevronRight, Bell, Search, Heart, LogOut, Settings
} from 'lucide-react';

const NAV = [
  { id:'dashboard',    label:'Dashboard',    icon:LayoutDashboard, group:'Overview' },
  { id:'registration', label:'Registration', icon:Users,           group:'Patient Flow' },
  { id:'queue',        label:'Queue',        icon:ListOrdered,     group:'Patient Flow' },
  { id:'emr',          label:'EMR / Clinical',icon:ClipboardList,  group:'Clinical' },
  { id:'ipd',          label:'IPD / Beds',   icon:BedDouble,       group:'Clinical' },
  { id:'lab',          label:'Laboratory',   icon:FlaskConical,    group:'Clinical' },
  { id:'pharmacy',     label:'Pharmacy',     icon:Pill,            group:'Clinical' },
  { id:'ot',           label:'OT Management',icon:Scissors,        group:'Clinical' },
  { id:'billing',      label:'Billing',      icon:Receipt,         group:'Finance' },
  { id:'inventory',    label:'Inventory',    icon:Package,         group:'Admin' },
  { id:'hr',           label:'HR & Payroll', icon:UserCog,         group:'Admin' },
  { id:'reports',      label:'MIS Reports',  icon:BarChart3,       group:'Admin' },
];
const MODULES = {
  dashboard:Dashboard, registration:PatientRegistration, queue:QueueManagement,
  emr:EMR, ipd:IPDBed, lab:Laboratory, pharmacy:Pharmacy, ot:OTManagement,
  billing:Billing, inventory:Inventory, hr:HRPayroll, reports:Reports,
};
const ROLE_MODULES = {
  admin:       null, // all
  doctor:      ['dashboard','registration','queue','emr','ipd','lab','pharmacy','ot','reports'],
  nurse:       ['dashboard','queue','emr','ipd','lab','pharmacy'],
  lab_tech:    ['dashboard','lab'],
  pharmacist:  ['dashboard','pharmacy'],
  receptionist:['dashboard','registration','queue','billing'],
  finance:     ['dashboard','billing','reports'],
  hr:          ['dashboard','hr','reports'],
  inventory:   ['dashboard','inventory'],
};

function HMS() {
  const { user, logout } = useAuth();
  const [active, setActive] = useState('dashboard');
  const [collapsed, setCollapsed] = useState(false);

  const allowed = ROLE_MODULES[user?.role] || null;
  const groups = [...new Set(NAV.map(n => n.group))];
  const ActiveModule = MODULES[active] || Dashboard;
  const activeNav = NAV.find(n => n.id === active);

  const navigate = (id) => {
    if (!allowed || allowed.includes(id)) setActive(id);
  };

  return (
    <div style={{ display:'flex', height:'100vh', overflow:'hidden' }}>
      {/* SIDEBAR */}
      <aside style={{ width:collapsed?64:220, minWidth:collapsed?64:220, background:'var(--bg2)', borderRight:'1px solid var(--border)', display:'flex', flexDirection:'column', transition:'width 0.25s,min-width 0.25s', overflow:'hidden', zIndex:10 }}>
        <div style={{ padding:collapsed?'16px 15px':'16px 18px', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', gap:10, minHeight:58 }}>
          <div style={{ width:32, height:32, borderRadius:8, background:'linear-gradient(135deg,#4f7cff,#00d4b4)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, boxShadow:'0 0 16px rgba(79,124,255,0.35)' }}>
            <Heart size={15} color="#fff" fill="#fff"/>
          </div>
          {!collapsed && <div><div style={{ fontFamily:'var(--font-head)', fontWeight:700, fontSize:13, lineHeight:1.2 }}>CarePulse</div><div style={{ fontSize:9.5, color:'var(--text3)' }}>HMIS · Uganda Heart Institute</div></div>}
        </div>
        <nav style={{ flex:1, overflowY:'auto', overflowX:'hidden', padding:'8px 0' }}>
          {groups.map(group => (
            <div key={group}>
              {!collapsed && <div style={{ padding:'9px 18px 3px', fontSize:9, fontWeight:700, color:'var(--text3)', letterSpacing:'0.12em', textTransform:'uppercase' }}>{group}</div>}
              {NAV.filter(n => n.group===group).map(item => {
                const Icon = item.icon;
                const isActive = active===item.id;
                const isAllowed = !allowed || allowed.includes(item.id);
                return (
                  <button key={item.id} onClick={() => navigate(item.id)} title={collapsed?item.label:''} disabled={!isAllowed} style={{ width:'100%', display:'flex', alignItems:'center', gap:9, padding:collapsed?'9px 0 9px 20px':'8px 18px', background:isActive?'linear-gradient(90deg,rgba(79,124,255,0.14),transparent)':'transparent', border:'none', color:isActive?'var(--primary-light)':isAllowed?'var(--text2)':'var(--text3)', cursor:isAllowed?'pointer':'not-allowed', transition:'all 0.15s', textAlign:'left', borderLeft:isActive?'2px solid var(--primary)':'2px solid transparent', opacity:isAllowed?1:0.4 }}>
                    <Icon size={16} style={{ flexShrink:0 }}/>
                    {!collapsed && <span style={{ fontSize:13, fontWeight:isActive?600:400, whiteSpace:'nowrap' }}>{item.label}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div style={{ padding:'8px 10px', borderTop:'1px solid var(--border)' }}>
          {!collapsed && (
            <div style={{ display:'flex', alignItems:'center', gap:8, padding:'8px 10px', background:'var(--surface)', borderRadius:8, marginBottom:8 }}>
              <div style={{ width:26, height:26, borderRadius:'50%', background:'linear-gradient(135deg,#4f7cff,#a78bfa)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:10, fontWeight:700, flexShrink:0 }}>
                {user?.name?.split(' ').map(n=>n[0]).join('').slice(0,2)||'?'}
              </div>
              <div style={{ flex:1, overflow:'hidden' }}>
                <div style={{ fontSize:11, fontWeight:600, color:'var(--text)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{user?.name}</div>
                <div style={{ fontSize:9.5, color:'var(--text3)', textTransform:'capitalize' }}>{user?.role}</div>
              </div>
              <button onClick={logout} title="Logout" style={{ background:'none', border:'none', color:'var(--text3)', cursor:'pointer', padding:2, display:'flex' }}><LogOut size={13}/></button>
            </div>
          )}
          <button onClick={() => setCollapsed(!collapsed)} style={{ width:'100%', borderRadius:7, padding:'7px', border:'1px solid var(--border)', background:'var(--surface)', color:'var(--text2)', display:'flex', alignItems:'center', justifyContent:'center', gap:6, fontSize:12 }}>
            {collapsed?<ChevronRight size={14}/>:<><ChevronLeft size={14}/><span>Collapse</span></>}
          </button>
        </div>
      </aside>

      {/* MAIN */}
      <div style={{ flex:1, display:'flex', flexDirection:'column', overflow:'hidden' }}>
        <header style={{ height:52, minHeight:52, background:'var(--bg2)', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', padding:'0 18px', gap:12 }}>
          <div style={{ flex:1 }}>
            <h1 style={{ fontFamily:'var(--font-head)', fontSize:14, fontWeight:700 }}>{activeNav?.label}</h1>
            <div style={{ fontSize:10, color:'var(--text3)' }}>Uganda Heart Institute</div>
          </div>
          <div style={{ position:'relative', display:'flex', alignItems:'center' }}>
            <Search size={13} style={{ position:'absolute', left:9, color:'var(--text3)' }}/>
            <input placeholder="Search patients, records..." style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:7, padding:'6px 12px 6px 28px', color:'var(--text)', fontSize:12, width:190, outline:'none' }}/>
          </div>
          <button style={{ position:'relative', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:7, padding:7, color:'var(--text2)', display:'flex' }}>
            <Bell size={15}/>
            <span style={{ position:'absolute', top:-3, right:-3, width:14, height:14, borderRadius:'50%', background:'var(--rose)', fontSize:8, fontWeight:700, color:'#fff', display:'flex', alignItems:'center', justifyContent:'center' }}>4</span>
          </button>
        </header>
        <main style={{ flex:1, overflow:'hidden', background:'var(--bg)' }} key={active} className="animate-in">
          <ActiveModule />
        </main>
      </div>
    </div>
  );
}

function AppInner() {
  const { user, loading } = useAuth();
  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', background:'var(--bg)' }}>
      <div style={{ textAlign:'center' }}>
        <div style={{ width:48, height:48, border:'3px solid transparent', borderTopColor:'var(--primary)', borderRadius:'50%', animation:'spin 0.7s linear infinite', margin:'0 auto 16px' }}/>
        <div style={{ fontSize:13, color:'var(--text3)' }}>Loading CarePulse...</div>
      </div>
    </div>
  );
  return user ? <HMS /> : <LoginPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastContainer/>
      <AppInner/>
    </AuthProvider>
  );
}
