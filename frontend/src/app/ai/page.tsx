'use client';

import { useState } from 'react';
import { AppShell } from '@/components/shared';
import {
  Bot,
  AlertTriangle,
  Send,
  Sparkles,
  FileText,
  MessageSquare,
} from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

function generateSmartCareReply(query: string): string {
  const q = query.toLowerCase();

  if (
    q.includes('groom') ||
    q.includes('bath') ||
    q.includes('shed') ||
    q.includes('brush')
  ) {
    return (
      '🛁 Grooming Routine Best Practices:\n\n' +
      '• Long-Haired Dogs & Cats: Daily gentle brushing prevents matting and reduces shedding.\n' +
      '• Bath Frequency: Dogs generally need a bath every 4–6 weeks using pet-safe, pH-balanced shampoo.\n' +
      '• Nail & Ear Care: Trim nails every 2–3 weeks and gently dry ears after bathing.'
    );
  }

  if (
    q.includes('toxic') ||
    q.includes('food') ||
    q.includes('chocolate') ||
    q.includes('onion')
  ) {
    return (
      '⚠️ Toxic Household Foods for Pets:\n\n' +
      '• Chocolate & Caffeine: Can cause cardiac distress and seizures.\n' +
      '• Onions, Garlic & Chives: Damage red blood cells.\n' +
      '• Grapes & Raisins: Can cause acute kidney failure.\n' +
      '• Xylitol (artificial sweetener): Causes rapid hypoglycemia.\n\n' +
      'If ingestion occurs, contact an emergency animal clinic immediately.'
    );
  }

  if (
    q.includes('prepare') ||
    q.includes('vet') ||
    q.includes('checkup') ||
    q.includes('carrier')
  ) {
    return (
      '🩺 Preparing Your Pet for a Calm Vet Visit:\n\n' +
      '1. Leave the carrier open with a familiar blanket beforehand for cats.\n' +
      '2. Note recent changes in appetite, water intake, or energy in your booking notes.\n' +
      '3. Bring or review prior visit records inside your PawCare Hub Vet Records tab.'
    );
  }

  return (
    `General Care Guidance for "${query}":\n\n` +
    'Routine pet care relies on balanced nutrition, fresh water, daily enrichment, and regular veterinary checkups. ' +
    'If your pet shows sudden lethargy, repeated vomiting, or refuses food, please book a veterinary checkup or visit an emergency clinic.'
  );
}

function simplifyClinicalNote(text: string): string {
  const replacements: [RegExp, string][] = [
    [/\berythema\b/gi, 'redness/irritation'],
    [/\bpapular lesions\b/gi, 'small skin bumps'],
    [/\bpruritus\b/gi, 'itching'],
    [/\botitis externa\b/gi, 'outer ear inflammation'],
    [/\balopecia\b/gi, 'hair thinning/loss'],
    [/\bbid\b/gi, 'twice daily'],
    [/\btid\b/gi, 'three times daily'],
    [/\bnpo\b/gi, 'nothing by mouth (fasting)'],
    [/\btachycardia\b/gi, 'elevated heart rate'],
    [/\bemesis\b/gi, 'vomiting'],
  ];
  let out = text;
  for (const [pattern, plain] of replacements) {
    out = out.replace(pattern, plain);
  }
  return out;
}

export default function AIPetCareHubPage() {
  const [tab, setTab] = useState<'assistant' | 'simplifier'>('assistant');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm1',
      role: 'assistant',
      content:
        'Hello! I am your offline PawCare AI Assistant 🐾. Ask me about grooming routines, toxic foods, or preparing for a veterinary visit.',
      timestamp: 'Ready',
    },
  ]);
  const [input, setInput] = useState('');
  const [clinicalInput, setClinicalInput] = useState('');
  const [simplified, setSimplified] = useState('');

  const suggestions = [
    'How often should I groom my dog?',
    'What human foods are toxic to pets?',
    'How do I prepare my cat for a vet checkup?',
  ];

  function send(text?: string) {
    const q = (text ?? input).trim();
    if (!q) return;
    const now = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', content: q, timestamp: now },
      {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        content: generateSmartCareReply(q),
        timestamp: now,
      },
    ]);
    setInput('');
  }

  return (
    <AppShell allowedRoles={['owner', 'vet', 'provider']} title="AI PET CARE HUB 🤖">
      <div className="space-y-6">
        {/* Mandatory Safety Disclaimer */}
        <div className="rounded-3xl bg-[#FFBE6B]/30 border border-[#FFA364] p-4 flex items-start gap-3 text-xs text-[#240702]">
          <AlertTriangle size={18} className="text-[#F26419] shrink-0 mt-0.5" />
          <p>
            <strong>AI SAFETY DISCLAIMER:</strong> AI information is for general
            care support only. Official diagnosis, treatment, and prescriptions
            must come from a qualified veterinarian.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setTab('assistant')}
            className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 ${
              tab === 'assistant'
                ? 'bg-[#F26419] text-white'
                : 'bg-white border text-gray-700'
            }`}
          >
            <MessageSquare size={14} /> Pet Care Assistant
          </button>
          <button
            onClick={() => setTab('simplifier')}
            className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 ${
              tab === 'simplifier'
                ? 'bg-[#F26419] text-white'
                : 'bg-white border text-gray-700'
            }`}
          >
            <FileText size={14} /> Vet Note Simplifier
          </button>
        </div>

        {tab === 'assistant' ? (
          <div className="bg-white rounded-3xl border border-gray-100 p-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="text-xs px-3 py-1.5 rounded-full bg-[#E6D7FF]/50 text-[#310E68] font-semibold hover:bg-[#E6D7FF]"
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="space-y-3 max-h-96 overflow-y-auto bg-[#FBFBE8] rounded-2xl p-4">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3.5 rounded-2xl text-xs whitespace-pre-line max-w-[85%] ${
                    m.role === 'user'
                      ? 'ml-auto bg-[#240702] text-white'
                      : 'bg-white border border-gray-100 text-gray-800'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold mb-1 opacity-75">
                    {m.role === 'assistant' ? <Bot size={13} /> : null}
                    <span>{m.role === 'assistant' ? 'PawCare AI' : 'You'}</span>
                    <span className="ml-auto text-[10px]">{m.timestamp}</span>
                  </div>
                  {m.content}
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a pet care question..."
                className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-[#F26419]"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#F26419] text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Send size={14} /> Ask
              </button>
            </form>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-gray-100 p-6 space-y-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Sparkles size={18} className="text-[#F26419]" /> Translate
              Clinical Jargon to Plain English
            </h2>
            <textarea
              rows={4}
              value={clinicalInput}
              onChange={(e) => setClinicalInput(e.target.value)}
              placeholder="Paste veterinary terms e.g. 'Mild otitis externa with erythema and pruritus; apply drops BID.'"
              className="w-full px-4 py-3 rounded-2xl border border-gray-200 text-sm"
            />
            <button
              type="button"
              onClick={() => setSimplified(simplifyClinicalNote(clinicalInput))}
              className="px-5 py-2.5 rounded-xl bg-[#310E68] text-white text-xs font-bold"
            >
              Simplify Clinical Notes
            </button>
            {simplified && (
              <div className="rounded-2xl bg-[#FBFBE8] border border-amber-100 p-4 text-sm text-gray-800">
                <p className="text-xs font-bold uppercase text-[#F26419] mb-1">
                  Plain-English Summary
                </p>
                {simplified}
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
