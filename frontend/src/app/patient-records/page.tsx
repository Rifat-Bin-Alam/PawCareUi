'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AppShell, Modal, StatusBadge, EmptyState } from '@/components/shared';
import { apiRequest } from '@/lib/api';
import { useCurrentDateStrings } from '@/lib/date-utils';
import {
  PawPrint,
  FileText,
  Plus,
  Search,
  Calendar,
} from 'lucide-react';

interface AssignedPatient {
  pet: {
    id: number;
    name: string;
    species: string;
    breed: string | null;
    age: number | null;
    gender: string;
    weight: number | null;
    weightUnit: string;
    healthStatus: string;
  };
  owner: { id: number; fullName: string; phone: string } | null;
  bookings: Array<{
    id: number;
    bookingRef: string | null;
    bookingDate: string;
    bookingTime: string;
    status: string;
    serviceName: string;
    symptomSummary: string | null;
  }>;
  medicalRecords: Array<{
    id: number;
    examinationDate: string;
    diagnosis: string;
    treatment: string;
    examinationNotes: string | null;
    prescription: string | null;
    followUpAdvice: string | null;
    followUpDate: string | null;
    veterinarian?: { fullName: string } | null;
  }>;
}

export default function PatientRecordsPage() {
  const { today } = useCurrentDateStrings();
  const [patients, setPatients] = useState<AssignedPatient[]>([]);
  const [selectedPetId, setSelectedPetId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Add Clinical Note Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [bookingId, setBookingId] = useState('');
  const [examNotes, setExamNotes] = useState('');
  const [treatment, setTreatment] = useState('');
  const [prescription, setPrescription] = useState('');
  const [followUpAdvice, setFollowUpAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [petHealthStatus, setPetHealthStatus] = useState('Healthy');

  const loadPatients = useCallback(async () => {
    try {
      const data = await apiRequest<AssignedPatient[]>(
        '/medical-records/vet/patients',
      );
      const list = Array.isArray(data) ? data : [];
      setPatients(list);
      if (list.length > 0 && !selectedPetId) {
        setSelectedPetId(list[0].pet.id);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load patient records.',
      );
    } finally {
      setLoading(false);
    }
  }, [selectedPetId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPatients();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadPatients]);

  const filtered = patients.filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.pet.name.toLowerCase().includes(q) ||
      (p.pet.breed?.toLowerCase().includes(q) ?? false) ||
      (p.owner?.fullName.toLowerCase().includes(q) ?? false)
    );
  });

  const activePatient =
    filtered.find((p) => p.pet.id === selectedPetId) || filtered[0] || null;

  const eligibleBookings =
    activePatient?.bookings.filter(
      (b) => b.status === 'CONFIRMED' || b.status === 'COMPLETED',
    ) ?? [];

  async function handleSaveRecord(e: FormEvent) {
    e.preventDefault();
    if (!bookingId) return;
    setError('');
    try {
      await apiRequest('/medical-records', {
        method: 'POST',
        body: JSON.stringify({
          bookingId: Number(bookingId),
          examinationNotes: examNotes.trim(),
          diagnosis: examNotes.trim(),
          treatment: treatment.trim(),
          prescription: prescription.trim() || undefined,
          followUpAdvice: followUpAdvice.trim() || undefined,
          followUpDate: followUpDate || undefined,
          petHealthStatus,
          examinationDate: new Date().toISOString().slice(0, 10),
        }),
      });
      setModalOpen(false);
      setExamNotes('');
      setTreatment('');
      setPrescription('');
      setFollowUpAdvice('');
      setFollowUpDate('');
      setNotice('Clinical visit record saved successfully!');
      await loadPatients();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not save clinical record.',
      );
    }
  }

  return (
    <AppShell allowedRoles={['vet']} title="PATIENT CLINICAL RECORDS 📋">
      <div className="space-y-6">
        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 font-semibold">
            {notice}
          </div>
        )}

        {loading ? (
          <div className="h-48 rounded-3xl bg-white animate-pulse" />
        ) : patients.length === 0 ? (
          <EmptyState
            icon={<PawPrint size={44} />}
            title="No Assigned Patients Yet"
            description="Pets booked for your veterinary services will appear here with their prior clinical history."
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Patient List */}
            <div className="lg:col-span-4 bg-white rounded-3xl p-4 border border-gray-100 space-y-3 h-fit">
              <div className="relative">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search patient or owner..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none focus:border-[#F26419]"
                />
              </div>

              <div className="space-y-2">
                {filtered.map((item) => (
                  <button
                    key={item.pet.id}
                    onClick={() => setSelectedPetId(item.pet.id)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition ${
                      activePatient?.pet.id === item.pet.id
                        ? 'bg-[#E6D7FF]/50 border-[#310E68]'
                        : 'bg-[#FBFBE8] border-transparent hover:border-gray-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-sm">{item.pet.name}</p>
                      <StatusBadge status={item.pet.healthStatus || 'Healthy'} />
                    </div>
                    <p className="text-xs text-gray-600 capitalize mt-0.5">
                      {item.pet.species} • {item.pet.breed || 'Mixed'} • Owner:{' '}
                      {item.owner?.fullName}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Active Patient Clinical File */}
            {activePatient && (
              <div className="lg:col-span-8 space-y-5">
                <div className="bg-white rounded-3xl p-6 border border-gray-100 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-2xl font-black">
                        {activePatient.pet.name}
                      </h2>
                      <StatusBadge
                        status={activePatient.pet.healthStatus || 'Healthy'}
                      />
                    </div>
                    <p className="text-xs text-gray-600 mt-1 capitalize">
                      {activePatient.pet.species} •{' '}
                      {activePatient.pet.breed || 'Mixed'} • Sex:{' '}
                      {activePatient.pet.gender} • Weight:{' '}
                      {activePatient.pet.weight
                        ? `${activePatient.pet.weight} ${activePatient.pet.weightUnit}`
                        : 'N/A'}{' '}
                      • Owner: {activePatient.owner?.fullName} (
                      {activePatient.owner?.phone})
                    </p>
                  </div>

                  {eligibleBookings.length > 0 && (
                    <button
                      onClick={() => {
                        setBookingId(String(eligibleBookings[0].id));
                        setPetHealthStatus(
                          activePatient.pet.healthStatus || 'Healthy',
                        );
                        setModalOpen(true);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#F26419] text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Plus size={14} /> Add Clinical Record
                    </button>
                  )}
                </div>

                {/* Prior Visit History */}
                <div className="bg-white rounded-3xl p-6 border border-gray-100 space-y-4">
                  <h3 className="text-base font-extrabold flex items-center gap-2">
                    <FileText size={16} className="text-[#310E68]" />{' '}
                    Chronological Veterinary Visit History (
                    {activePatient.medicalRecords.length})
                  </h3>

                  {activePatient.medicalRecords.length === 0 ? (
                    <p className="text-xs text-gray-400 py-6 text-center">
                      No previous veterinary visit records for this pet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {activePatient.medicalRecords.map((rec) => (
                        <div
                          key={rec.id}
                          className="rounded-2xl bg-[#FBFBE8] p-4 border border-amber-100 text-xs space-y-1.5"
                        >
                          <div className="flex justify-between font-bold text-[#310E68]">
                            <span className="flex items-center gap-1">
                              <Calendar size={12} /> {rec.examinationDate} • Dr.{' '}
                              {rec.veterinarian?.fullName}
                            </span>
                            {rec.followUpDate && (
                              <span className="bg-[#C8E283] text-emerald-950 px-2.5 py-0.5 rounded-full">
                                Follow-up: {rec.followUpDate}
                              </span>
                            )}
                          </div>
                          <p>
                            <strong>Examination / Diagnosis:</strong>{' '}
                            {rec.examinationNotes || rec.diagnosis}
                          </p>
                          <p>
                            <strong>Treatment:</strong> {rec.treatment}
                          </p>
                          {rec.prescription && (
                            <p>
                              <strong>Prescription:</strong> {rec.prescription}
                            </p>
                          )}
                          {rec.followUpAdvice && (
                            <p>
                              <strong>Care Advice:</strong> {rec.followUpAdvice}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Clinical Examination Notes"
        size="lg"
      >
        <form onSubmit={handleSaveRecord} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
              Appointment
            </label>
            <select
              value={bookingId}
              onChange={(e) => setBookingId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white"
            >
              {eligibleBookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bookingRef || `#${b.id}`} — {b.serviceName} ({b.bookingDate}{' '}
                  {b.bookingTime}) [{b.status}]
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
              Examination Notes &amp; Diagnosis *
            </label>
            <textarea
              required
              rows={3}
              value={examNotes}
              onChange={(e) => setExamNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
              Treatment *
            </label>
            <textarea
              required
              rows={2}
              value={treatment}
              onChange={(e) => setTreatment(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Care Advice
              </label>
              <input
                type="text"
                value={followUpAdvice}
                onChange={(e) => setFollowUpAdvice(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Follow-Up Date
              </label>
              <input
                type="date"
                min={today || undefined}
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Prescription
              </label>
              <input
                type="text"
                value={prescription}
                onChange={(e) => setPrescription(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Health Status
              </label>
              <select
                value={petHealthStatus}
                onChange={(e) => setPetHealthStatus(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white"
              >
                <option value="Healthy">Healthy</option>
                <option value="Under Treatment">Under Treatment</option>
                <option value="Needs Attention">Needs Attention</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border text-xs font-bold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#F26419] text-white text-xs font-bold"
            >
              Save &amp; Complete
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
