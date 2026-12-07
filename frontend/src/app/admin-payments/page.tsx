'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, FileText, RefreshCw } from 'lucide-react';
import { AppShell, EmptyState, Modal, StatCard, StatusBadge } from '@/components/shared';
import { apiRequest } from '@/lib/api';

interface AdminPaymentRow {
  id: number;
  amount: number;
  currency: string;
  method: string;
  status: string;
  transactionReference?: string | null;
  receiptNumber?: string | null;
  paidAt?: string | null;
  createdAt: string;
  booking?: {
    id: number;
    bookingRef?: string;
    service?: { name?: string };
    owner?: { fullName?: string; email?: string };
  };
}

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<AdminPaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [receipt, setReceipt] = useState<Record<string, unknown> | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const loadPayments = useCallback(async () => {
    try {
      const list = await apiRequest<AdminPaymentRow[]>('/payments/admin/all');
      setPayments(Array.isArray(list) ? list : []);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Unable to fetch payment records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPayments();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadPayments]);

  const viewReceipt = async (paymentId: number) => {
    setErrorMsg('');
    try {
      const data = await apiRequest<Record<string, unknown>>(`/payments/${paymentId}/receipt`);
      setReceipt(data);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Could not load receipt.');
    }
  };

  const totalPaid = payments
    .filter((p) => p.status === 'PAID')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  return (
    <AppShell allowedRoles={['admin']} title="Payments & Receipts">
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Clinic Payments Ledger</h1>
            <p className="mt-1 text-sm text-slate-500">
              Audit gateway-verified transactions, payment methods, and official clinic receipts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadPayments();
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" /> Sync Ledger
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label="Collected Revenue"
            value={`৳${totalPaid.toLocaleString()}`}
            icon={<CreditCard className="h-5 w-5" />}
            color="teal"
          />
          <StatCard
            label="Total Transactions"
            value={payments.length}
            icon={<FileText className="h-5 w-5" />}
            color="blue"
          />
          <StatCard
            label="Refunded Records"
            value={payments.filter((p) => p.status === 'REFUNDED').length}
            icon={<CreditCard className="h-5 w-5" />}
            color="amber"
          />
        </div>

        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="p-12 text-center text-sm text-slate-500">Loading payments...</div>
          ) : payments.length === 0 ? (
            <div className="p-10">
              <EmptyState
                icon={<CreditCard className="h-8 w-8 text-slate-400" />}
                title="No payments recorded yet"
                description="Completed advance deposits and clinic settlements will appear here."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Receipt / Ref</th>
                    <th className="px-5 py-3.5">Customer &amp; Booking</th>
                    <th className="px-5 py-3.5">Method</th>
                    <th className="px-5 py-3.5">Amount</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4">
                        <p className="font-mono text-xs font-semibold text-slate-900">
                          {p.receiptNumber || `PAY-${p.id}`}
                        </p>
                        <p className="text-xs text-slate-500">
                          {p.transactionReference || 'Pending ref'}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {p.booking?.owner?.fullName || 'Customer'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {p.booking?.bookingRef || `#${p.booking?.id || p.id}`} •{' '}
                          {p.booking?.service?.name || 'Service'}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-xs font-medium text-slate-700">{p.method}</td>
                      <td className="px-5 py-4 font-bold text-slate-900">
                        ৳{Number(p.amount).toLocaleString()}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        {p.status === 'PAID' && (
                          <button
                            type="button"
                            onClick={() => void viewReceipt(p.id)}
                            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#0D9488] hover:bg-teal-50"
                          >
                            View Receipt
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="Official Payment Receipt"
      >
        {receipt && (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-[#FAF9F6] p-4 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Receipt No</span>
              <span className="font-mono font-semibold text-slate-900">
                {String(receipt.receiptNumber || 'N/A')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Transaction Ref</span>
              <span className="font-mono text-xs text-slate-800">
                {String(receipt.transactionReference || 'N/A')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Amount</span>
              <span className="font-bold text-[#0D9488]">
                {String(receipt.currency || 'BDT')} {String(receipt.amount || 0)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Method</span>
              <span>{String(receipt.method || 'CARD')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Status</span>
              <StatusBadge status={String(receipt.status || 'PAID')} />
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
