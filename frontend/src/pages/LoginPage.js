import React, { useState } from 'react';
import { useAuth } from '../store/AuthContext';
import { toast } from '../components/UI';
import { Heart, Eye, EyeOff, Lock, User } from 'lucide-react';

export default function LoginPage({ onLogin }) {
  const { login } = useAuth();
  const [form, setForm]     = useState({ username: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError]   = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.username || !form.password) {
      setError('Please enter your username and password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await login(form.username, form.password);
      onLogin?.();
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  // Demo credentials shortcut
  const fillDemo = (role) => {
    const creds = {
      admin:       { username:'admin',        password:'UHI@2025!' },
      doctor:      { username:'dr.rutabaha',  password:'UHI@2025!' },
      nurse:       { username:'sr.namuli',    password:'UHI@2025!' },
      finance:     { username:'mr.kwikiriza', password:'UHI@2025!' },
    };
    setForm(creds[role] || creds.admin);
  };

  return (
    <div style={{
      minHeight:'100vh', background:'var(--bg)',
      display:'flex', alignItems:'center', justifyContent:'center',
      fontFamily:'var(--font-body)', position:'relative', overflow:'hidden',
    }}>
      {/* Background pattern */}
      <div style={{
        position:'absolute', inset:0, opacity:0.03,
        backgroundImage:'radial-gradient(circle at 1px 1px, #4f7cff 1px, transparent 0)',
        backgroundSize:'40px 40px',
      }}/>
      {/* Glow blobs */}
      <div style={{ position:'absolute', top:'15%', left:'10%', width:400, height:400, borderRadius:'50%', background:'rgba(79,124,255,0.08)', filter:'blur(80px)' }}/>
      <div style={{ position:'absolute', bottom:'20%', right:'10%', width:350, height:350, borderRadius:'50%', background:'rgba(0,212,180,0.06)', filter:'blur(80px)' }}/>

      <div style={{ width:'100%', maxWidth:440, padding:20, position:'relative', zIndex:1 }}>
        {/* Logo & hospital name */}
        <div style={{ textAlign:'center', marginBottom:32 }}>
          <div style={{
            width:64, height:64, borderRadius:16, margin:'0 auto 16px',
            background:'linear-gradient(135deg,#4f7cff,#00d4b4)',
            display:'flex', alignItems:'center', justifyContent:'center',
            boxShadow:'0 0 32px rgba(79,124,255,0.4)',
          }}>
            <Heart size={28} color="#fff" fill="#fff"/>
          </div>
          <h1 style={{ fontFamily:'var(--font-head)', fontSize:22, fontWeight:800, color:'var(--text)', marginBottom:4 }}>
            CarePulse HMIS
          </h1>
          <p style={{ fontSize:13, color:'var(--text3)' }}>Uganda Heart Institute · Kampala</p>
        </div>

        {/* Card */}
        <div style={{
          background:'var(--bg2)', border:'1px solid var(--border)',
          borderRadius:16, padding:32, boxShadow:'0 8px 40px rgba(0,0,0,0.4)',
        }}>
          <h2 style={{ fontFamily:'var(--font-head)', fontSize:17, fontWeight:700, marginBottom:6 }}>Sign in to your account</h2>
          <p style={{ fontSize:12, color:'var(--text3)', marginBottom:24 }}>Enter your credentials to access the system</p>

          {error && (
            <div style={{ background:'rgba(255,91,122,0.1)', border:'1px solid rgba(255,91,122,0.3)', borderRadius:8, padding:'10px 14px', fontSize:12, color:'var(--rose)', marginBottom:18 }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {/* Username */}
            <div style={{ marginBottom:16 }}>
              <label style={{ display:'block', fontSize:11, color:'var(--text2)', marginBottom:6, fontWeight:600 }}>Username</label>
              <div style={{ position:'relative' }}>
                <User size={14} style={{ position:'absolute', left:11, top:'50%', transform:'translateY(-50%)', color:'var(--text3)' }}/>
                <input
                  value={form.username}
                  onChange={e => setForm(p => ({ ...p, username: e.target.value }))}
                  placeholder="e.g. dr.rutabaha"
                  autoComplete="username"
                  style={{
                    width:'100%', background:'var(--bg3)', border:'1px solid var(--border2)',
                    borderRadius:8, padding:'10px 12px 10px 34px', color:'var(--text)',
                    fontSize:13, outline:'none', boxSizing:'border-box',
                  }}
                />
              </div>
            </div>

            {/* Password */}
            <div style={{ marginBottom:24 }}>
              <label style={{ display:'block', fontSize:11, color:'var(--text2)', marginBottom:6, fontWeight:600 }}>Password</label>
              <div style={{ position:'relative' }}>
                <Lock size={14} style={{ position:'absolute', left:11, top:'50%', transform:'translateY(-50%)', color:'var(--text3)' }}/>
                <input
                  type={showPw ? 'text' : 'password'}
                  value={form.password}
                  onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  style={{
                    width:'100%', background:'var(--bg3)', border:'1px solid var(--border2)',
                    borderRadius:8, padding:'10px 36px 10px 34px', color:'var(--text)',
                    fontSize:13, outline:'none', boxSizing:'border-box',
                  }}
                />
                <button type="button" onClick={() => setShowPw(p => !p)} style={{
                  position:'absolute', right:10, top:'50%', transform:'translateY(-50%)',
                  background:'none', border:'none', color:'var(--text3)', cursor:'pointer', padding:2,
                }}>
                  {showPw ? <EyeOff size={14}/> : <Eye size={14}/>}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} style={{
              width:'100%', background:'linear-gradient(135deg,#4f7cff,#2d5eff)',
              border:'none', borderRadius:9, padding:'12px', color:'#fff',
              fontSize:14, fontWeight:700, cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.8 : 1, display:'flex', alignItems:'center', justifyContent:'center', gap:8,
            }}>
              {loading ? (
                <>
                  <div style={{ width:16, height:16, border:'2px solid transparent', borderTopColor:'#fff', borderRadius:'50%', animation:'spin 0.7s linear infinite' }}/>
                  Signing in...
                </>
              ) : 'Sign In'}
            </button>
          </form>

          {/* Demo credentials */}
          <div style={{ marginTop:24, paddingTop:20, borderTop:'1px solid var(--border)' }}>
            <p style={{ fontSize:11, color:'var(--text3)', marginBottom:10, textAlign:'center' }}>Demo accounts</p>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:7 }}>
              {[
                { role:'admin',   label:'Administrator', color:'#a78bfa' },
                { role:'doctor',  label:'Doctor',        color:'#4f7cff' },
                { role:'nurse',   label:'Nurse',         color:'#00d4b4' },
                { role:'finance', label:'Finance',       color:'#ffb84d' },
              ].map(d => (
                <button key={d.role} onClick={() => fillDemo(d.role)} style={{
                  background:`${d.color}12`, border:`1px solid ${d.color}33`,
                  borderRadius:7, padding:'6px 10px', color:d.color,
                  fontSize:11, fontWeight:600, cursor:'pointer', textAlign:'center',
                }}>
                  {d.label}
                </button>
              ))}
            </div>
            <p style={{ fontSize:10, color:'var(--text3)', marginTop:10, textAlign:'center' }}>
              Password for all demo accounts: <b style={{ color:'var(--text2)' }}>UHI@2025!</b>
            </p>
          </div>
        </div>

        <p style={{ textAlign:'center', fontSize:11, color:'var(--text3)', marginTop:20 }}>
          © {new Date().getFullYear()} Uganda Heart Institute · HMIS v1.0
        </p>
      </div>
    </div>
  );
}
