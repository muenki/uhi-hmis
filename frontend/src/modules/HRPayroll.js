import React, { useState } from 'react';
import { UserCog } from 'lucide-react';
import { hrAPI } from '../utils/api';
import { usePaginatedFetch, useFetch, useAction } from '../hooks/useFetch';
import { DataTable, Pagination, SearchInput, StatusBadge, Btn, Card, StatCard, Tabs, Avatar, toast } from '../components/UI';

export default function HRPayroll() {
  const [tab, setTab] = useState('staff');
  const [search, setSearch] = useState('');
  const { items, total, page, pages, loading, load } = usePaginatedFetch(hrAPI.staff, { limit:25 });
  const { data: leave = [], loading: leaveLoading, refetch: leaveRefetch } = useFetch(() => hrAPI.leave({ status:'Pending' }));
  const { execute } = useAction();

  const fmtSalary = v => v ? 'UGX ' + parseFloat(v).toLocaleString() : '—';
  const approveLeave = (id, status) => execute(
    () => hrAPI.approveLeave(id, { status }),
    () => { toast.success(`Leave ${status}`); leaveRefetch(); },
    e => toast.error(e)
  );

  const staffCols = [
    { key:'staff_number', label:'Staff #', render:v=><span style={{fontFamily:'monospace',fontSize:11,color:'var(--primary-light)'}}>{v}</span> },
    { key:'first_name', label:'Name', render:(v,r)=>(
      <div style={{ display:'flex', alignItems:'center', gap:8 }}>
        <Avatar name={`${r.first_name} ${r.last_name}`} size={28}/>
        <div><div style={{fontWeight:600,fontSize:12}}>{r.title} {r.first_name} {r.last_name}</div><div style={{fontSize:10,color:'var(--text3)'}}>{r.designation}</div></div>
      </div>
    )},
    { key:'dept_name', label:'Department' },
    { key:'term_of_employment', label:'Type', render: v => <StatusBadge status={v}/> },
    { key:'basic_salary', label:'Basic Salary', render: v => <span style={{color:'var(--teal)',fontWeight:600}}>{fmtSalary(v)}</span> },
    { key:'status', label:'Status', render: v => <StatusBadge status={v}/> },
  ];

  const leaveCols = [
    { key:'staff_name', label:'Staff', render:(v,r)=><div><div style={{fontWeight:600,fontSize:12}}>{v}</div><div style={{fontSize:10,color:'var(--text3)'}}>{r.dept_name}</div></div> },
    { key:'leave_type_name', label:'Leave Type' },
    { key:'start_date', label:'From', render:v=>v?new Date(v).toLocaleDateString('en-GB'):'—' },
    { key:'end_date', label:'To', render:v=>v?new Date(v).toLocaleDateString('en-GB'):'—' },
    { key:'days_requested', label:'Days', render:v=><b>{v}</b> },
    { key:'reason', label:'Reason' },
    { key:'status', label:'Status', render:v=><StatusBadge status={v}/> },
    { key:'id', label:'', render:(_,r)=> r.status==='Pending' ? (
      <div style={{display:'flex',gap:6}}>
        <Btn size="sm" variant="success" onClick={e=>{e.stopPropagation();approveLeave(r.id,'Approved');}}>✓ Approve</Btn>
        <Btn size="sm" variant="danger"  onClick={e=>{e.stopPropagation();approveLeave(r.id,'Rejected');}}>Reject</Btn>
      </div>
    ) : null },
  ];

  const leaveArr = Array.isArray(leave) ? leave : (leave?.data||[]);
  const permanent = items.filter(s=>s.term_of_employment==='Permanent').length;
  const contract  = items.filter(s=>s.term_of_employment!=='Permanent').length;

  return (
    <div style={{ height:'100%', overflowY:'auto', padding:20 }}>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:18 }}>
        <StatCard label="Total Staff" value={total} color="var(--primary)" icon={UserCog}/>
        <StatCard label="Permanent" value={permanent} color="#34d399" icon={UserCog}/>
        <StatCard label="Contract" value={contract} color="#ffb84d" icon={UserCog}/>
        <StatCard label="Pending Leave" value={leaveArr.length} color="#a78bfa" icon={UserCog}/>
      </div>

      <Tabs tabs={[{id:'staff',label:'Staff Directory',count:total},{id:'leave',label:'Leave Requests',count:leaveArr.length}]} active={tab} onChange={setTab}/>

      <div style={{ marginTop:14 }}>
        {tab==='staff' ? (
          <>
            <div style={{ marginBottom:12 }}>
              <SearchInput value={search} onChange={v=>{setSearch(v);load(1,{search:v});}} placeholder="Search staff..." style={{ maxWidth:280 }}/>
            </div>
            <Card>
              <DataTable columns={staffCols} rows={items} loading={loading} keyField="id"/>
              <Pagination page={page} pages={pages} total={total} limit={25} onPage={p=>load(p)}/>
            </Card>
          </>
        ) : (
          <Card title="Pending Leave Requests">
            <DataTable columns={leaveCols} rows={leaveArr} loading={leaveLoading} keyField="id" emptyText="No pending leave requests"/>
          </Card>
        )}
      </div>
    </div>
  );
}
