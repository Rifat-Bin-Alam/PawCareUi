'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AppShell,
  DataTable,
  Modal,
  StatCard,
  StatusBadge,
} from '@/components/shared';
import { apiRequest } from '@/lib/api';
import {
  CreditCard,
  DollarSign,
  CheckCircle,
  AlertCircle,
  Printer,
} from 'lucide-react';

interface PaymentItem {
  id: number;
  bookingId: number;
  amount: number;
  advanceAmount: number;
  currency: string;
  status: string;
  method: string;
  transactionReference: string | null;
  receiptNumber: string | null;
  paidAt: string | null;
  createdAt: string;
  booking?: {
    bookingRef: string | null;
    bookingDate: string;
    bookingTime: string;
    pet?: { name: string } | null;
    service?: { name: string } | null;
  } | null;
}

export default function OwnerPaymentsPage() {
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [receipt, setReceipt] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    apiRequest<PaymentItem[]>('/payments/my')
      .then((data) => setPayments(Array.isArray(data) ? data : []))
      .catch(() => [])
      .finally(() => setLoading(false));
  }, []);

  const totalPaid = useMemo(
    () =>
      payments
        .filter((p) => p.status === 'PAID')
        .reduce((s, p) => s + Number(p.amount || 0), 0),
    [payments],
  );

  const paidCount = payments.filter((p) => p.status === 'PAID').length;
  const failedCount = payments.filter((p) => p.status === 'FAILED').length;

  async function viewReceipt(id: number) {
    const res = await apiRequest<Record<string, unknown>>(
      `/payments/${id}/receipt`,
    );
    setReceipt(res);
  }

  return (
    <AppShell allowedRoles={['owner']} title="PAYMENTS & RECEIPTS 💳">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-black text-[#240702]">
            Payment History &amp; Receipts
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Track sandbox transactions and print official booking receipts.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Total Paid"
            value={`৳${totalPaid.toLocaleString()}`}
            icon={<DollarSign size={22} className="text-emerald-700" />}
            color="bg-[#C8E283]"
          />
          <StatCard
            label="Verified Payments"
            value={paidCount}
            icon={<CheckCircle size={22} className="text-[#310E68]" />}
            color="bg-[#E6D7FF]"
          />
          <StatCard
            label="Failed Attempts"
            value={failedCount}
            icon={<AlertCircle size={22} className="text-orange-700" />}
            color="bg-[#FFA364]"
          />
        </div>

        <div className="bg-white rounded-3xl border border-gray-100 p-5 shadow-xs">
          {loading ? (
            <div className="h-40 animate-pulse bg-gray-50 rounded-2xl" />
          ) : (
            <DataTable<PaymentItem>
              data={payments}
              emptyMessage="No sandbox payments recorded yet."
              columns={[
                {
                  key: 'transactionReference',
                  label: 'Transaction Ref',
                  render: (p) => (
                    <span className="font-mono text-xs font-bold">
                      {p.transactionReference || `PAY-${p.id}`}
                    </span>
                  ),
                },
                {
                  key: 'service',
                  label: 'Service & Pet',
                  render: (p) => (
                    <div>
                      <p className="font-semibold">
                        {p.booking?.service?.name || `Booking #${p.bookingId}`}
                      </p>
                      <p className="text-xs text-gray-500">
                        {p.booking?.pet?.name || ''} •{' '}
                        {p.booking?.bookingDate || ''}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'amount',
                  label: 'Amount',
                  render: (p) => (
                    <span className="font-bold">
                      {p.currency} {Number(p.amount).toLocaleString()}
                    </span>
                  ),
                },
                {
                  key: 'method',
                  label: 'Method',
                  render: (p) => <span className="text-xs">{p.method}</span>,
                },
                {
                  key: 'status',
                  label: 'Status',
                  render: (p) => <StatusBadge status={p.status} />,
                },
                {
                  key: 'actions',
                  label: 'Receipt',
                  render: (p) =>
                    p.status === 'PAID' ? (
                      <button
                        onClick={() => viewReceipt(p.id)}
                        className="px-3 py-1.5 rounded-xl bg-[#E6D7FF] text-[#310E68] text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Printer size={12} /> View
                      </button>
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    ),
                },
              ]}
            />
          )}
        </div>
      </div>

      <Modal
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="Printable Payment Receipt"
        size="md"
      >
        {receipt && (
          <div className="space-y-4 print-receipt text-xs">
            <div className="rounded-2xl bg-[#FBFBE8] p-5 space-y-2 border border-amber-100">
              <div className="flex items-center justify-between">
                <p className="font-black text-base text-[#240702]">
                  PawCare Hub Receipt
                </p>
                <CreditCard size={18} className="text-[#F26419]" />
              </div>
              <p>
                <strong>Receipt #:</strong> {String(receipt.receiptNumber)}
              </p>
              <p>
                <strong>Transaction Ref:</strong>{' '}
                {String(receipt.transactionReference)}
              </p>
              <p>
                <strong>Method:</strong> {String(receipt.method)}
              </p>
              <p>
                <strong>Amount:</strong> {String(receipt.currency)}{' '}
                {Number(receipt.amount).toLocaleString()}
              </p>
              <p>
                <strong>Paid At:</strong>{' '}
                {receipt.paidAt
                  ? new Date(String(receipt.paidAt)).toLocaleString()
                  : 'N/A'}
              </p>
            </div>
            <button
              onClick={() => window.print()}
              className="w-full py-2.5 rounded-xl bg-[#240702] text-white font-bold flex items-center justify-center gap-2"
            >
              <Printer size={14} /> Print Receipt
            </button>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
