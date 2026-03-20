import React, { useEffect, useRef, useState } from 'react';
import { X, CheckCircle, AlertCircle, Info, AlertTriangle, Loader, ChevronLeft, ChevronRight, Search } from 'lucide-react';

// ── Toast notification system ────────────────────────────────
let _addToast = null;
export const toast = {
  success: (msg) => _addToast?.({ type: 'success', msg }),
  error:   (msg) => _addToast?.({ type: 'error',   msg }),
  info:    (msg) => _addToast?.({ type: 'info',    msg }),
  warn:    (msg) => _addToast?.({ type: 'warn',    msg }),
};

export function ToastContainer() {
  const [toasts, setToasts] = useState([]);
  useEffect(() => {
    _addToast = (t) => {
      const id = Date.now();
      setToasts(prev => [...prev, { ...t, id }]);
      setTimeout(() => setToasts(prev => prev.filter(x => x.id !== id)), 4000);
    };
  }, []);

  const icons = { success: CheckCircle, error: AlertCircle, info: Info, warn: AlertTriangle };
  const colors = { success: '#34d399', error: '#ff5b7a', info: '#4f7cff', warn: '#ffb84d' };

  return (
    <div style={{ position:'fixed', top:18, right:18, zIndex:9999, display:'flex', flexDirection:'column', gap:8 }}>
      {toasts.map(t => {
        const Icon = icons[t.type] || Info;
        const color = colors[t.type] || '#4f7cff';
        return (
          <div key={t.id} style={{
            display:'flex', alignItems:'center', gap:10, padding:'12px 16px',
            background:'var(--surface2)', border:`1px solid ${color}44`, borderRadius:10,
            boxShadow:'0 4px 24px rgba(0,0,0,0.4)', minWidth:280, maxWidth:380,
            animation:'fadeIn 0.2s ease',
          }}>
            <Icon size={16} color={color} style={{ flexShrink:0 }} />
            <span style={{ fontSize:13, color:'var(--text)', flex:1 }}>{t.msg}</span>
          </div>
        );
      })}
    </div>
  );
}

// ── Modal ────────────────────────────────────────────────────
export function Modal({ open, onClose, title, children, width = 600, footer }) {
  const overlayRef = useRef(null);
  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    if (open) document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div ref={overlayRef} onClick={(e) => { if (e.target === overlayRef.current) onClose?.(); }} style={{
      position:'fixed', inset:0, background:'rgba(0,0,0,0.65)', zIndex:1000,
      display:'flex', alignItems:'center', justifyContent:'center', padding:20,
    }}>
      <div style={{
        background:'var(--bg2)', border:'1px solid var(--border)', borderRadius:14,
        width:'100%', maxWidth:width, maxHeight:'90vh', display:'flex', flexDirection:'column',
        boxShadow:'0 20px 60px rgba(0,0,0,0.6)', animation:'fadeIn 0.2s ease',
      }}>
        <div style={{ display:'flex', alignItems:'center', padding:'16px 20px', borderBottom:'1px solid var(--border)' }}>
          <h2 style={{ fontFamily:'var(--font-head)', fontSize:15, fontWeight:700, flex:1 }}>{title}</h2>
          <button onClick={onClose} style={{ background:'none', border:'none', color:'var(--text3)', cursor:'pointer', padding:4 }}>
            <X size={18} />
          </button>
        </div>
        <div style={{ flex:1, overflowY:'auto', padding:20 }}>{children}</div>
        {footer && (
          <div style={{ padding:'14px 20px', borderTop:'1px solid var(--border)', display:'flex', gap:10, justifyContent:'flex-end' }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Spinner ──────────────────────────────────────────────────
export function Spinner({ size = 20, color = 'var(--primary)' }) {
  return (
    <div style={{ width:size, height:size, border:`2px solid transparent`, borderTopColor:color,
      borderRadius:'50%', animation:'spin 0.7s linear infinite', flexShrink:0 }} />
  );
}

export function PageLoader({ message = 'Loading...' }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
      height:'100%', gap:14, color:'var(--text2)' }}>
      <Spinner size={36} />
      <span style={{ fontSize:13 }}>{message}</span>
    </div>
  );
}

// ── Badge ────────────────────────────────────────────────────
export function Badge({ label, color = '#4f7cff', dot = false }) {
  return (
    <span style={{
      display:'inline-flex', alignItems:'center', gap:5,
      fontSize:11, fontWeight:600, borderRadius:99,
      padding: dot ? '2px 8px 2px 6px' : '2px 10px',
      background:`${color}22`, color,
    }}>
      {dot && <span style={{ width:6, height:6, borderRadius:'50%', background:color }}/>}
      {label}
    </span>
  );
}

// ── Status Badge shortcuts ────────────────────────────────────
const STATUS_COLORS = {
  Active:'#34d399', Admitted:'#4f7cff', Discharged:'#5a6e94', Deceased:'#ff5b7a',
  Paid:'#34d399', Partial:'#ffb84d', Billed:'#4f7cff', Cancelled:'#5a6e94', Unpaid:'#ff5b7a',
  Completed:'#34d399', 'In Progress':'#4f7cff', Scheduled:'#ffb84d', Postponed:'#5a6e94',
  Pending:'#ffb84d', Approved:'#34d399', Rejected:'#ff5b7a',
  OK:'#34d399', Low:'#ffb84d', Out:'#ff5b7a',
  Routine:'#4f7cff', Urgent:'#ffb84d', Critical:'#ff5b7a',
  OPD:'#4f7cff', IPD:'#a78bfa', Emergency:'#ff5b7a', Referral:'#00d4b4',
  normal:'#34d399', abnormal:'#ff5b7a',
};
export function StatusBadge({ status }) {
  const color = STATUS_COLORS[status] || '#5a6e94';
  return <Badge label={status} color={color} dot />;
}

// ── Card ─────────────────────────────────────────────────────
export function Card({ title, subtitle, children, action, style: s = {}, accent }) {
  return (
    <div style={{
      background:'var(--surface)', border:'1px solid var(--border)', borderRadius:'var(--r2)',
      overflow:'hidden', position:'relative', ...s
    }}>
      {accent && <div style={{ height:2, background:`linear-gradient(90deg,${accent},transparent)` }}/>}
      {(title || action) && (
        <div style={{ padding:'14px 18px', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center' }}>
          <div style={{ flex:1 }}>
            {title && <div style={{ fontFamily:'var(--font-head)', fontSize:13, fontWeight:700 }}>{title}</div>}
            {subtitle && <div style={{ fontSize:11, color:'var(--text3)', marginTop:2 }}>{subtitle}</div>}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

// ── Form fields ───────────────────────────────────────────────
export function Field({ label, required, error, children, half }) {
  return (
    <div style={{ marginBottom: 14, gridColumn: half ? 'span 1' : undefined }}>
      {label && (
        <label style={{ display:'block', fontSize:11, color:'var(--text2)', marginBottom:5, fontWeight:600 }}>
          {label}{required && <span style={{ color:'var(--rose)', marginLeft:2 }}>*</span>}
        </label>
      )}
      {children}
      {error && <div style={{ fontSize:11, color:'var(--rose)', marginTop:4 }}>{error}</div>}
    </div>
  );
}

const inputStyle = {
  width:'100%', background:'var(--bg3)', border:'1px solid var(--border2)',
  borderRadius:7, padding:'8px 11px', color:'var(--text)', fontSize:13,
  outline:'none', boxSizing:'border-box',
};

export const Input = React.forwardRef(({ style: s, ...props }, ref) => (
  <input ref={ref} {...props} style={{ ...inputStyle, ...s }} />
));

export const Textarea = ({ rows = 3, style: s, ...props }) => (
  <textarea {...props} rows={rows} style={{ ...inputStyle, resize:'vertical', ...s }} />
);

export function Select({ children, style: s, ...props }) {
  return (
    <select {...props} style={{ ...inputStyle, ...s }}>
      {children}
    </select>
  );
}

// ── Btn ───────────────────────────────────────────────────────
export function Btn({ children, onClick, variant = 'primary', disabled, loading: isLoading, icon: Icon, size = 'md', style: s = {} }) {
  const variants = {
    primary:  { background:'var(--primary)', border:'none', color:'#fff' },
    secondary:{ background:'var(--surface)', border:'1px solid var(--border)', color:'var(--text2)' },
    danger:   { background:'rgba(255,91,122,0.15)', border:'1px solid rgba(255,91,122,0.3)', color:'var(--rose)' },
    ghost:    { background:'transparent', border:'none', color:'var(--text2)' },
    success:  { background:'rgba(52,211,153,0.15)', border:'1px solid rgba(52,211,153,0.3)', color:'#34d399' },
  };
  const sizes = { sm:'5px 12px', md:'8px 16px', lg:'10px 22px' };
  return (
    <button onClick={onClick} disabled={disabled || isLoading} style={{
      ...variants[variant], borderRadius:8, padding:sizes[size],
      fontSize: size==='sm'?11:13, fontWeight:600, cursor: (disabled||isLoading)?'not-allowed':'pointer',
      display:'inline-flex', alignItems:'center', gap:6, opacity:(disabled||isLoading)?0.6:1,
      transition:'opacity 0.15s', ...s
    }}>
      {isLoading ? <Spinner size={14} color="currentColor" /> : Icon ? <Icon size={14}/> : null}
      {children}
    </button>
  );
}

// ── Data Table ────────────────────────────────────────────────
export function DataTable({ columns, rows, onRow, loading, emptyText = 'No records found', keyField = 'id' }) {
  if (loading) return <PageLoader />;
  return (
    <div style={{ overflowX:'auto' }}>
      <table style={{ width:'100%', borderCollapse:'collapse' }}>
        <thead>
          <tr style={{ background:'var(--surface2)', borderBottom:'1px solid var(--border)' }}>
            {columns.map(c => (
              <th key={c.key} style={{
                padding:'10px 14px', textAlign:'left', fontSize:11, color:'var(--text2)',
                fontWeight:600, letterSpacing:'0.04em', whiteSpace:'nowrap', width: c.width,
              }}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {!rows?.length ? (
            <tr><td colSpan={columns.length} style={{ padding:'40px 14px', textAlign:'center', color:'var(--text3)', fontSize:13 }}>{emptyText}</td></tr>
          ) : rows.map((row, i) => (
            <tr key={row[keyField] || i}
              onClick={() => onRow?.(row)}
              style={{
                borderBottom:'1px solid var(--border)',
                cursor: onRow ? 'pointer' : 'default',
                background: i%2===0?'transparent':'rgba(255,255,255,0.01)',
              }}
              onMouseEnter={e => { if (onRow) e.currentTarget.style.background='rgba(79,124,255,0.06)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = i%2===0?'transparent':'rgba(255,255,255,0.01)'; }}
            >
              {columns.map(c => (
                <td key={c.key} style={{ padding:'10px 14px', fontSize:12, color:'var(--text)', verticalAlign:'middle' }}>
                  {c.render ? c.render(row[c.key], row) : (row[c.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Pagination ────────────────────────────────────────────────
export function Pagination({ page, pages, total, limit, onPage }) {
  if (pages <= 1) return null;
  return (
    <div style={{ display:'flex', alignItems:'center', gap:10, padding:'12px 16px', borderTop:'1px solid var(--border)', fontSize:12, color:'var(--text2)' }}>
      <span>Showing {(page-1)*limit + 1}–{Math.min(page*limit, total)} of {total}</span>
      <div style={{ marginLeft:'auto', display:'flex', gap:6 }}>
        <button onClick={() => onPage(page-1)} disabled={page===1} style={{ padding:'4px 10px', borderRadius:6, border:'1px solid var(--border)', background:'var(--surface)', color:'var(--text2)', cursor:page===1?'not-allowed':'pointer', opacity:page===1?0.4:1 }}>
          <ChevronLeft size={14}/>
        </button>
        {Array.from({length:Math.min(5,pages)},(_,i)=>{
          const p = page<=3?i+1:page-2+i;
          if (p<1||p>pages) return null;
          return (
            <button key={p} onClick={()=>onPage(p)} style={{ padding:'4px 10px', borderRadius:6, border:'1px solid var(--border)', background:p===page?'var(--primary)':'var(--surface)', color:p===page?'#fff':'var(--text2)', cursor:'pointer' }}>{p}</button>
          );
        })}
        <button onClick={() => onPage(page+1)} disabled={page===pages} style={{ padding:'4px 10px', borderRadius:6, border:'1px solid var(--border)', background:'var(--surface)', color:'var(--text2)', cursor:page===pages?'not-allowed':'pointer', opacity:page===pages?0.4:1 }}>
          <ChevronRight size={14}/>
        </button>
      </div>
    </div>
  );
}

// ── Search input ─────────────────────────────────────────────
export function SearchInput({ value, onChange, placeholder = 'Search...', style: s }) {
  return (
    <div style={{ position:'relative', ...s }}>
      <Search size={13} style={{ position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', color:'var(--text3)', pointerEvents:'none' }}/>
      <Input value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} style={{ paddingLeft:30 }}/>
    </div>
  );
}

// ── Avatar ────────────────────────────────────────────────────
export function Avatar({ name = '', size = 32, color = 'var(--primary)' }) {
  const initials = name.split(' ').slice(0,2).map(n=>n[0]?.toUpperCase()||'').join('');
  return (
    <div style={{
      width:size, height:size, borderRadius:Math.round(size*0.25),
      background:`${color}22`, border:`1px solid ${color}44`,
      display:'flex', alignItems:'center', justifyContent:'center',
      fontSize:Math.round(size*0.35), fontWeight:700, color, flexShrink:0,
    }}>
      {initials || '?'}
    </div>
  );
}

// ── Stat card ─────────────────────────────────────────────────
export function StatCard({ label, value, sub, icon: Icon, color = '#4f7cff', trend, trendVal }) {
  return (
    <div style={{
      background:'var(--surface)', border:'1px solid var(--border)',
      borderRadius:'var(--r2)', padding:'16px 18px', position:'relative', overflow:'hidden',
    }}>
      <div style={{ position:'absolute', top:0, left:0, right:0, height:2, background:`linear-gradient(90deg,${color},transparent)` }}/>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
        <div>
          <div style={{ fontSize:11, color:'var(--text2)', marginBottom:6 }}>{label}</div>
          <div style={{ fontFamily:'var(--font-head)', fontSize:26, fontWeight:700, color:'var(--text)', lineHeight:1 }}>{value}</div>
          {sub && <div style={{ fontSize:11, color:'var(--text3)', marginTop:4 }}>{sub}</div>}
        </div>
        {Icon && (
          <div style={{ width:40, height:40, borderRadius:10, background:`${color}18`, display:'flex', alignItems:'center', justifyContent:'center' }}>
            <Icon size={19} color={color}/>
          </div>
        )}
      </div>
      {trendVal && (
        <div style={{ display:'flex', alignItems:'center', gap:4, marginTop:10, fontSize:11 }}>
          <span style={{ color: trend==='up'?'#34d399':'#ff5b7a' }}>
            {trend==='up'?'↑':'↓'} {trendVal}
          </span>
          <span style={{ color:'var(--text3)' }}>vs last week</span>
        </div>
      )}
    </div>
  );
}

// ── Section tabs ──────────────────────────────────────────────
export function Tabs({ tabs, active, onChange }) {
  return (
    <div style={{ display:'flex', borderBottom:'1px solid var(--border)', gap:0, overflowX:'auto' }}>
      {tabs.map(t => (
        <button key={t.id} onClick={() => onChange(t.id)} style={{
          padding:'9px 18px', border:'none',
          borderBottom: active===t.id ? '2px solid var(--primary)' : '2px solid transparent',
          background:'transparent',
          color: active===t.id ? 'var(--primary-light)' : 'var(--text2)',
          fontSize:12, fontWeight: active===t.id ? 600 : 400,
          cursor:'pointer', whiteSpace:'nowrap', transition:'all 0.15s',
        }}>
          {t.label}
          {t.count != null && (
            <span style={{ marginLeft:6, fontSize:10, background:active===t.id?'var(--primary)':'var(--surface2)', color:active===t.id?'#fff':'var(--text3)', borderRadius:99, padding:'1px 6px' }}>
              {t.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, subtitle, action }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'60px 20px', gap:12 }}>
      {Icon && <Icon size={40} color="var(--text3)"/>}
      <div style={{ fontFamily:'var(--font-head)', fontSize:15, fontWeight:700, color:'var(--text2)' }}>{title}</div>
      {subtitle && <div style={{ fontSize:12, color:'var(--text3)' }}>{subtitle}</div>}
      {action && <div style={{ marginTop:8 }}>{action}</div>}
    </div>
  );
}
