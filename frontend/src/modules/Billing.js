import React, { useState } from 'react';
import { Receipt, Plus, CreditCard, AlertCircle, TrendingUp, Eye } from 'lucide-react';
import { billingAPI } from '../utils/api';
import { usePaginatedFetch, useFetch, useAction } from '../hooks/useFetch';
import { DataTable, Pagination, StatusBadge, Modal, Field, Select, Input, Btn, Card, StatCard, Tabs, toast } from '../components/UI';

const fmtUGX = n => n ? 'UGX ' + parseFloat(n).toLocaleString() : '—';

function PaymentModal({ bill, open, onClose, onSaved }) {
  const [form, setForm] = useState({ amount:'', paymentMethod:'Cash', referenceNumber:'', claimNumber:'' });
  const { execute, loading } = useAction();
  const set = (k,v) => setForm(p=>({...p,[k]:v}));
  const save = () => execute(
    () => billingAPI.recordPayment(bill.id, form),
    (res) => { toast.success(res.message||'Payment recorded'); onSaved?.(); onClose(); },
    e => toast.error(e)
  );
  if (!bill) return null;
  return (
    <Modal open={open} onClose={onClose} title={`Record Payment — ${bill.bill_number}`} width={440}
      footer={<><Btn variant="secondary" onClick={onClose}>Cancel</Btn><Btn loading={loading} onClick={save} icon={CreditCard}>Record Payment</Btn></>}>
      <div style={{ background:'var(--bg3)', borderRadius:9, padding:'12px 14px', marginBottom:16 }}>
        <div style={{ fontSize:11, color:'var(--text3)' }}>Balance Due</div>
        <div style={{ fontFamily:'var(--font-head)', fontSize:22, fontWeight:800, color:'var(--rose)' }}>{fmtUGX(bill.balance)}</div>
        <div style={{ fontSize:11, color:'var(--text3)', marginTop:3 }}>{bill.patient_name} · {bill.bill_number}</div>
      </div>
      <Field label="Amount (UGX)" required><Input type="number" value={form.amount} onChange={e=>set('amount',e.target.value)} placeholder="Enter amount"/></Field>
      <Field label="Payment Method" required><Select value={form.paymentMethod} onChange={e=>set('paymentMethod',e.target.value)}>
        {['Cash','Card','Mobile Money','Insurance','Corporate','NHIF','MoH','Waiver'].map(m=><option key={m}>{m}</option>)}
      </Select></Field>
      {['Insurance','Corporate','NHIF'].includes(form.paymentMethod) && (
        <Field label="Claim Number"><Input value={form.claimNumber} onChange={e=>set('claimNumber',e.target.value)} placeholder="Claim/Auth number"/></Field>
      )}
      <Field label="Reference / Receipt No."><Input value={form.referenceNumber} onChange={e=>set('referenceNumber',e.target.value)} placeholder="Optional"/></Field>
    </Modal>
  );
}

export default function Billing() {
  const [tab, setTab] = useState('bills');
  const [payBill, setPayBill] = useState(null);
  const { data: dash } = useFetch(billingAPI.dashboard, [], { initialData:{} });
  const { items, total, page, pages, loading, load } = usePaginatedFetch(billingAPI.listBills, { limit:20 });

  const cols = [
    { key:'bill_number', label:'Bill #', render: v => <span style={{ fontFamily:'monospace', fontSize:11, color:'var(--amber)' }}>{v}</span> },
    { key:'patient_name', label:'Patient', render:(v,r)=><div><div style={{fontWeight:600,fontSize:12}}>{v}</div><div style={{fontSize:10,color:'var(--text3)'}}>{r.patient_number}</div></div> },
    { key:'bill_date', label:'Date', render: v => v ? new Date(v).toLocaleDateString('en-GB') : '—' },
    { key:'tariff_name', label:'Payer' },
    { key:'total', label:'Total', render: v => <span style={{ fontWeight:600 }}>{fmtUGX(v)}</span> },
    { key:'amount_paid', label:'Paid', render: v => <span style={{ color:'#34d399', fontWeight:600 }}>{fmtUGX(v)}</span> },
    { key:'balance', label:'Balance', render: v => <span style={{ color: parseFloat(v)>0?'var(--rose)':'#34d399', fontWeight:600 }}>{fmtUGX(v)}</span> },
    { key:'status', label:'Status', render: v => <StatusBadge status={v}/> },
    { key:'id', label:'', render:(_,r) => parseFloat(r.balance)>0 ? (
      <Btn size="sm" icon={CreditCard} onClick={e=>{e.stopPropagation();setPayBill(r);}}>Pay</Btn>
    ) : null },
  ];

  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <PaymentModal bill={payBill} open={!!payBill} onClose={()=>setPayBill(null)} onSaved={()=>load(page)}/>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:18 }}>
        <StatCard label="Today's Collection" value={fmtUGX(dash.todayCollection||0)} color="#34d399" icon={CreditCard}/>
        <StatCard label="Outstanding" value={fmtUGX(dash.outstanding||0)} color="#ff5b7a" icon={AlertCircle}/>
        <StatCard label="Bills Today" value={dash.todayBillCount||0} color="#4f7cff" icon={Receipt}/>
        <StatCard label="Month Revenue" value={fmtUGX(dash.monthRevenue||0)} color="#a78bfa" icon={TrendingUp}/>
      </div>

      <Tabs tabs={[{id:'bills',label:'Bill List',count:total},{id:'payer',label:'By Payer'}]} active={tab} onChange={setTab}/>

      <div style={{ marginTop:14 }}>
        {tab==='bills' ? (
          <Card>
            <DataTable columns={cols} rows={items} loading={loading} keyField="id"/>
            <Pagination page={page} pages={pages} total={total} limit={20} onPage={p=>load(p)}/>
          </Card>
        ) : (
          <Card title="Collection by Payment Method — Today">
            <div style={{ padding:'14px 18px' }}>
              {(dash.payerBreakdown||[]).map((p,i) => (
                <div key={i} style={{ display:'flex', alignItems:'center', gap:12, padding:'10px 0', borderBottom:'1px solid var(--border)' }}>
                  <div style={{ fontWeight:600, fontSize:13, width:140 }}>{p.payment_method}</div>
                  <div style={{ flex:1, height:6, background:'var(--bg3)', borderRadius:99 }}>
                    <div style={{ height:6, borderRadius:99, background:'var(--primary)', width:`${Math.min(100,(p.total/(dash.todayCollection||1))*100)}%` }}/>
                  </div>
                  <div style={{ fontSize:12, fontWeight:600, color:'var(--teal)', width:120, textAlign:'right' }}>{fmtUGX(p.total)}</div>
                  <div style={{ fontSize:11, color:'var(--text3)', width:40, textAlign:'right' }}>{p.count}x</div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
