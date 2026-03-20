import React, { useState } from 'react';
import { Receipt, TrendingUp, Send, AlertCircle, CheckCircle } from 'lucide-react';
import api from '../utils/api';
import { useFetch, useAction } from '../hooks/useFetch';
import { DataTable, Pagination, StatusBadge, Modal, Field, Input, Select, Btn, Card, StatCard, Tabs, toast, Badge } from '../components/UI';

const claimsAPI = {
  list:      (p) => api.get('/claims', { params: p }),
  summary:   ()  => api.get('/claims/summary'),
  insurers:  ()  => api.get('/claims/insurers'),
  submit:    (id, b) => api.post(`/claims/${id}/submit`, b),
  preauth:   (id, b) => api.post(`/claims/${id}/preauth`, b),
};

const fmtUGX = n => n != null ? 'UGX ' + parseFloat(n).toLocaleString() : '—';

function SubmitClaimModal({ bill, open, onClose, onSaved }) {
  const [form, setForm] = useState({ claimNumber:'', submittedTo:'', submissionDate: new Date().toISOString().split('T')[0], notes:'' });
  const { execute, loading } = useAction();
  const set = (k,v) => setForm(p => ({...p,[k]:v}));
  if (!bill) return null;
  return (
    <Modal open={open} onClose={onClose} title={`Submit Claim — ${bill.bill_number}`} width={460}
      footer={<><Btn variant="secondary" onClick={onClose}>Cancel</Btn>
        <Btn loading={loading} icon={Send} onClick={() => execute(
          () => claimsAPI.submit(bill.id, form),
          (r) => { toast.success(r.message || 'Claim submitted'); onSaved?.(); onClose(); },
          e  => toast.error(e)
        )}>Submit to Insurer</Btn></>}>
      <div style={{ background:'var(--bg3)', borderRadius:9, padding:'12px 14px', marginBottom:16 }}>
        <div style={{ fontSize:11, color:'var(--text3)' }}>Bill Total / Outstanding</div>
        <div style={{ fontFamily:'var(--font-head)', fontSize:20, fontWeight:800, color:'var(--amber)' }}>
          {fmtUGX(bill.total)} / {fmtUGX(bill.balance)}
        </div>
        <div style={{ fontSize:11, color:'var(--text3)', marginTop:2 }}>{bill.patient_name} · {bill.insurer_name || bill.sponsor_type}</div>
      </div>
      <Field label="Claim Number" required><Input value={form.claimNumber} onChange={e=>set('claimNumber',e.target.value)} placeholder="e.g. UAP/2025/00123"/></Field>
      <Field label="Submitted To" required><Input value={form.submittedTo} onChange={e=>set('submittedTo',e.target.value)} placeholder="e.g. UAP Insurance Uganda"/></Field>
      <Field label="Submission Date"><Input type="date" value={form.submissionDate} onChange={e=>set('submissionDate',e.target.value)}/></Field>
      <Field label="Notes"><Input value={form.notes} onChange={e=>set('notes',e.target.value)} placeholder="Optional notes"/></Field>
    </Modal>
  );
}

export default function InsuranceClaims() {
  const [tab, setTab]        = useState('outstanding');
  const [submitBill, setSubmitBill] = useState(null);
  const [page, setPage]      = useState(1);

  const { data: summary = {}, loading: sumLoading, refetch } = useFetch(claimsAPI.summary, [], { initialData:{} });
  const { data: bills  = { data:[], pagination:{} }, loading: billsLoading, refetch: refetchBills } = useFetch(
    () => claimsAPI.list({ page, limit:20 }), [page]
  );
  const { data: insurers = [], loading: insLoading } = useFetch(claimsAPI.insurers);

  const billsArr   = Array.isArray(bills) ? bills : (bills?.data || []);
  const pagination = bills?.pagination || {};
  const insurerArr = Array.isArray(insurers) ? insurers : (insurers?.data || []);
  const byInsurer  = summary.byInsurer || [];

  const cols = [
    { key:'bill_number',  label:'Bill #', render: v => <span style={{fontFamily:'monospace',fontSize:11,color:'var(--amber)'}}>{v}</span> },
    { key:'patient_name', label:'Patient', render:(v,r)=><div><div style={{fontWeight:600,fontSize:12}}>{v}</div><div style={{fontSize:10,color:'var(--text3)'}}>{r.patient_number}</div></div> },
    { key:'bill_date',    label:'Date',    render: v => v ? new Date(v).toLocaleDateString('en-GB') : '—' },
    { key:'insurer_name', label:'Insurer', render:(v,r) => <span style={{fontSize:12}}>{v || r.sponsor_type || '—'}</span> },
    { key:'policy_number',label:'Policy #',render: v => <span style={{fontFamily:'monospace',fontSize:11,color:'var(--text3)'}}>{v||'—'}</span> },
    { key:'claim_number', label:'Claim #', render: v => v
        ? <span style={{fontFamily:'monospace',fontSize:11,color:'#34d399',fontWeight:600}}>{v}</span>
        : <span style={{fontSize:11,color:'var(--text3)'}}>Not submitted</span> },
    { key:'total',   label:'Billed',      render: v => fmtUGX(v) },
    { key:'balance', label:'Outstanding', render: v => <span style={{color:parseFloat(v)>0?'var(--rose)':'#34d399',fontWeight:600}}>{fmtUGX(v)}</span> },
    { key:'status',  label:'Status',      render: v => <StatusBadge status={v}/> },
    { key:'id',      label:'',            render:(_,r) => !r.claim_number
        ? <Btn size="sm" icon={Send} onClick={e=>{e.stopPropagation();setSubmitBill(r);}}>Submit</Btn>
        : <Btn size="sm" variant="secondary" icon={CheckCircle} onClick={e=>e.stopPropagation()}>Submitted</Btn> },
  ];

  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <SubmitClaimModal bill={submitBill} open={!!submitBill} onClose={()=>setSubmitBill(null)}
        onSaved={() => { refetch(); refetchBills(); }}/>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:18 }}>
        <StatCard label="Total Outstanding" value={fmtUGX(summary.totalOutstanding||0)} color="var(--rose)"   icon={AlertCircle}/>
        <StatCard label="Open Claims"       value={billsArr.length}                      color="var(--amber)"  icon={Receipt}/>
        <StatCard label="Insurers Active"   value={insurerArr.length}                    color="var(--primary)"icon={TrendingUp}/>
        <StatCard label="Recent Payments"   value={summary.recentInsurancePayments?.length||0} color="#34d399" icon={CheckCircle}/>
      </div>

      <Tabs tabs={[
        { id:'outstanding', label:'Outstanding Claims',     count: pagination.total || billsArr.length },
        { id:'insurers',    label:'Insurer Summary',       count: insurerArr.length },
        { id:'recent',      label:'Recent Payments',       count: summary.recentInsurancePayments?.length || 0 },
      ]} active={tab} onChange={setTab}/>

      <div style={{ marginTop:14 }}>
        {tab === 'outstanding' && (
          <Card>
            <DataTable columns={cols} rows={billsArr} loading={billsLoading} keyField="id" emptyText="No outstanding claims"/>
            {pagination.pages > 1 && (
              <div style={{ padding:'12px 16px', borderTop:'1px solid var(--border)', display:'flex', justifyContent:'flex-end', gap:6 }}>
                {Array.from({length: Math.min(5, pagination.pages)}, (_,i) => i+1).map(p => (
                  <button key={p} onClick={() => setPage(p)} style={{ padding:'4px 10px', borderRadius:6, border:'1px solid var(--border)', background: p===page?'var(--primary)':'var(--surface)', color:p===page?'#fff':'var(--text2)', cursor:'pointer' }}>{p}</button>
                ))}
              </div>
            )}
          </Card>
        )}

        {tab === 'insurers' && (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(280px,1fr))', gap:12 }}>
            {insurerArr.map(ins => (
              <div key={ins.id} style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:12, padding:'16px 18px' }}>
                <div style={{ fontFamily:'var(--font-head)', fontSize:14, fontWeight:700, marginBottom:4 }}>{ins.name}</div>
                <div style={{ fontSize:11, color:'var(--text3)', marginBottom:12 }}>Code: {ins.code}</div>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                  {[['Open Claims', ins.open_claims, '#ffb84d'], ['Outstanding', fmtUGX(ins.outstanding), 'var(--rose)']].map(([k,v,c]) => (
                    <div key={k} style={{ background:'var(--bg3)', borderRadius:8, padding:'8px 10px' }}>
                      <div style={{ fontSize:10, color:'var(--text3)' }}>{k}</div>
                      <div style={{ fontFamily:'var(--font-head)', fontSize:14, fontWeight:700, color:c }}>{v}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'recent' && (
          <Card title="Recent Insurance Payments">
            <DataTable loading={sumLoading} keyField="bill_number"
              columns={[
                { key:'bill_number',   label:'Bill #',   render:v=><span style={{fontFamily:'monospace',fontSize:11,color:'var(--amber)'}}>{v}</span> },
                { key:'patient_name',  label:'Patient' },
                { key:'amount',        label:'Amount',   render:v=><span style={{color:'#34d399',fontWeight:600}}>{fmtUGX(v)}</span> },
                { key:'claim_number',  label:'Claim #',  render:v=><span style={{fontFamily:'monospace',fontSize:11}}>{v||'—'}</span> },
                { key:'payment_date',  label:'Date',     render:v=>v?new Date(v).toLocaleDateString('en-GB'):'—' },
              ]}
              rows={summary.recentInsurancePayments || []}
              emptyText="No recent insurance payments"/>
          </Card>
        )}
      </div>
    </div>
  );
}
