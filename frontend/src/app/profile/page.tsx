'use client';

import { useState, type FormEvent } from 'react';
import { AppShell, Modal } from '@/components/shared';
import { usePawCare, type FrontendRole } from '@/context/PawCareContext';
import { apiRequest } from '@/lib/api';
import {
  Mail,
  Phone,
  MapPin,
  Stethoscope,
  ShieldCheck,
  Calendar,
  Edit3,
  CheckCircle2,
} from 'lucide-react';

export default function ProfilePage() {
  const { user, refreshUser } = usePawCare();

  const [modalOpen, setModalOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [bio, setBio] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function openEditModal() {
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone || '');
      setAddress(user.address || '');
      setBio(user.bio || '');
      setSpecialty(user.specialty || '');
    }
    setError('');
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await apiRequest('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          address: address.trim(),
          bio: bio.trim(),
          specialty:
            user?.role === 'vet' || user?.role === 'provider'
              ? specialty.trim()
              : undefined,
        }),
      });
      await refreshUser();
      setModalOpen(false);
      setNotice('Profile information successfully updated!');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update profile.',
      );
    } finally {
      setSaving(false);
    }
  }

  const roleLabels: Record<FrontendRole, string> = {
    owner: 'Pet Owner',
    vet: 'Veterinary Doctor',
    provider: 'Grooming & Boarding Staff',
    admin: 'Platform Administrator',
  };

  return (
    <AppShell title="ACCOUNT & PROFILE SETTINGS ⚙️">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-[#240702]">
              Account &amp; Profile Settings
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Update your contact details, address, and professional bio.
            </p>
          </div>
          <button
            onClick={openEditModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#F26419] text-white font-bold text-sm shadow-lg shadow-orange-500/20"
          >
            <Edit3 size={16} /> Edit Profile
          </button>
        </div>

        {notice && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 font-semibold flex items-center gap-2">
            <CheckCircle2 size={16} /> {notice}
          </div>
        )}

        {user && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-[#FBFBE8] rounded-3xl p-6 sm:p-8 border border-[#ececb5] space-y-6">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
                <div className="w-20 h-20 rounded-3xl bg-[#F26419] text-white text-3xl font-black flex items-center justify-center shadow-lg shrink-0">
                  {user.name[0]?.toUpperCase() || 'U'}
                </div>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <h2 className="text-2xl font-black">{user.name}</h2>
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#E6D7FF] text-[#310E68]">
                      {roleLabels[user.role]}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 flex items-center justify-center sm:justify-start gap-1.5">
                    <Mail size={13} /> {user.email}
                  </p>
                  {user.specialty && (
                    <p className="text-xs font-bold text-[#F26419] flex items-center justify-center sm:justify-start gap-1">
                      <Stethoscope size={13} /> {user.specialty}
                    </p>
                  )}
                </div>
              </div>

              {user.bio && (
                <div className="bg-white rounded-2xl p-4 text-sm text-gray-700 border border-amber-100">
                  <p className="text-[11px] font-bold uppercase text-gray-400 mb-1">
                    About
                  </p>
                  {user.bio}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-white rounded-2xl p-4 border border-amber-100 space-y-1">
                  <p className="text-gray-400 uppercase text-[10px] font-bold flex items-center gap-1">
                    <Phone size={12} className="text-[#F26419]" /> Phone Number
                  </p>
                  <p className="font-bold text-gray-900">
                    {user.phone || 'Not provided'}
                  </p>
                </div>
                <div className="bg-white rounded-2xl p-4 border border-amber-100 space-y-1">
                  <p className="text-gray-400 uppercase text-[10px] font-bold flex items-center gap-1">
                    <MapPin size={12} className="text-[#F26419]" /> Address /
                    Clinic
                  </p>
                  <p className="font-bold text-gray-900">
                    {user.address || 'Dhaka, Bangladesh'}
                  </p>
                </div>
                <div className="bg-white rounded-2xl p-4 border border-amber-100 space-y-1">
                  <p className="text-gray-400 uppercase text-[10px] font-bold flex items-center gap-1">
                    <Calendar size={12} className="text-[#310E68]" /> Member
                    Since
                  </p>
                  <p className="font-bold text-gray-900">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="bg-white rounded-2xl p-4 border border-amber-100 space-y-1">
                  <p className="text-gray-400 uppercase text-[10px] font-bold flex items-center gap-1">
                    <ShieldCheck size={12} className="text-emerald-700" />{' '}
                    Account Status
                  </p>
                  <p className="font-bold text-emerald-700">
                    {user.accountStatus}
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 bg-[#240702] text-white rounded-3xl p-6 space-y-4 h-fit">
              <span className="text-3xl">🐾</span>
              <h3 className="text-lg font-bold">PawCare Hub Practicum</h3>
              <p className="text-xs text-white/75 leading-relaxed">
                Smart Pet Services Booking and Management System powered by
                NestJS, TypeORM, SQLite, JWT Authentication, and Next.js.
              </p>
              <div className="border-t border-white/10 pt-3 text-xs space-y-1.5">
                <p>
                  <span className="text-white/50">Developer:</span>{' '}
                  <strong className="text-[#FFA364]">
                    Farhana Karim Labonno
                  </strong>
                </p>
                <p>
                  <span className="text-white/50">Student ID:</span>{' '}
                  <strong>23103225</strong>
                </p>
                <p>
                  <span className="text-white/50">Institution:</span>{' '}
                  <strong>IUBAT</strong>
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Edit Account Profile"
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
              />
            </div>
          </div>
          {(user?.role === 'vet' || user?.role === 'provider') && (
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Specialty / Role Focus
              </label>
              <input
                type="text"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
              Bio
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border text-xs font-bold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#F26419] text-white text-xs font-bold"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
