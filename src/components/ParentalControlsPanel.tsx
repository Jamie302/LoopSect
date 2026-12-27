import React, { useState } from 'react';
import { Lock, ShieldCheck, Unlock } from 'lucide-react';
import { ParentalControls } from '../types';

export async function hashPin(pin: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(`loopcast_pin_v1:${pin}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Minimal deterministic fallback if Web Crypto subtle is unavailable
  let acc = 0;
  const s = `loopcast_pin_v1:${pin}`;
  for (let i = 0; i < s.length; i++) {
    acc = (acc * 31 + s.charCodeAt(i)) >>> 0;
  }
  return acc.toString(16).padStart(8, '0');
}

interface ParentalControlsPanelProps {
  controls: ParentalControls;
  liveElapsedSec: number;
  onUpdateControls: (patch: Partial<ParentalControls>) => void;
  onNotify: (msg: string) => void;
}

const DAILY_LIMIT_OPTIONS = [
  { minutes: 0, label: 'No limit' },
  { minutes: 30, label: '30 min' },
  { minutes: 60, label: '1 hour' },
  { minutes: 120, label: '2 hours' },
  { minutes: 240, label: '4 hours' },
  { minutes: 480, label: '8 hours' },
];

export function ParentalControlsPanel({
  controls,
  liveElapsedSec,
  onUpdateControls,
  onNotify,
}: ParentalControlsPanelProps) {
  const [unlocked, setUnlocked] = useState(!controls.pinHash);
  const [pinEntry, setPinEntry] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const isLocked = Boolean(controls.pinHash) && !unlocked;
  const usedMinutes = Math.floor(liveElapsedSec / 60);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    if (!/^\d{4}$/.test(pinEntry)) {
      setPinError('Enter your 4-digit PIN.');
      return;
    }
    const candidate = await hashPin(pinEntry);
    if (candidate === controls.pinHash) {
      setUnlocked(true);
      setPinEntry('');
      onNotify('Parental controls unlocked.');
    } else {
      setPinError('Incorrect PIN. Try again.');
    }
  };

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    if (!/^\d{4}$/.test(newPin)) {
      setPinError('PIN must be exactly 4 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('PIN entries do not match.');
      return;
    }
    const pinHash = await hashPin(newPin);
    onUpdateControls({ pinHash, enabled: true });
    setNewPin('');
    setConfirmPin('');
    setUnlocked(true);
    onNotify('4-digit parental control PIN saved.');
  };

  const handleRemovePin = () => {
    onUpdateControls({
      pinHash: null,
      requirePinToBroadcast: false,
      requirePinForStreamKeys: false,
    });
    setUnlocked(true);
    onNotify('Parental control PIN removed.');
  };

  return (
    <div className="space-y-6">
      {/* Master Status Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#232934] pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#98A2B3]">
            <ShieldCheck className="h-4 w-4 text-[#86EFAC]" />
            <span>{controls.enabled ? 'Protection active' : 'Protection off'}</span>
            <span aria-hidden="true">·</span>
            <span>Rating: {controls.contentRating}</span>
            {controls.pinHash && (
              <>
                <span aria-hidden="true">·</span>
                <span>{isLocked ? 'PIN locked' : 'Unlocked'}</span>
              </>
            )}
          </div>
          <h2 className="text-xl font-semibold text-[#F1F4F8]">Parental Controls</h2>
          <p className="text-xs text-[#98A2B3]">
            Protect broadcast actions, stream keys, chat language, ads, and daily session limits.
          </p>
        </div>

        <button
          type="button"
          disabled={isLocked}
          onClick={() => {
            onUpdateControls({ enabled: !controls.enabled });
            onNotify(!controls.enabled ? 'Parental controls enabled.' : 'Parental controls turned off.');
          }}
          className={`px-4 py-2 text-xs font-semibold rounded-md border whitespace-nowrap shrink-0 disabled:opacity-50 ${
            controls.enabled
              ? 'border-[#16A34A]/50 bg-[#16A34A]/15 text-[#86EFAC]'
              : 'border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934]'
          }`}
        >
          {controls.enabled ? 'Enabled' : 'Enable Protection'}
        </button>
      </div>

      {/* Unlock Gate when PIN is set and locked */}
      {isLocked ? (
        <form
          onSubmit={handleUnlock}
          className="rounded-lg border border-[#232934] bg-[#0E1116] p-5 max-w-md space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F1F4F8]">
            <Lock className="h-4 w-4 text-[#FCD34D]" />
            Enter PIN to edit parental controls
          </div>
          <div className="flex gap-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinEntry}
              onChange={(e) => setPinEntry(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="4-digit PIN"
              className="flex-1 rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-sm font-mono tracking-widest text-[#F1F4F8]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#F1F4F8] px-4 py-2 text-xs font-semibold text-[#0B0D10] hover:bg-white"
            >
              <Unlock className="h-3.5 w-3.5" />
              Unlock
            </button>
          </div>
          {pinError && <p className="text-xs text-[#FCA5A5]">{pinError}</p>}
        </form>
      ) : (
        <div className="space-y-6">
          {/* Content Rating */}
          <div className="space-y-2">
            <div className="text-sm font-semibold text-[#F1F4F8]">Broadcast Content Rating</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'G', title: 'All Ages (G)', desc: 'Family-safe chat & strict moderation' },
                  { id: 'PG-13', title: 'Teen (PG-13)', desc: 'Blocks mature words & unapproved links' },
                  { id: '18+', title: 'Unrestricted (18+)', desc: 'Standard creator moderation only' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    onUpdateControls({
                      contentRating: r.id,
                      blockMatureChat: r.id !== '18+',
                      blockExternalLinks: r.id !== '18+',
                    });
                    onNotify(`Content rating set to ${r.title}.`);
                  }}
                  className={`rounded-md border p-3 text-left transition-colors ${
                    controls.contentRating === r.id
                      ? 'border-[#E53935] bg-[#E53935]/10'
                      : 'border-[#232934] bg-[#0E1116] hover:border-[#323A48]'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#F1F4F8]">{r.title}</div>
                  <div className="text-[11px] text-[#98A2B3] mt-0.5">{r.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Safety Restrictions */}
          <div className="divide-y divide-[#232934] rounded-lg border border-[#232934] bg-[#0E1116] px-4">
            {(
              [
                {
                  key: 'blockMatureChat',
                  title: 'Block Mature Language in Chat',
                  desc: 'Automatically adds family-safe phrases to the moderation blocklist.',
                },
                {
                  key: 'blockExternalLinks',
                  title: 'Block External Links in Chat',
                  desc: 'Prevents viewers from posting unapproved websites during broadcasts.',
                },
                {
                  key: 'disableDonationsAndAds',
                  title: 'Disable Ads, Super Chats & Gifts',
                  desc: 'Hides ad break triggers and pauses monetization prompts in the studio.',
                },
                {
                  key: 'requirePinToBroadcast',
                  title: 'Require PIN to Go Live / End Stream',
                  desc: 'Prompts for your 4-digit PIN before starting or stopping a broadcast.',
                },
                {
                  key: 'requirePinForStreamKeys',
                  title: 'Require PIN to View or Edit Stream Keys',
                  desc: 'Locks RTMP stream keys and platform connections in the Streams tab.',
                },
              ] as const
            ).map((item) => (
              <div key={item.key} className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-[#F1F4F8]">{item.title}</div>
                  <div className="text-[11px] text-[#98A2B3]">{item.desc}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateControls({ [item.key]: !controls[item.key] })}
                  className={`px-3 py-1 text-xs font-medium rounded border whitespace-nowrap shrink-0 ${
                    controls[item.key]
                      ? 'border-[#16A34A]/50 bg-[#16A34A]/15 text-[#86EFAC]'
                      : 'border-[#2C3442] bg-[#171B22] text-[#98A2B3]'
                  }`}
                >
                  {controls[item.key] ? 'On' : 'Off'}
                </button>
              </div>
            ))}
          </div>

          {/* Daily Time Limit */}
          <div className="rounded-lg border border-[#232934] bg-[#0E1116] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-[#F1F4F8]">Daily Stream Time Limit</div>
                <div className="text-[11px] text-[#98A2B3] font-mono tabular-nums">
                  Current session: {Math.floor(usedMinutes / 60)}h {usedMinutes % 60}m
                  {controls.dailyLimitMinutes > 0
                    ? ` / ${Math.floor(controls.dailyLimitMinutes / 60)}h ${controls.dailyLimitMinutes % 60}m limit`
                    : ' (no cap set)'}
                </div>
              </div>
              <select
                aria-label="Daily stream time limit"
                value={controls.dailyLimitMinutes}
                onChange={(e) =>
                  onUpdateControls({ dailyLimitMinutes: Number(e.target.value) })
                }
                className="rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-1.5 text-xs text-[#F1F4F8]"
              >
                {DAILY_LIMIT_OPTIONS.map((opt) => (
                  <option key={opt.minutes} value={opt.minutes}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 4-Digit PIN Setup */}
          <div className="rounded-lg border border-[#232934] bg-[#0E1116] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-[#F1F4F8]">
                {controls.pinHash ? 'Change Parental PIN' : 'Set 4-Digit Parental PIN'}
              </div>
              {controls.pinHash && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setUnlocked(false)}
                    className="text-xs text-[#98A2B3] hover:text-[#F1F4F8]"
                  >
                    Lock Now
                  </button>
                  <button
                    type="button"
                    onClick={handleRemovePin}
                    className="text-xs text-[#FCA5A5] hover:underline"
                  >
                    Remove PIN
                  </button>
                </div>
              )}
            </div>

            <form onSubmit={handleSetPin} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="New 4-digit PIN"
                className="rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-xs font-mono tracking-widest text-[#F1F4F8]"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Confirm PIN"
                className="rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-xs font-mono tracking-widest text-[#F1F4F8]"
              />
              <button
                type="submit"
                className="rounded-md bg-[#F1F4F8] px-3 py-2 text-xs font-semibold text-[#0B0D10] hover:bg-white"
              >
                {controls.pinHash ? 'Update PIN' : 'Save PIN'}
              </button>
            </form>
            {pinError && <p className="text-xs text-[#FCA5A5]">{pinError}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
