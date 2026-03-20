import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Bell, X, AlertTriangle, Info, AlertCircle, CheckCircle, Wifi, WifiOff } from 'lucide-react';
import api from '../utils/api';

const PRIORITY_ICONS  = { critical: AlertCircle, warning: AlertTriangle, info: Info };
const PRIORITY_COLORS = { critical: '#ff5b7a', warning: '#ffb84d', info: '#4f7cff' };

function AlertItem({ alert, onDismiss }) {
  const Icon  = PRIORITY_ICONS[alert.priority]  || Info;
  const color = PRIORITY_COLORS[alert.priority] || '#4f7cff';
  const age   = alert.created_at ? new Date(alert.created_at) : new Date();
  const mins  = Math.round((Date.now() - age.getTime()) / 60000);
  const timeStr = mins < 1 ? 'just now' : mins < 60 ? `${mins}m ago` : `${Math.round(mins/60)}h ago`;

  return (
    <div style={{
      display:'flex', gap:10, padding:'10px 14px',
      borderBottom:'1px solid var(--border)',
      background: alert.priority === 'critical' ? 'rgba(255,91,122,0.04)' : 'transparent',
      animation:'slideIn 0.25s ease',
    }}>
      <div style={{ width:8, height:8, borderRadius:'50%', background:color, marginTop:5, flexShrink:0,
        boxShadow: alert.priority==='critical' ? `0 0 6px ${color}` : 'none' }}/>
      <div style={{ flex:1 }}>
        <div style={{ fontSize:12, fontWeight:600, color:'var(--text)', marginBottom:2 }}>{alert.title}</div>
        {alert.message && <div style={{ fontSize:11, color:'var(--text2)', lineHeight:1.5 }}>{alert.message}</div>}
        <div style={{ display:'flex', alignItems:'center', gap:8, marginTop:4 }}>
          <span style={{ fontSize:10, background:`${color}20`, color, borderRadius:99, padding:'1px 7px', fontWeight:600 }}>
            {alert.priority?.toUpperCase()}
          </span>
          {alert.category && <span style={{ fontSize:10, color:'var(--text3)' }}>{alert.category}</span>}
          <span style={{ fontSize:10, color:'var(--text3)', marginLeft:'auto' }}>{timeStr}</span>
        </div>
      </div>
      <button onClick={() => onDismiss(alert.id)} style={{
        background:'none', border:'none', color:'var(--text3)', cursor:'pointer',
        padding:2, display:'flex', alignItems:'flex-start', flexShrink:0,
      }}>
        <X size={13}/>
      </button>
    </div>
  );
}

export function AlertsPanel({ open, onClose }) {
  const [alerts, setAlerts]       = useState([]);
  const [wsStatus, setWsStatus]   = useState('disconnected'); // connected | disconnected
  const wsRef = useRef(null);

  // Load existing alerts from API
  const loadAlerts = useCallback(async () => {
    try {
      const res = await api.get('/alerts');
      setAlerts(res.data?.data || []);
    } catch {}
  }, []);

  // WebSocket connection
  useEffect(() => {
    if (!open) return;
    loadAlerts();

    const token = localStorage.getItem('uhi_token');
    const wsUrl = `${(process.env.REACT_APP_API_URL||'http://localhost:5001/api').replace('/api','').replace('http','ws')}/ws?token=${token}`;

    try {
      const ws = new window.WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsStatus('connected');
        ws.send(JSON.stringify({ type:'join', room:'alerts' }));
      };

      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.type === 'new_alert') {
            setAlerts(prev => [msg.data, ...prev]);
          }
        } catch {}
      };

      ws.onclose = () => setWsStatus('disconnected');
      ws.onerror = () => setWsStatus('disconnected');

      return () => ws.close();
    } catch {
      setWsStatus('disconnected');
    }
  }, [open, loadAlerts]);

  const dismiss = async (id) => {
    try {
      await api.patch(`/alerts/${id}/read`);
      setAlerts(prev => prev.filter(a => a.id !== id));
    } catch {
      setAlerts(prev => prev.filter(a => a.id !== id));
    }
  };

  const dismissAll = async () => {
    for (const a of alerts) {
      try { await api.patch(`/alerts/${a.id}/read`); } catch {}
    }
    setAlerts([]);
  };

  if (!open) return null;

  const critical = alerts.filter(a => a.priority === 'critical');
  const warning  = alerts.filter(a => a.priority === 'warning');

  return (
    <div style={{
      position:'fixed', top:0, right:0, bottom:0, width:380,
      background:'var(--bg2)', borderLeft:'1px solid var(--border)',
      display:'flex', flexDirection:'column', zIndex:500,
      boxShadow:'-8px 0 40px rgba(0,0,0,0.4)',
      animation:'slideIn 0.25s ease',
    }}>
      {/* Header */}
      <div style={{ padding:'16px 18px', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', gap:10 }}>
        <Bell size={16} color="var(--primary)"/>
        <div style={{ flex:1 }}>
          <div style={{ fontFamily:'var(--font-head)', fontSize:14, fontWeight:700 }}>Alerts &amp; Notifications</div>
          <div style={{ fontSize:11, color:'var(--text3)', display:'flex', alignItems:'center', gap:5, marginTop:2 }}>
            {wsStatus === 'connected'
              ? <><Wifi size={10} color="#34d399"/><span style={{ color:'#34d399' }}>Live</span></>
              : <><WifiOff size={10} color="var(--text3)"/><span>Offline</span></>}
            {alerts.length > 0 && <span style={{ marginLeft:4 }}>· {alerts.length} unread</span>}
          </div>
        </div>
        {alerts.length > 0 && (
          <button onClick={dismissAll} style={{ fontSize:11, color:'var(--text3)', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:6, padding:'4px 10px', cursor:'pointer' }}>
            Clear all
          </button>
        )}
        <button onClick={onClose} style={{ background:'none', border:'none', color:'var(--text3)', cursor:'pointer', padding:2, display:'flex' }}>
          <X size={16}/>
        </button>
      </div>

      {/* Summary badges */}
      {alerts.length > 0 && (
        <div style={{ padding:'10px 18px', display:'flex', gap:8, borderBottom:'1px solid var(--border)', background:'var(--bg3)' }}>
          {critical.length > 0 && <span style={{ fontSize:11, background:'rgba(255,91,122,0.2)', color:'var(--rose)', borderRadius:99, padding:'2px 10px', fontWeight:700 }}>🔴 {critical.length} Critical</span>}
          {warning.length  > 0 && <span style={{ fontSize:11, background:'rgba(255,184,77,0.2)', color:'var(--amber)', borderRadius:99, padding:'2px 10px', fontWeight:700 }}>🟡 {warning.length} Warning</span>}
        </div>
      )}

      {/* Alert list */}
      <div style={{ flex:1, overflowY:'auto' }}>
        {alerts.length === 0 ? (
          <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', height:'100%', gap:12, color:'var(--text3)' }}>
            <CheckCircle size={40} color="var(--text3)"/>
            <div style={{ fontSize:13 }}>All clear — no active alerts</div>
          </div>
        ) : (
          alerts.map(a => <AlertItem key={a.id} alert={a} onDismiss={dismiss}/>)
        )}
      </div>
    </div>
  );
}

// Bell button with badge — drop into the top header
export function AlertBell({ count = 0, onClick }) {
  return (
    <button onClick={onClick} style={{ position:'relative', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:7, padding:7, color:'var(--text2)', display:'flex', cursor:'pointer' }}>
      <Bell size={15}/>
      {count > 0 && (
        <span style={{
          position:'absolute', top:-4, right:-4, minWidth:16, height:16, borderRadius:99,
          background:'var(--rose)', fontSize:9, fontWeight:700, color:'#fff',
          display:'flex', alignItems:'center', justifyContent:'center', padding:'0 3px',
        }}>
          {count > 99 ? '99+' : count}
        </span>
      )}
    </button>
  );
}
