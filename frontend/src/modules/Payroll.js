import React, { useState } from 'react';
import { DollarSign, Play, CheckCircle, FileText, Users } from 'lucide-react';
import api from '../utils/api';
import { useFetch, useAction } from '../hooks/useFetch';
import { DataTable, Modal, Field, Select, Btn, Card, StatCard, Tabs, toast, StatusBadge, PageLoader } from '../components/UI';

const payrollAPI = {
  runs:       ()       => api.get('/payroll/runs'),
  items:      (id)     => api.get(`/payroll/runs/${id}/items`),
  createRun:  (body)   => api.post('/payroll/runs', body),
  approve:    (id, b)  => api.patch(`/payroll/runs/${id}/approve`, b),
};

const fmtUGX = n => n ? 'UGX ' + Math.round(parseFloat(n)).toLocaleString() : 'UGX 0';
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

const STATUS_STEPS = ['Draft','Calculated','Verified_HR','Verified_Audit','Approved','Paid'];

function RunPayrollModal({ open, onClose, onSaved }) {
  const now = new Date();
  const [form, setForm] = useState({ month: now.getMonth() + 1, year: now.getFullYear() });
  const { execute, loading } = useAction();
  const set = (k,v) => setForm(p => ({...p,[k]:v}));
  return (
    <Modal open={open} onClose={onClose} title="Run Payroll" width={400}
      footer={<><Btn variant="secondary" onClick={onClose}>Cancel</Btn>
        <Btn loading={loading} icon={Play} onClick={() => execute(
          () => payrollAPI.createRun(form),
          (r) => { toast.success(r.message||'Payroll calculated'); onSaved?.(); onClose(); },
          e  => toast.error(e)
        )}>Calculate Payroll</Btn></>}>
      <p style={{ fontSize:12, color:'var(--text2)', marginBottom:16 }}>
        This will calculate salaries, PAYE, NSSF, and LST for all active staff for the selected period.
      </p>
      <Field label="Month">
        <Select value={form.month} onChange={e=>set('month',parseInt(e.target.value))}>
          {MONTHS.map((m,i) => <option key={i+1} value={i+1}>{m}</option>)}
        </Select>
      </Field>
      <Field label="Year">
        <Select value={form.year} onChange={e=>set('year',parseInt(e.target.value))}>
          {[2024,2025,2026].map(y => <option key={y} value={y}>{y}</option>)}
        </Select>
      </Field>
    </Modal>
  );
}

function PayslipView({ runId, onBack }) {
  const { data, loading } = useFetch(() => payrollAPI.items(runId), [runId]);
  const items = Array.isArray(data) ? data : (data?.data || []);
  if (loading) return <PageLoader/>;
  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:18 }}>
        <Btn variant="secondary" onClick={onBack} size="sm">← Back</Btn>
        <div style={{ fontFamily:'var(--font-head)', fontSize:15, fontWeight:700 }}>
          Payroll Items — {items.length} staff
        </div>
      </div>
      <Card>
        <DataTable loading={loading} keyField="id" emptyText="No payroll items"
          columns={[
            { key:'staff_number', label:'Staff #', render:v=><span style={{fontFamily:'monospace',fontSize:11,color:'var(--primary-light)'}}>{v}</span> },
            { key:'last_name',    label:'Name',    render:(_,r)=><div><div style={{fontWeight:600,fontSize:12}}>{r.title} {r.first_name} {r.last_name}</div><div style={{fontSize:10,color:'var(--text3)'}}>{r.dept_name}</div></div> },
            { key:'gross_salary', label:'Gross',   render:v=><span style={{fontWeight:600}}>{fmtUGX(v)}</span> },
            { key:'paye_tax',     label:'PAYE',    render:v=><span style={{color:'var(--rose)'}}>{fmtUGX(v)}</span> },
            { key:'nssf',         label:'NSSF',    render:v=><span style={{color:'var(--amber)'}}>{fmtUGX(v)}</span> },
            { key:'lst',          label:'LST',     render:v=><span style={{color:'var(--amber)'}}>{fmtUGX(v)}</span> },
            { key:'net_salary',   label:'Net Pay', render:v=><span style={{color:'#34d399',fontWeight:700,fontFamily:'var(--font-head)',fontSize:13}}>{fmtUGX(v)}</span> },
          ]}
          rows={items}/>
      </Card>
    </div>
  );
}

export default function Payroll() {
  const [modal, setModal]     = useState(false);
  const [selected, setSelected] = useState(null);
  const { data, loading, refetch } = useFetch(payrollAPI.runs, [], { initialData:[] });
  const { execute } = useAction();

  const runs = Array.isArray(data) ? data : (data?.data || []);
  if (selected) return <PayslipView runId={selected.id} onBack={() => setSelected(null)}/>;

  const totalGross = runs.reduce((s,r) => s + parseFloat(r.total_gross||0), 0);
  const totalNet   = runs.reduce((s,r) => s + parseFloat(r.total_net||0), 0);

  const approve = (run, action) => execute(
    () => payrollAPI.approve(run.id, { action }),
    () => { toast.success('Status updated'); refetch(); },
    e  => toast.error(e)
  );

  const stepColor = s => ({ Draft:'#5a6e94', Calculated:'#4f7cff', Verified_HR:'#00d4b4', Verified_Audit:'#a78bfa', Approved:'#34d399', Paid:'#34d399' })[s] || '#5a6e94';

  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <RunPayrollModal open={modal} onClose={() => setModal(false)} onSaved={refetch}/>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:18 }}>
        <StatCard label="Payroll Runs" value={runs.length}         color="var(--primary)" icon={FileText}/>
        <StatCard label="Total Gross (All)" value={`UGX ${(totalGross/1e9).toFixed(2)}B`} color="#ffb84d" icon={DollarSign}/>
        <StatCard label="Total Net (All)"   value={`UGX ${(totalNet/1e9).toFixed(2)}B`}   color="#34d399" icon={DollarSign}/>
        <StatCard label="Pending Approval"  value={runs.filter(r=>!['Approved','Paid'].includes(r.status)).length} color="var(--rose)" icon={CheckCircle}/>
      </div>

      <div style={{ display:'flex', justifyContent:'flex-end', marginBottom:14 }}>
        <Btn icon={Play} onClick={() => setModal(true)}>Run New Payroll</Btn>
      </div>

      <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
        {loading && <PageLoader/>}
        {!loading && runs.length === 0 && (
          <div style={{ textAlign:'center', padding:40, color:'var(--text3)' }}>No payroll runs yet. Click "Run New Payroll" to start.</div>
        )}
        {runs.map(run => {
          const month = MONTHS[run.period_month - 1];
          const sc = stepColor(run.status);
          return (
            <div key={run.id} style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:12, padding:'16px 20px' }}>
              <div style={{ display:'flex', alignItems:'center', gap:14, marginBottom:14 }}>
                <div style={{ flex:1 }}>
                  <div style={{ fontFamily:'var(--font-head)', fontSize:16, fontWeight:700 }}>{month} {run.period_year} Payroll</div>
                  <div style={{ fontSize:11, color:'var(--text3)', marginTop:2 }}>
                    {run.staff_count || '—'} staff · Prepared by {run.prepared_by_name || 'System'}
                  </div>
                </div>
                <StatusBadge status={run.status}/>
              </div>

              {/* Progress bar */}
              <div style={{ display:'flex', gap:2, marginBottom:14 }}>
                {STATUS_STEPS.map((s,i) => {
                  const done = STATUS_STEPS.indexOf(run.status) >= i;
                  return <div key={s} style={{ flex:1, height:4, borderRadius:99, background: done ? sc : 'var(--bg3)', transition:'background 0.3s' }}/>;
                })}
              </div>

              {/* Financials */}
              <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:10, marginBottom:14 }}>
                {[['Gross',fmtUGX(run.total_gross),'var(--text)'],['Deductions',fmtUGX(run.total_deductions),'var(--rose)'],['Net Pay',fmtUGX(run.total_net),'#34d399'],['Staff',run.staff_count||'—','var(--primary-light)']].map(([k,v,c]) => (
                  <div key={k} style={{ background:'var(--bg3)', borderRadius:8, padding:'9px 12px' }}>
                    <div style={{ fontSize:10, color:'var(--text3)' }}>{k}</div>
                    <div style={{ fontFamily:'var(--font-head)', fontSize:15, fontWeight:700, color:c }}>{v}</div>
                  </div>
                ))}
              </div>

              <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                <Btn size="sm" variant="secondary" icon={FileText} onClick={() => setSelected(run)}>View Payslips</Btn>
                {run.status === 'Calculated'    && <Btn size="sm" variant="success" onClick={() => approve(run,'verify_hr')}>✓ HR Verify</Btn>}
                {run.status === 'Verified_HR'   && <Btn size="sm" variant="success" onClick={() => approve(run,'verify_audit')}>✓ Audit Verify</Btn>}
                {run.status === 'Verified_Audit'&& <Btn size="sm" variant="success" onClick={() => approve(run,'approve')}>✓ Approve &amp; Release</Btn>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
