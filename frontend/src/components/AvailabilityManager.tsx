'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiRequest } from '@/lib/api';
import { useCurrentDateStrings } from '@/lib/date-utils';
import { StatusBadge } from '@/components/shared';
import { Clock, Calendar, Plus, Trash2, CheckCircle2 } from 'lucide-react';

interface WeeklySchedule {
  id: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isAvailable: boolean;
}

interface AvailabilityException {
  id: number;
  exceptionDate: string;
  isUnavailable: boolean;
  startTime: string | null;
  endTime: string | null;
  reason: string | null;
}

interface TimeSlotItem {
  id: number;
  slotDate: string;
  startTime: string;
  endTime: string;
  status: string;
}

const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function AvailabilityManager() {
  const { today, tomorrow } = useCurrentDateStrings();
  const [schedules, setSchedules] = useState<WeeklySchedule[]>([]);
  const [exceptions, setExceptions] = useState<AvailabilityException[]>([]);
  const [timeSlots, setTimeSlots] = useState<TimeSlotItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // New Weekly Schedule Form
  const [dayOfWeek, setDayOfWeek] = useState('0');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');

  // New Explicit TimeSlot Form
  const [slotDate, setSlotDate] = useState('');
  const [slotStart, setSlotStart] = useState('10:00');
  const [slotEnd, setSlotEnd] = useState('11:00');

  // New Date Exception Form
  const [exDate, setExDate] = useState('');
  const [exUnavailable, setExUnavailable] = useState(true);
  const [exReason, setExReason] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [sched, exc, slots] = await Promise.all([
        apiRequest<WeeklySchedule[]>('/availability/my-schedule'),
        apiRequest<AvailabilityException[]>('/availability/my-exceptions'),
        apiRequest<TimeSlotItem[]>('/availability/my-time-slots'),
      ]);
      setSchedules(Array.isArray(sched) ? sched : []);
      setExceptions(Array.isArray(exc) ? exc : []);
      setTimeSlots(Array.isArray(slots) ? slots : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load availability.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAll]);

  async function addSchedule(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/availability/schedule', {
        method: 'POST',
        body: JSON.stringify({
          dayOfWeek: Number(dayOfWeek),
          startTime,
          endTime,
          isAvailable: true,
        }),
      });
      setNotice('Weekly working day added.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add schedule.');
    }
  }

  async function deleteSchedule(id: number) {
    await apiRequest(`/availability/schedule/${id}`, { method: 'DELETE' });
    await loadAll();
  }

  async function addTimeSlot(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/availability/time-slots', {
        method: 'POST',
        body: JSON.stringify({
          slotDate: slotDate || tomorrow,
          startTime: slotStart,
          endTime: slotEnd,
        }),
      });
      setNotice('Open time slot published.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create slot.');
    }
  }

  async function toggleSlot(slot: TimeSlotItem) {
    const next = slot.status === 'AVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE';
    try {
      await apiRequest(`/availability/time-slots/${slot.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update slot.');
    }
  }

  async function deleteSlot(id: number) {
    try {
      await apiRequest(`/availability/time-slots/${id}`, { method: 'DELETE' });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete slot.');
    }
  }

  async function addException(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/availability/exceptions', {
        method: 'POST',
        body: JSON.stringify({
          exceptionDate: exDate || tomorrow,
          isUnavailable: exUnavailable,
          reason: exReason.trim() || undefined,
        }),
      });
      setExReason('');
      setNotice('Date exception saved.');
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save exception.',
      );
    }
  }

  async function deleteException(id: number) {
    await apiRequest(`/availability/exceptions/${id}`, { method: 'DELETE' });
    await loadAll();
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 font-semibold flex items-center gap-2">
          <CheckCircle2 size={16} /> {notice}
        </div>
      )}

      {/* Explicit Published Time Slots */}
      <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs space-y-4">
        <h2 className="text-lg font-extrabold text-[#240702] flex items-center gap-2">
          <Clock size={18} className="text-[#F26419]" /> Publish Specific Time
          Slots
        </h2>
        <form
          onSubmit={addTimeSlot}
          className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">
              Date
            </label>
            <input
              type="date"
              min={today || undefined}
              value={slotDate || tomorrow}
              onChange={(e) => setSlotDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">
              Start Time
            </label>
            <input
              type="time"
              value={slotStart}
              onChange={(e) => setSlotStart(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">
              End Time
            </label>
            <input
              type="time"
              value={slotEnd}
              onChange={(e) => setSlotEnd(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border text-sm"
              required
            />
          </div>
          <button
            type="submit"
            className="py-2.5 px-4 rounded-xl bg-[#F26419] text-white text-xs font-bold flex items-center justify-center gap-1"
          >
            <Plus size={14} /> Add Slot
          </button>
        </form>

        {loading ? (
          <p className="text-xs text-gray-400">Loading slots...</p>
        ) : timeSlots.length === 0 ? (
          <p className="text-xs text-gray-400 py-3">
            No explicit slots published yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-72 overflow-y-auto pt-2">
            {timeSlots.map((slot) => (
              <div
                key={slot.id}
                className="rounded-2xl bg-[#FBFBE8] p-3.5 border border-amber-100 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-[#240702]">
                    {slot.slotDate} • {slot.startTime}–{slot.endTime}
                  </p>
                  <div className="mt-1">
                    <StatusBadge status={slot.status} />
                  </div>
                </div>
                {(slot.status === 'AVAILABLE' ||
                  slot.status === 'UNAVAILABLE') && (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => toggleSlot(slot)}
                      className="px-2.5 py-1 rounded-lg bg-white border text-[11px] font-bold hover:bg-gray-50"
                    >
                      {slot.status === 'AVAILABLE' ? 'Block' : 'Open'}
                    </button>
                    <button
                      onClick={() => deleteSlot(slot.id)}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                      title="Delete Slot"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Weekly Schedule + Date Exceptions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs space-y-4">
          <h2 className="text-lg font-extrabold text-[#240702] flex items-center gap-2">
            <Calendar size={18} className="text-[#310E68]" /> Weekly Working
            Hours
          </h2>
          <form
            onSubmit={addSchedule}
            className="grid grid-cols-3 gap-2 items-end"
          >
            <div>
              <label className="block text-[11px] font-bold text-gray-600 mb-1">
                Day
              </label>
              <select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border text-xs bg-white"
              >
                {DAYS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-gray-600 mb-1">
                From
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border text-xs"
              />
            </div>
            <div className="flex gap-1.5">
              <div className="flex-1">
                <label className="block text-[11px] font-bold text-gray-600 mb-1">
                  To
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-2 py-2 rounded-xl border text-xs"
                />
              </div>
              <button
                type="submit"
                className="self-end p-2.5 rounded-xl bg-[#310E68] text-white"
                title="Add Day"
              >
                <Plus size={14} />
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {schedules.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between p-3 rounded-xl bg-gray-50 text-xs"
              >
                <span className="font-bold">{DAYS[s.dayOfWeek]}</span>
                <span className="text-gray-600">
                  {s.startTime} – {s.endTime}
                </span>
                <button
                  onClick={() => deleteSchedule(s.id)}
                  className="text-red-600 hover:bg-red-50 p-1 rounded-lg"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs space-y-4">
          <h2 className="text-lg font-extrabold text-[#240702]">
            Date Closures / Exceptions
          </h2>
          <form onSubmit={addException} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={exDate || tomorrow}
                  onChange={(e) => setExDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">
                  Reason
                </label>
                <input
                  type="text"
                  value={exReason}
                  onChange={(e) => setExReason(e.target.value)}
                  placeholder="Holiday / Conference"
                  className="w-full px-3 py-2 rounded-xl border text-xs"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={exUnavailable}
                onChange={(e) => setExUnavailable(e.target.checked)}
              />
              Mark entire day unavailable
            </label>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#240702] text-white text-xs font-bold"
            >
              Save Exception
            </button>
          </form>

          <div className="space-y-2">
            {exceptions.map((ex) => (
              <div
                key={ex.id}
                className="flex items-center justify-between p-3 rounded-xl bg-red-50/60 text-xs"
              >
                <div>
                  <span className="font-bold">{ex.exceptionDate}</span>
                  {ex.reason && (
                    <span className="text-gray-600 ml-2">({ex.reason})</span>
                  )}
                </div>
                <button
                  onClick={() => deleteException(ex.id)}
                  className="text-red-600 p-1 rounded-lg hover:bg-red-100"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
