'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AppShell,
  Modal,
  StatusBadge,
  EmptyState,
} from '@/components/shared';
import { apiRequest, resolveAssetUrl } from '@/lib/api';
import { useCurrentDateStrings } from '@/lib/date-utils';
import {
  PawPrint,
  Plus,
  Pencil,
  Trash2,
  Eye,
  Upload,
  Calendar,
  FileText,
} from 'lucide-react';

interface Pet {
  id: number;
  name: string;
  species: string;
  breed: string | null;
  age: number | null;
  dateOfBirth: string | null;
  gender: 'MALE' | 'FEMALE' | 'UNKNOWN';
  weight: number | null;
  weightUnit: 'g' | 'kg';
  photoUrl: string | null;
  healthStatus: string;
  medicalNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

interface PetDetailsResponse {
  pet: Pet;
  bookings: Array<{
    id: number;
    bookingRef: string | null;
    bookingDate: string;
    bookingTime: string;
    status: string;
    service?: { name: string; category: string } | null;
    provider?: { fullName: string } | null;
  }>;
  medicalRecords: Array<{
    id: number;
    diagnosis: string;
    treatment: string;
    examinationNotes: string | null;
    followUpAdvice: string | null;
    followUpDate: string | null;
    examinationDate: string;
    veterinarian?: { fullName: string } | null;
  }>;
}

const cardColors = [
  'bg-[#FAD4E8]',
  'bg-[#E6D7FF]',
  'bg-[#C8E283]',
  'bg-[#FBFBE8]',
];

const emptyForm = {
  name: '',
  species: 'dog',
  breed: '',
  age: '',
  dateOfBirth: '',
  gender: 'UNKNOWN' as 'MALE' | 'FEMALE' | 'UNKNOWN',
  weight: '',
  weightUnit: 'kg' as 'g' | 'kg',
  medicalNotes: '',
};

export default function MyPetsPage() {
  const { today } = useCurrentDateStrings();
  const [pets, setPets] = useState<Pet[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Add / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPet, setEditingPet] = useState<Pet | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  // Unified Pet Details Modal
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [petDetails, setPetDetails] = useState<PetDetailsResponse | null>(null);

  const loadPets = useCallback(async () => {
    try {
      const data = await apiRequest<Pet[]>('/pets');
      setPets(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load pets.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPets();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadPets]);

  function openAddModal() {
    setEditingPet(null);
    setForm(emptyForm);
    setPhotoFile(null);
    setError('');
    setModalOpen(true);
  }

  function openEditModal(pet: Pet) {
    setEditingPet(pet);
    setForm({
      name: pet.name,
      species: pet.species,
      breed: pet.breed ?? '',
      age: pet.age !== null && pet.age !== undefined ? String(pet.age) : '',
      dateOfBirth: pet.dateOfBirth ?? '',
      gender: pet.gender,
      weight:
        pet.weight !== null && pet.weight !== undefined
          ? String(pet.weight)
          : '',
      weightUnit: pet.weightUnit ?? 'kg',
      medicalNotes: pet.medicalNotes ?? '',
    });
    setPhotoFile(null);
    setError('');
    setModalOpen(true);
  }

  async function openDetails(petId: number) {
    setDetailsOpen(true);
    setDetailsLoading(true);
    setPetDetails(null);
    try {
      const res = await apiRequest<PetDetailsResponse>(`/pets/${petId}/details`);
      setPetDetails(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load pet details.',
      );
      setDetailsOpen(false);
    } finally {
      setDetailsLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');

    const payload = {
      name: form.name.trim(),
      species: form.species.trim().toLowerCase(),
      breed: form.breed.trim() || undefined,
      age: form.age ? Number(form.age) : undefined,
      dateOfBirth: form.dateOfBirth || undefined,
      gender: form.gender,
      weight: form.weight ? Number(form.weight) : undefined,
      weightUnit: form.weight ? form.weightUnit : undefined,
      medicalNotes: form.medicalNotes.trim() || undefined,
    };

    try {
      let savedPet: Pet;
      if (editingPet) {
        savedPet = await apiRequest<Pet>(`/pets/${editingPet.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        savedPet = await apiRequest<Pet>('/pets', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      if (photoFile) {
        const fd = new FormData();
        fd.append('photo', photoFile);
        await apiRequest(`/pets/${savedPet.id}/photo`, {
          method: 'POST',
          body: fd,
        });
      }

      setModalOpen(false);
      setNotice(
        editingPet
          ? `${savedPet.name}'s profile was updated.`
          : `${savedPet.name} has been added to your pets!`,
      );
      await loadPets();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not save pet profile.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(pet: Pet) {
    if (!confirm(`Are you sure you want to remove ${pet.name}?`)) return;
    try {
      await apiRequest(`/pets/${pet.id}`, { method: 'DELETE' });
      setNotice(`${pet.name} has been removed.`);
      await loadPets();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove pet.');
    }
  }

  return (
    <AppShell allowedRoles={['owner']} title="MY PETS 🐾">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-[#240702]">
              My Registered Pets
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Manage pet profiles, upload photos, and view booking &amp;
              veterinary history.
            </p>
          </div>
          <button
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#F26419] text-white rounded-2xl font-bold text-sm hover:bg-[#d9560f] transition shadow-lg shadow-orange-500/20"
          >
            <Plus size={18} /> Add Pet
          </button>
        </div>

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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-56 rounded-3xl bg-white animate-pulse border border-gray-100"
              />
            ))}
          </div>
        ) : pets.length === 0 ? (
          <EmptyState
            icon={<PawPrint size={48} />}
            title="No Pets Registered Yet"
            description="Create a pet profile before booking veterinary, grooming, or boarding appointments."
            action={
              <button
                onClick={openAddModal}
                className="px-5 py-2.5 bg-[#F26419] text-white rounded-xl font-bold text-sm"
              >
                + Add Your First Pet
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {pets.map((pet, i) => {
              const photoSrc = resolveAssetUrl(pet.photoUrl);
              return (
                <article
                  key={pet.id}
                  className={`${
                    cardColors[i % cardColors.length]
                  } rounded-3xl p-5 flex flex-col justify-between shadow-xs border border-black/5`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="w-16 h-16 rounded-2xl bg-white/80 flex items-center justify-center text-3xl overflow-hidden shadow-xs">
                        {photoSrc ? (
                          <img
                            src={photoSrc}
                            alt={pet.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          '🐾'
                        )}
                      </div>
                      <StatusBadge status={pet.healthStatus || 'Healthy'} />
                    </div>

                    <h2 className="mt-4 text-xl font-black text-[#240702]">
                      {pet.name}
                    </h2>
                    <p className="text-xs font-semibold text-gray-700 capitalize">
                      {pet.species}
                      {pet.breed ? ` • ${pet.breed}` : ''}
                    </p>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs bg-white/70 rounded-2xl p-3">
                      <div>
                        <p className="text-gray-500">Sex</p>
                        <p className="font-bold">{pet.gender}</p>
                      </div>
                      <div>
                        <p className="text-gray-500">Weight</p>
                        <p className="font-bold">
                          {pet.weight
                            ? `${pet.weight} ${pet.weightUnit}`
                            : 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-500">Age</p>
                        <p className="font-bold">
                          {pet.age !== null && pet.age !== undefined
                            ? `${pet.age} yr`
                            : pet.dateOfBirth || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-500">Added</p>
                        <p className="font-bold">
                          {new Date(pet.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <button
                      onClick={() => openDetails(pet.id)}
                      className="flex-1 py-2 px-3 rounded-xl bg-[#240702] text-white text-xs font-bold flex items-center justify-center gap-1 hover:bg-[#3a1508]"
                    >
                      <Eye size={13} /> Details
                    </button>
                    <button
                      onClick={() => openEditModal(pet)}
                      className="p-2 rounded-xl bg-white text-gray-800 hover:bg-gray-50"
                      title="Edit Pet"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => handleDelete(pet)}
                      className="p-2 rounded-xl bg-white text-red-600 hover:bg-red-50"
                      title="Delete Pet"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Pet Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPet ? `Edit ${editingPet.name}` : 'Register New Pet'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Pet Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-[#F26419]"
                placeholder="e.g. Coco"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Species / Animal Type *
              </label>
              <select
                value={form.species}
                onChange={(e) => setForm({ ...form, species: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white outline-none focus:border-[#F26419]"
              >
                <option value="dog">Dog</option>
                <option value="cat">Cat</option>
                <option value="bird">Bird</option>
                <option value="rabbit">Rabbit</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Breed
              </label>
              <input
                type="text"
                value={form.breed}
                onChange={(e) => setForm({ ...form, breed: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-[#F26419]"
                placeholder="e.g. Persian / Golden Retriever"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Sex
              </label>
              <select
                value={form.gender}
                onChange={(e) =>
                  setForm({
                    ...form,
                    gender: e.target.value as 'MALE' | 'FEMALE' | 'UNKNOWN',
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white outline-none focus:border-[#F26419]"
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="UNKNOWN">Unknown</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Age (Years)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="50"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-[#F26419]"
                placeholder="e.g. 2"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Date of Birth
              </label>
              <input
                type="date"
                max={today || undefined}
                value={form.dateOfBirth}
                onChange={(e) =>
                  setForm({ ...form, dateOfBirth: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-[#F26419]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                  Weight
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={form.weight}
                  onChange={(e) => setForm({ ...form, weight: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-[#F26419]"
                  placeholder="4.2"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                  Unit
                </label>
                <select
                  value={form.weightUnit}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      weightUnit: e.target.value as 'g' | 'kg',
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white outline-none focus:border-[#F26419]"
                >
                  <option value="kg">kg</option>
                  <option value="g">g</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Pet Photo (JPEG/PNG/WEBP, max 5MB)
              </label>
              <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-gray-300 text-xs font-semibold text-gray-600 cursor-pointer hover:border-[#F26419]">
                <Upload size={15} />
                <span className="truncate">
                  {photoFile ? photoFile.name : 'Choose image file...'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
              Care / Medical Notes
            </label>
            <textarea
              rows={3}
              value={form.medicalNotes}
              onChange={(e) =>
                setForm({ ...form, medicalNotes: e.target.value })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-[#F26419]"
              placeholder="Allergies, vaccination status, or gentle handling notes..."
            />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#F26419] text-white text-xs font-bold hover:bg-[#d9560f] disabled:opacity-60"
            >
              {saving
                ? 'Saving...'
                : editingPet
                  ? 'Save Changes'
                  : 'Create Pet'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Unified Pet Details Modal (Profile + Bookings + Vet Visit Records) */}
      <Modal
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        title={petDetails ? `${petDetails.pet.name} — Full Care Profile` : 'Pet Details'}
        size="xl"
      >
        {detailsLoading ? (
          <p className="py-10 text-center text-sm text-gray-500">
            Loading pet profile and visit history...
          </p>
        ) : petDetails ? (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start bg-[#FBFBE8] p-5 rounded-2xl">
              <div className="w-20 h-20 rounded-2xl bg-[#FAD4E8] flex items-center justify-center text-4xl overflow-hidden shrink-0">
                {resolveAssetUrl(petDetails.pet.photoUrl) ? (
                  <img
                    src={resolveAssetUrl(petDetails.pet.photoUrl)!}
                    alt={petDetails.pet.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  '🐾'
                )}
              </div>
              <div className="flex-1 space-y-1 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <h4 className="text-xl font-black">{petDetails.pet.name}</h4>
                  <StatusBadge status={petDetails.pet.healthStatus || 'Healthy'} />
                </div>
                <p className="text-xs text-gray-600 capitalize">
                  {petDetails.pet.species} • {petDetails.pet.breed || 'Mixed'} •{' '}
                  {petDetails.pet.gender} •{' '}
                  {petDetails.pet.weight
                    ? `${petDetails.pet.weight} ${petDetails.pet.weightUnit}`
                    : 'Weight N/A'}
                </p>
                {petDetails.pet.medicalNotes && (
                  <p className="text-xs text-gray-700 pt-1">
                    <strong>Owner Notes:</strong> {petDetails.pet.medicalNotes}
                  </p>
                )}
              </div>
            </div>

            {/* Booking History */}
            <div>
              <h5 className="text-sm font-extrabold uppercase tracking-wider text-gray-700 flex items-center gap-1.5 mb-3">
                <Calendar size={15} className="text-[#F26419]" /> Booking
                History ({petDetails.bookings.length})
              </h5>
              {petDetails.bookings.length === 0 ? (
                <p className="text-xs text-gray-400 bg-gray-50 p-4 rounded-xl">
                  No bookings recorded for this pet.
                </p>
              ) : (
                <div className="space-y-2">
                  {petDetails.bookings.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-gray-50 text-xs"
                    >
                      <div>
                        <p className="font-bold text-gray-900">
                          {b.service?.name || 'Service'}{' '}
                          <span className="font-mono text-gray-400">
                            ({b.bookingRef || `#${b.id}`})
                          </span>
                        </p>
                        <p className="text-gray-500">
                          {b.bookingDate} at {b.bookingTime} • Provider:{' '}
                          {b.provider?.fullName}
                        </p>
                      </div>
                      <StatusBadge status={b.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Veterinary Visit History */}
            <div>
              <h5 className="text-sm font-extrabold uppercase tracking-wider text-gray-700 flex items-center gap-1.5 mb-3">
                <FileText size={15} className="text-[#310E68]" /> Veterinary
                Visit History ({petDetails.medicalRecords.length})
              </h5>
              {petDetails.medicalRecords.length === 0 ? (
                <p className="text-xs text-gray-400 bg-gray-50 p-4 rounded-xl">
                  No clinical visit records saved yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {petDetails.medicalRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className="p-4 rounded-2xl bg-[#E6D7FF]/25 border border-[#E6D7FF] text-xs space-y-1.5"
                    >
                      <div className="flex justify-between font-bold text-[#310E68]">
                        <span>
                          Visit: {rec.examinationDate} • Dr.{' '}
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
                        <strong>Treatment &amp; Advice:</strong>{' '}
                        {rec.treatment}
                        {rec.followUpAdvice ? ` — ${rec.followUpAdvice}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </AppShell>
  );
}
