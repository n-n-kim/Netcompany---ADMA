import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useRole } from '@/features/auth';
import { expenseApi, useExpenseInvoice, useExpenseMutation } from '@/features/expenses';
import { Breadcrumbs, Button, Card, ConfirmDialog, ErrorBlock, LoadingBlock, Pill, Vnd } from '@/components/common/kit';

export default function ExpenseDetailPage() {
  const { id } = useParams();
  const { isFc, isClubMember } = useRole();
  const query = useExpenseInvoice(id);
  const approve = useExpenseMutation(expenseApi.approve);
  const submit = useExpenseMutation(expenseApi.submit);
  const reject = useExpenseMutation(({ invoiceId, reason }: { invoiceId: string; reason: string }) => expenseApi.reject(invoiceId, reason));
  const [rejecting, setRejecting] = useState(false);
  if (query.isLoading) return <LoadingBlock />;
  if (!query.data) return <ErrorBlock message="Invoice not found." />;
  const { invoice, items, history } = query.data;
  const editable = isClubMember && ['DRAFT', 'REJECTED'].includes(invoice.status);

  return <div className="flex flex-col gap-4">
    <div className="flex justify-between gap-4"><div><Breadcrumbs items={[{ label: 'Expense Tracking', to: '/expenses' }, { label: 'Invoice' }]} /><h1 className="text-[24px] font-bold mt-1">{invoice.invoiceNumber}</h1><p className="text-[13px] text-text-muted">{invoice.vendorName} · {invoice.invoiceDate}</p></div><div className="flex gap-2 items-start"><Link to="/expenses"><Button variant="outline">Back</Button></Link>{editable && <><Link to={`/expenses/${invoice.id}/edit`}><Button variant="outline">Edit invoice</Button></Link><Button onClick={() => submit.mutateAsync(invoice.id).then(() => query.refetch())}>Submit for review</Button></>}{isFc && invoice.status === 'PENDING_REVIEW' && <><Button variant="danger" onClick={() => setRejecting(true)}>Reject</Button><Button onClick={() => approve.mutateAsync(invoice.id).then(() => query.refetch())}>Approve expense</Button></>}</div></div>
    <div className="grid md:grid-cols-4 gap-3"><Card className="p-4"><small className="text-text-muted">STATUS</small><div className="mt-2"><Pill tone={invoice.status === 'APPROVED' ? 'green' : invoice.status === 'REJECTED' ? 'red' : 'amber'}>{invoice.status.replace('_', ' ')}</Pill></div></Card><Card className="p-4"><small className="text-text-muted">TOTAL</small><div className="mt-2 text-[20px] font-bold"><Vnd amount={invoice.total}/></div></Card><Card className="p-4"><small className="text-text-muted">SUBMITTED BY</small><div className="mt-2 font-mono text-[12px]">{invoice.submittedById}</div></Card><Card className="p-4"><small className="text-text-muted">VERSION</small><div className="mt-2 font-bold">{invoice.version}</div></Card></div>
    {invoice.rejectionReason && <div className="rounded-md border border-[#FEB2B2] bg-[#FFF5F5] p-3 text-[12px] text-[#C53030]"><b>Correction requested:</b> {invoice.rejectionReason}</div>}
    <Card><div className="px-5 py-4 border-b"><h2 className="font-bold">Internal note to Financial Controller</h2></div><div className="px-5 py-4 text-[13px] whitespace-pre-wrap">{invoice.note?.trim() || <span className="text-text-muted">No internal note was added.</span>}</div></Card>
    <Card><div className="px-5 py-4 border-b"><h2 className="font-bold">Invoice items</h2></div><div className="overflow-x-auto"><table className="w-full text-[12px]"><thead className="bg-[#F7FAFC]"><tr>{['Description','Allocation','Quantity','Unit price','Amount'].map((x) => <th key={x} className="text-left px-4 py-2">{x}</th>)}</tr></thead><tbody>{items.map((item) => <tr key={item.id} className="border-t"><td className="px-4 py-3 font-semibold">{item.description}</td><td className="px-4">{item.itemId || item.annualPurchaseItemId ? <Pill tone="blue">Planned</Pill> : <Pill tone="amber">Unplanned</Pill>}</td><td className="px-4">{item.actualQuantity} {item.unit}</td><td className="px-4"><Vnd amount={item.actualUnitPrice}/></td><td className="px-4"><Vnd amount={item.actualAmount}/></td></tr>)}</tbody></table></div></Card>
    <Card><div className="px-5 py-4 border-b"><h2 className="font-bold">Audit trail</h2></div><div className="p-5 space-y-3">{history.map((entry) => <div key={entry.id} className="flex justify-between border-l-2 border-[#9AE6B4] pl-3 text-[12px]"><span><b>{entry.eventType.replace('_', ' ')}</b>{entry.note && <small className="block text-text-muted">{entry.note}</small>}</span><time className="text-text-muted">{new Date(entry.createdAt).toLocaleString()}</time></div>)}</div></Card>
    {rejecting && <ConfirmDialog title="Reject expense invoice" message="The club will be able to correct and resubmit this invoice." confirmLabel="Reject invoice" danger requireNote="required" notePlaceholder="Explain what must be corrected…" onCancel={() => setRejecting(false)} onConfirm={(reason) => reject.mutateAsync({ invoiceId: invoice.id, reason }).then(() => { setRejecting(false); query.refetch(); })}/>} 
  </div>;
}
