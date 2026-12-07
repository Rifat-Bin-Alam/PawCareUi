'use client';

import { useEffect, useState } from 'react';
import { AppShell, EmptyState, StatusBadge } from '@/components/shared';
import { apiRequest } from '@/lib/api';
import { FileText, Calendar, Stethoscope, Sparkles } from 'lucide-react';

interface MedicalRecordItem {
  id: number;
  examinationDate: string;
  diagnosis: string;
  treatment: string;
  examinationNotes: string | null;
  prescription: string | null;
  followUpAdvice: string | null;
  followUpDate: string | null;
  petHealthStatus: string | null;
  simplifiedSummary: string | null;
  pet?: { id: number; name: string; species: string; breed: string | null } | null;
  veterinarian?: { id: number; fullName: string; specialty: string | null } | null;
  booking?: { bookingRef: string | null; service?: { name: string } | null } | null;
}

export default function VetRecordsPage() {
  const [records, setRecords] = useState<MedicalRecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<MedicalRecordItem[]>('/medical-records/owner/all')
      .then((data) => setRecords(Array.isArray(data) ? data : []))
      .catch((err) =>
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load veterinary records.',
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell allowedRoles={['owner']} title="VETERINARY MEDICAL RECORDS 🩺">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-black text-[#240702]">
            My Pets’ Medical Visit History
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Private clinical examination notes, treatment plans, care advice,
            and follow-up dates recorded by your veterinarian.
          </p>
        </div>

        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="h-44 rounded-3xl bg-white animate-pulse" />
        ) : records.length === 0 ? (
          <EmptyState
            icon={<FileText size={44} />}
            title="No Medical Records Yet"
            description="Once a veterinarian completes a checkup and saves clinical notes, they will appear here."
          />
        ) : (
          <div className="space-y-4">
            {records.map((rec) => (
              <article
                key={rec.id}
                className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 rounded-full bg-[#E6D7FF] text-[#310E68] text-xs font-bold">
                        {rec.pet?.name} ({rec.pet?.species})
                      </span>
                      {rec.petHealthStatus && (
                        <StatusBadge status={rec.petHealthStatus} />
                      )}
                    </div>
                    <h2 className="text-lg font-extrabold text-[#240702] mt-2">
                      {rec.booking?.service?.name || 'Veterinary Consultation'}
                    </h2>
                  </div>

                  <div className="text-right text-xs text-gray-500 space-y-1">
                    <p className="font-bold text-gray-800 flex items-center justify-end gap-1">
                      <Stethoscope size={13} className="text-[#F26419]" /> Dr.{' '}
                      {rec.veterinarian?.fullName || 'Veterinarian'}
                    </p>
                    <p className="flex items-center justify-end gap-1">
                      <Calendar size={12} /> Exam Date: {rec.examinationDate}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="rounded-2xl bg-[#FBFBE8] p-4 space-y-1">
                    <p className="text-xs font-bold uppercase text-gray-500">
                      Examination Notes &amp; Diagnosis
                    </p>
                    <p className="text-gray-800">
                      {rec.examinationNotes || rec.diagnosis}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#C8E283]/25 p-4 space-y-1">
                    <p className="text-xs font-bold uppercase text-emerald-900">
                      Treatment &amp; Care Advice
                    </p>
                    <p className="text-gray-800">{rec.treatment}</p>
                    {rec.followUpAdvice && (
                      <p className="text-xs text-emerald-950 pt-1">
                        <strong>Care Advice:</strong> {rec.followUpAdvice}
                      </p>
                    )}
                  </div>
                </div>

                {rec.prescription && (
                  <p className="text-xs text-gray-700 bg-gray-50 px-4 py-2.5 rounded-xl">
                    <strong>Prescription:</strong> {rec.prescription}
                  </p>
                )}

                {rec.simplifiedSummary && (
                  <div className="rounded-2xl bg-[#E6D7FF]/30 p-4 text-xs text-[#310E68] flex items-start gap-2">
                    <Sparkles size={15} className="shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Plain-Language Summary:</p>
                      <p className="mt-0.5">{rec.simplifiedSummary}</p>
                    </div>
                  </div>
                )}

                {rec.followUpDate && (
                  <p className="text-xs font-bold text-[#F26419]">
                    Recommended Follow-up Date: {rec.followUpDate}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
