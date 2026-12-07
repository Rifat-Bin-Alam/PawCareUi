'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell, StatusBadge } from '@/components/shared';
import { apiRequest } from '@/lib/api';
import { useCurrentDateStrings } from '@/lib/date-utils';
import {
  Calendar,
  Clock,
  CheckCircle2,
  CreditCard,
  Printer,
  AlertCircle,
  ArrowRight,
  PawPrint,
} from 'lucide-react';

interface Pet {
  id: number;
  name: string;
  species: string;
  breed: string | null;
}

interface Service {
  id: number;
  name: string;
  category: string;
  description: string;
  price: number;
  advanceAmount: number;
  durationMinutes: number;
  provider?: { id: number; fullName: string } | null;
  department?: { id: number; name: string } | null;
}

interface CreatedBooking {
  id: number;
  bookingRef: string | null;
  bookingDate: string;
  bookingTime: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  advanceAmount: number;
}

interface ReceiptData {
  receiptNumber: string;
  transactionReference: string;
  status: string;
  currency: string;
  amount: number;
  advanceAmount: number;
  method: string;
  paidAt: string;
  customer?: { fullName: string; email: string; phone: string } | null;
  booking?: {
    bookingRef: string | null;
    bookingDate: string;
    bookingTime: string;
    pet?: { name: string; species: string } | null;
    service?: { name: string; category: string } | null;
    provider?: { fullName: string } | null;
  } | null;
}

export default function NewBookingPage() {
  const { today, tomorrow } = useCurrentDateStrings();
  const [services, setServices] = useState<Service[]>([]);
  const [pets, setPets] = useState<Pet[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [selectedPetId, setSelectedPetId] = useState<string>('');
  const [bookingDate, setBookingDate] = useState<string>('');
  const [slots, setSlots] = useState<string[]>([]);
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [symptomSummary, setSymptomSummary] = useState('');
  const [rebookFromBookingId, setRebookFromBookingId] = useState<number | null>(
    null,
  );

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Step 2 & 3: Booking + Sandbox Checkout + Receipt
  const [createdBooking, setCreatedBooking] = useState<CreatedBooking | null>(
    null,
  );
  const [paymentMethod, setPaymentMethod] = useState('Sandbox bKash');
  const [paymentStatusMsg, setPaymentStatusMsg] = useState('');
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sid = params.get('serviceId');
    const dateParam = params.get('date');
    const timeParam = params.get('time');
    const rebookParam = params.get('rebookFrom');

    Promise.all([
      apiRequest<Service[]>('/services/catalog'),
      apiRequest<Pet[]>('/pets'),
    ])
      .then(([sList, pList]) => {
        const activeServices = Array.isArray(sList) ? sList : [];
        const myPets = Array.isArray(pList) ? pList : [];
        setServices(activeServices);
        setPets(myPets);
        if (sid && /^\d+$/.test(sid)) {
          setSelectedServiceId(sid);
        } else if (activeServices.length > 0) {
          setSelectedServiceId(String(activeServices[0].id));
        }
        if (dateParam) setBookingDate(dateParam);
        if (timeParam) setSelectedTime(timeParam);
        if (rebookParam && /^\d+$/.test(rebookParam)) {
          setRebookFromBookingId(Number(rebookParam));
        }
        if (myPets.length > 0) {
          setSelectedPetId(String(myPets[0].id));
        }
      })
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load booking data.',
        );
      })
      .finally(() => setLoading(false));
  }, []);

  const effectiveBookingDate = bookingDate || tomorrow;

  useEffect(() => {
    if (!selectedServiceId || !effectiveBookingDate) return;
    let active = true;
    (async () => {
      setSlotsLoading(true);
      try {
        const res = await apiRequest<string[]>(
          `/availability/slots?serviceId=${selectedServiceId}&date=${effectiveBookingDate}`,
        );
        if (active) {
          const list = Array.isArray(res) ? res : [];
          setSlots(list);
          if (!list.includes(selectedTime)) {
            setSelectedTime(list[0] ?? '');
          }
        }
      } catch {
        if (active) setSlots([]);
      } finally {
        if (active) setSlotsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedServiceId, effectiveBookingDate]);

  const selectedService = services.find(
    (s) => String(s.id) === selectedServiceId,
  );
  const selectedPet = pets.find((p) => String(p.id) === selectedPetId);

  async function handleConfirmBooking() {
    if (
      !selectedServiceId ||
      !selectedPetId ||
      !effectiveBookingDate ||
      !selectedTime
    ) {
      setError('Please select a service, pet, date, and open time slot.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const booking = await apiRequest<CreatedBooking>('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          petId: Number(selectedPetId),
          serviceId: Number(selectedServiceId),
          bookingDate: effectiveBookingDate,
          bookingTime: selectedTime,
          notes: notes.trim() || undefined,
          symptomSummary: symptomSummary.trim() || undefined,
          rebookedFromBookingId: rebookFromBookingId ?? undefined,
        }),
      });
      setCreatedBooking(booking);
      setStep(2);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Booking failed. This slot may have just been reserved.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSandboxPay(outcome: 'PAID' | 'FAILED') {
    if (!createdBooking) return;
    setError('');
    setPaymentStatusMsg('');
    setSubmitting(true);
    try {
      const payment = await apiRequest<{ id: number }>('/payments', {
        method: 'POST',
        body: JSON.stringify({
          bookingId: createdBooking.id,
          currency: 'BDT',
          method: paymentMethod,
        }),
      });

      const verified = await apiRequest<{ id: number; status: string }>(
        `/payments/${payment.id}/verify`,
        {
          method: 'POST',
          body: JSON.stringify({ result: outcome }),
        },
      );

      if (verified.status === 'PAID') {
        const rcp = await apiRequest<ReceiptData>(
          `/payments/${payment.id}/receipt`,
        );
        setReceipt(rcp);
        setCreatedBooking({ ...createdBooking, paymentStatus: 'PAID' });
        setStep(3);
      } else {
        setCreatedBooking({ ...createdBooking, paymentStatus: 'FAILED' });
        setPaymentStatusMsg(
          'Sandbox payment failed as simulated. The booking remains unpaid and you can retry checkout anytime.',
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Payment processing failed.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell allowedRoles={['owner']} title="BOOK APPOINTMENT 📅">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Progress Stepper */}
        <div className="bg-white rounded-3xl p-4 border border-gray-100 flex items-center justify-between text-xs font-bold">
          {[
            { num: 1, label: '1. Select Service, Pet & Slot' },
            { num: 2, label: '2. Sandbox Payment Checkout' },
            { num: 3, label: '3. Confirmation & Receipt' },
          ].map((s) => (
            <div
              key={s.num}
              className={`flex-1 text-center py-2 px-3 rounded-2xl ${
                step === s.num
                  ? 'bg-[#F26419] text-white'
                  : step > s.num
                    ? 'bg-[#C8E283] text-emerald-950'
                    : 'text-gray-400'
              }`}
            >
              {s.label}
            </div>
          ))}
        </div>

        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-700 flex items-center gap-2">
            <AlertCircle size={18} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="h-72 rounded-3xl bg-white animate-pulse" />
        ) : pets.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 text-center space-y-4">
            <PawPrint size={44} className="mx-auto text-[#F26419]" />
            <h2 className="text-xl font-black">Register a Pet First</h2>
            <p className="text-sm text-gray-500">
              You must create at least one pet profile before booking an
              appointment.
            </p>
            <Link
              href="/pets"
              className="inline-block px-6 py-3 rounded-2xl bg-[#F26419] text-white font-bold text-sm"
            >
              + Go to My Pets
            </Link>
          </div>
        ) : step === 1 ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-gray-100 space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 mb-1.5">
                  1. Choose Service
                </label>
                <select
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl border border-gray-200 text-sm font-semibold bg-white outline-none focus:border-[#F26419]"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.category}) — ৳
                      {Number(s.price).toLocaleString()} ({s.durationMinutes}{' '}
                      mins)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 mb-1.5">
                  2. Select Registered Pet
                </label>
                <select
                  value={selectedPetId}
                  onChange={(e) => setSelectedPetId(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl border border-gray-200 text-sm font-semibold bg-white outline-none focus:border-[#F26419]"
                >
                  {pets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.species}
                      {p.breed ? ` • ${p.breed}` : ''})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 mb-1.5">
                  3. Select Appointment Date
                </label>
                <input
                  type="date"
                  min={today || undefined}
                  value={effectiveBookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl border border-gray-200 text-sm outline-none focus:border-[#F26419]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 mb-2">
                  4. Select Open Time Slot ({slots.length} available)
                </label>
                {slotsLoading ? (
                  <p className="text-xs text-gray-500 py-3">
                    Checking available slots...
                  </p>
                ) : slots.length === 0 ? (
                  <p className="text-xs text-amber-700 bg-amber-50 p-3 rounded-xl">
                    No open slots on {bookingDate}. Please choose another date.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-48 overflow-y-auto">
                    {slots.map((time) => (
                      <button
                        key={time}
                        type="button"
                        onClick={() => setSelectedTime(time)}
                        className={`py-2 px-2 rounded-xl text-xs font-bold transition border ${
                          selectedTime === time
                            ? 'bg-[#F26419] text-white border-[#F26419]'
                            : 'bg-[#FBFBE8] text-[#240702] border-gray-200 hover:border-[#F26419]'
                        }`}
                      >
                        {time}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 mb-1.5">
                  Notes for Provider (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Special care preferences or instructions..."
                  className="w-full px-4 py-2.5 rounded-2xl border border-gray-200 text-sm outline-none focus:border-[#F26419]"
                />
              </div>

              {selectedService?.category === 'VETERINARY' && (
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-700 mb-1.5">
                    Pre-Visit Clinical Symptoms (Private to Veterinarian)
                  </label>
                  <textarea
                    rows={2}
                    value={symptomSummary}
                    onChange={(e) => setSymptomSummary(e.target.value)}
                    placeholder="Describe symptoms, appetite, or concerns for Dr. Masum..."
                    className="w-full px-4 py-2.5 rounded-2xl border border-gray-200 text-sm outline-none focus:border-[#F26419]"
                  />
                </div>
              )}
            </div>

            {/* Review & Confirm Card */}
            <div className="bg-[#240702] text-white rounded-3xl p-6 h-fit space-y-4">
              <h3 className="text-lg font-black">Booking Summary</h3>
              {selectedService ? (
                <div className="space-y-2.5 text-xs text-white/80">
                  <div className="flex justify-between">
                    <span>Service:</span>
                    <span className="font-bold text-white text-right">
                      {selectedService.name}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Department:</span>
                    <span className="font-semibold text-white">
                      {selectedService.department?.name ||
                        selectedService.category}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Specialist:</span>
                    <span className="font-semibold text-white">
                      {selectedService.provider?.fullName || 'Assigned Staff'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Pet:</span>
                    <span className="font-semibold text-white">
                      {selectedPet?.name || '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Schedule:</span>
                    <span className="font-semibold text-[#FFBE6B]">
                      {bookingDate} • {selectedTime || 'Select slot'}
                    </span>
                  </div>
                  <div className="border-t border-white/15 pt-3 flex justify-between text-sm">
                    <span>Total Price:</span>
                    <span className="font-black text-white">
                      ৳{Number(selectedService.price).toLocaleString()}
                    </span>
                  </div>
                  {selectedService.advanceAmount > 0 && (
                    <div className="flex justify-between text-xs text-[#C8E283]">
                      <span>Advance Payment Due:</span>
                      <span className="font-bold">
                        ৳
                        {Number(selectedService.advanceAmount).toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>
              ) : null}

              <button
                type="button"
                disabled={submitting || !selectedTime}
                onClick={handleConfirmBooking}
                className="w-full py-3.5 rounded-2xl bg-[#F26419] text-white font-bold text-sm hover:bg-[#d9560f] disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {submitting ? 'Reserving Slot...' : 'Confirm & Proceed to Pay'}
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        ) : step === 2 && createdBooking ? (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <span className="text-xs font-extrabold uppercase text-[#F26419]">
                  Slot Reserved ({createdBooking.bookingRef})
                </span>
                <h2 className="text-2xl font-black mt-1">
                  Sandbox Payment Checkout
                </h2>
              </div>
              <StatusBadge status={createdBooking.paymentStatus} />
            </div>

            {paymentStatusMsg && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-800 font-semibold">
                {paymentStatusMsg}
              </div>
            )}

            <div className="rounded-2xl bg-[#FBFBE8] p-5 space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Service:</span>
                <span className="font-bold">{selectedService?.name}</span>
              </div>
              <div className="flex justify-between">
                <span>Date &amp; Time:</span>
                <span className="font-bold">
                  {createdBooking.bookingDate} at {createdBooking.bookingTime}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Total Amount:</span>
                <span className="font-black text-lg text-[#F26419]">
                  ৳{Number(createdBooking.totalAmount).toLocaleString()}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-2">
                Sandbox Payment Method
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  'Sandbox bKash',
                  'Sandbox Card',
                  'Sandbox Debit',
                  'Mobile Banking',
                ].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border ${
                      paymentMethod === m
                        ? 'bg-[#240702] text-white border-[#240702]'
                        : 'bg-white text-gray-700 border-gray-200'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSandboxPay('PAID')}
                className="flex-1 py-3.5 px-5 rounded-2xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <CreditCard size={16} /> Simulate Successful Payment
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSandboxPay('FAILED')}
                className="py-3.5 px-5 rounded-2xl bg-red-100 text-red-700 font-bold text-sm hover:bg-red-200 disabled:opacity-60"
              >
                Simulate Failed Payment
              </button>
              <Link
                href="/bookings"
                className="py-3.5 px-5 rounded-2xl border border-gray-200 text-gray-700 font-bold text-sm"
              >
                Pay Later
              </Link>
            </div>
          </div>
        ) : step === 3 && receipt ? (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 space-y-6 print-receipt">
            <div className="flex items-center justify-between border-b pb-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 size={32} className="text-emerald-600" />
                <div>
                  <h2 className="text-2xl font-black text-[#240702]">
                    Booking &amp; Payment Confirmed!
                  </h2>
                  <p className="text-xs text-gray-500">
                    Official Sandbox Payment Receipt • {receipt.receiptNumber}
                  </p>
                </div>
              </div>
              <StatusBadge status={receipt.status} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-[#FBFBE8] p-5 rounded-2xl">
              <div>
                <p className="text-gray-500">Transaction Reference</p>
                <p className="font-mono font-bold text-sm">
                  {receipt.transactionReference}
                </p>
              </div>
              <div>
                <p className="text-gray-500">Booking Reference</p>
                <p className="font-mono font-bold text-sm">
                  {receipt.booking?.bookingRef}
                </p>
              </div>
              <div>
                <p className="text-gray-500">Pet &amp; Service</p>
                <p className="font-bold">
                  {receipt.booking?.pet?.name} — {receipt.booking?.service?.name}
                </p>
              </div>
              <div>
                <p className="text-gray-500">Appointment Schedule</p>
                <p className="font-bold">
                  {receipt.booking?.bookingDate} at{' '}
                  {receipt.booking?.bookingTime}
                </p>
              </div>
              <div>
                <p className="text-gray-500">Payment Method</p>
                <p className="font-bold">{receipt.method}</p>
              </div>
              <div>
                <p className="text-gray-500">Amount Paid</p>
                <p className="font-black text-base text-emerald-700">
                  {receipt.currency} {Number(receipt.amount).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2.5 rounded-xl bg-[#240702] text-white text-xs font-bold flex items-center gap-2"
              >
                <Printer size={15} /> Print Receipt
              </button>
              <Link
                href="/bookings"
                className="px-5 py-2.5 rounded-xl bg-[#F26419] text-white text-xs font-bold"
              >
                View My Bookings →
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
