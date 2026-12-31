import React, { useMemo, useState } from 'react';
import { Check, Plus, Send, ShieldAlert, Trash2, X } from 'lucide-react';
import { ChatMessage, ModerationAction, ModerationRules, PlatformId } from '../types';

interface ModerationViewProps {
  rules: ModerationRules;
  messages: ChatMessage[];
  onUpdateRules: (patch: Partial<ModerationRules>) => void;
  onSimulateMessage: (platform: PlatformId, author: string, text: string) => void;
  onModerateMessage: (id: string, action: ModerationAction) => void;
  onNotify: (msg: string) => void;
}

type FilterMode = 'all' | 'review' | 'blocked';

const PLATFORM_LABEL: Record<PlatformId, string> = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  spotify: 'Spotify',
  kick: 'Kick',
};

const ACTION_LABEL: Record<ModerationAction, { text: string; className: string }> = {
  allowed: { text: 'Allowed', className: 'text-[#86EFAC]' },
  flagged: { text: 'Flagged', className: 'text-[#FCD34D]' },
  hidden: { text: 'Hidden', className: 'text-[#98A2B3]' },
  timed_out: { text: 'Timed Out', className: 'text-[#FCA5A5]' },
  banned: { text: 'Banned', className: 'text-[#EF5350]' },
};

export function ModerationView({
  rules,
  messages,
  onUpdateRules,
  onSimulateMessage,
  onModerateMessage,
  onNotify,
}: ModerationViewProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [newWord, setNewWord] = useState('');
  const [newDomain, setNewDomain] = useState('');
  const [simPlatform, setSimPlatform] = useState<PlatformId>('tiktok');
  const [simAuthor, setSimAuthor] = useState('test_viewer');
  const [simText, setSimText] = useState('');

  const filteredMessages = useMemo(() => {
    if (filter === 'review') {
      return messages.filter((m) => m.action === 'flagged');
    }
    if (filter === 'blocked') {
      return messages.filter((m) => m.action === 'hidden' || m.action === 'timed_out' || m.action === 'banned');
    }
    return messages;
  }, [messages, filter]);

  const counts = useMemo(() => {
    return {
      total: messages.length,
      flagged: messages.filter((m) => m.action === 'flagged').length,
      blocked: messages.filter((m) => m.action === 'hidden' || m.action === 'timed_out' || m.action === 'banned').length,
    };
  }, [messages]);

  const handleAddWord = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newWord.trim().toLowerCase();
    if (!clean || rules.blockedWords.includes(clean)) return;
    onUpdateRules({ blockedWords: [...rules.blockedWords, clean] });
    setNewWord('');
    onNotify(`Added "${clean}" to blocked phrases.`);
  };

  const handleAddDomain = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newDomain.trim().toLowerCase().replace(/^https?:\/\//, '');
    if (!clean || rules.allowedDomains.includes(clean)) return;
    onUpdateRules({ allowedDomains: [...rules.allowedDomains, clean] });
    setNewDomain('');
    onNotify(`Whitelisted domain "${clean}".`);
  };

  const handleSendTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simText.trim()) return;
    onSimulateMessage(simPlatform, simAuthor.trim() || 'guest', simText.trim());
    setSimText('');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#232934] pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[#98A2B3]">
            <span>{counts.total} messages scanned</span>
            <span aria-hidden="true">·</span>
            <span className={counts.flagged > 0 ? 'text-[#FCD34D]' : ''}>
              {counts.flagged} awaiting review
            </span>
            <span aria-hidden="true">·</span>
            <span>{counts.blocked} blocked</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F1F4F8]">
            Automated Moderation
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            onUpdateRules({ shieldMode: !rules.shieldMode });
            onNotify(!rules.shieldMode ? 'Shield Mode enabled — new chat held.' : 'Shield Mode disabled.');
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md border whitespace-nowrap shrink-0 transition-colors ${
            rules.shieldMode
              ? 'bg-[#E53935] border-[#E53935] text-white'
              : 'bg-[#171B22] border-[#2C3442] text-[#F1F4F8] hover:bg-[#232934]'
          }`}
        >
          <ShieldAlert className="h-4 w-4" />
          {rules.shieldMode ? 'Shield Mode Active' : 'Enable Shield Mode'}
        </button>
      </div>

      {/* Main 2-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Unified Cross-Platform Chat & Live Rule Tester */}
        <section className="lg:col-span-7 space-y-4">
          {/* Interactive Message Simulator */}
          <form
            onSubmit={handleSendTest}
            className="rounded-lg border border-[#232934] bg-[#111419] p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F1F4F8]">Test Automated Rules Live</h2>
              <span className="text-xs text-[#98A2B3]">
                Runs active filters instantly
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                value={simPlatform}
                onChange={(e) => setSimPlatform(e.target.value as PlatformId)}
                aria-label="Platform"
                className="sm:col-span-3 rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-2 text-xs text-[#F1F4F8]"
              >
                <option value="youtube">YouTube</option>
                <option value="tiktok">TikTok</option>
                <option value="spotify">Spotify</option>
                <option value="kick">Kick</option>
              </select>
              <input
                type="text"
                value={simAuthor}
                onChange={(e) => setSimAuthor(e.target.value)}
                placeholder="Username"
                className="sm:col-span-3 rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-2 text-xs text-[#F1F4F8]"
              />
              <input
                type="text"
                value={simText}
                onChange={(e) => setSimText(e.target.value)}
                placeholder="Try a normal message, spam link, or ALL CAPS..."
                className="sm:col-span-4 rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-2 text-xs text-[#F1F4F8]"
              />
              <button
                type="submit"
                className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-md bg-[#F1F4F8] px-3 py-2 text-xs font-semibold text-[#0B0D10] hover:bg-white whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </div>
          </form>

          {/* Filter Bar */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1 p-1 rounded-md bg-[#111419] border border-[#232934]">
              {(
                [
                  { id: 'all', label: `All (${counts.total})` },
                  { id: 'review', label: `Needs Review (${counts.flagged})` },
                  { id: 'blocked', label: `Blocked (${counts.blocked})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                    filter === tab.id
                      ? 'bg-[#232934] text-[#F1F4F8]'
                      : 'text-[#98A2B3] hover:text-[#F1F4F8]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Chat Feed Table */}
          <div className="rounded-lg border border-[#232934] bg-[#111419] divide-y divide-[#232934]">
            {filteredMessages.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#98A2B3]">
                No messages match this filter.
              </div>
            ) : (
              filteredMessages.map((msg) => {
                const statusMeta = ACTION_LABEL[msg.action];
                return (
                  <div key={msg.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-[#F1F4F8]">{msg.author}</span>
                        <span aria-hidden="true" className="text-[#475467]">·</span>
                        <span className="text-[#98A2B3]">{PLATFORM_LABEL[msg.platform]}</span>
                        <span aria-hidden="true" className="text-[#475467]">·</span>
                        <span className="font-mono tabular-nums text-[#667085]">{msg.timestamp}</span>
                        <span aria-hidden="true" className="text-[#475467]">·</span>
                        <span className={`font-medium ${statusMeta.className}`}>
                          {statusMeta.text}
                        </span>
                      </div>
                      <p className="text-sm text-[#E4E7EC] break-words">{msg.text}</p>
                      {msg.reason && (
                        <p className="text-xs text-[#98A2B3]">Rule trigger: {msg.reason}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {msg.action !== 'allowed' && (
                        <button
                          type="button"
                          onClick={() => onModerateMessage(msg.id, 'allowed')}
                          title="Approve message"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded border border-[#2C3442] bg-[#171B22] text-[#86EFAC] hover:bg-[#232934]"
                        >
                          <Check className="h-3 w-3" />
                          Allow
                        </button>
                      )}
                      {msg.action !== 'timed_out' && (
                        <button
                          type="button"
                          onClick={() => onModerateMessage(msg.id, 'timed_out')}
                          className="px-2.5 py-1.5 text-[11px] font-medium rounded border border-[#2C3442] bg-[#171B22] text-[#FCD34D] hover:bg-[#232934]"
                        >
                          Timeout
                        </button>
                      )}
                      {msg.action !== 'banned' && (
                        <button
                          type="button"
                          onClick={() => onModerateMessage(msg.id, 'banned')}
                          aria-label="Ban user"
                          className="p-1.5 rounded border border-[#2C3442] bg-[#171B22] text-[#FCA5A5] hover:bg-[#232934]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Automated Rules Engine */}
        <aside className="lg:col-span-5 rounded-lg border border-[#232934] bg-[#111419] p-5 space-y-5">
          <div className="border-b border-[#232934] pb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F1F4F8]">Automated Rule Engine</h2>
            <select
              aria-label="Default action"
              value={rules.autoAction}
              onChange={(e) =>
                onUpdateRules({
                  autoAction: e.target.value as ModerationRules['autoAction'],
                })
              }
              className="rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-1 text-xs text-[#F1F4F8]"
            >
              <option value="flag">Default: Flag for review</option>
              <option value="hide">Default: Auto-hide</option>
              <option value="timeout">Default: Auto-timeout</option>
            </select>
          </div>

          <div className="divide-y divide-[#232934]">
            {(
              [
                {
                  key: 'scamFilter',
                  title: 'Scam & Phishing Filter',
                  desc: 'Blocks fake crypto, airdrop, and follower offers.',
                },
                {
                  key: 'spamProtection',
                  title: 'Repeat & Flood Protection',
                  desc: 'Catches duplicate messages and repeated characters.',
                },
                {
                  key: 'blockLinks',
                  title: 'External Link Filter',
                  desc: 'Holds unapproved URLs outside your allowlist.',
                },
                {
                  key: 'blockCaps',
                  title: 'Excessive Caps Filter',
                  desc: `Flags messages above ${rules.capsThresholdPercent}% uppercase.`,
                },
              ] as const
            ).map((item) => (
              <div key={item.key} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-[#F1F4F8]">{item.title}</div>
                  <div className="text-xs text-[#98A2B3]">{item.desc}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateRules({ [item.key]: !rules[item.key] })}
                  className={`px-3 py-1 text-xs font-medium rounded border whitespace-nowrap shrink-0 ${
                    rules[item.key]
                      ? 'border-[#16A34A]/50 bg-[#16A34A]/15 text-[#86EFAC]'
                      : 'border-[#2C3442] bg-[#171B22] text-[#98A2B3]'
                  }`}
                >
                  {rules[item.key] ? 'On' : 'Off'}
                </button>
              </div>
            ))}
          </div>

          {/* Sliders */}
          <div className="space-y-3 pt-2 border-t border-[#232934]">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[#98A2B3]">Spam Sensitivity</span>
                <span className="font-mono tabular-nums text-[#F1F4F8]">{rules.spamSensitivity}%</span>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                value={rules.spamSensitivity}
                onChange={(e) => onUpdateRules({ spamSensitivity: Number(e.target.value) })}
                className="studio-slider w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[#98A2B3]">Slow Mode Interval</span>
                <span className="font-mono tabular-nums text-[#F1F4F8]">{rules.slowModeSec}s</span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={5}
                value={rules.slowModeSec}
                onChange={(e) => onUpdateRules({ slowModeSec: Number(e.target.value) })}
                className="studio-slider w-full"
              />
            </div>
          </div>

          {/* Blocked Words List */}
          <div className="space-y-2.5 pt-3 border-t border-[#232934]">
            <div className="text-xs font-semibold text-[#F1F4F8]">Blocked Words &amp; Phrases</div>
            <form onSubmit={handleAddWord} className="flex gap-2">
              <input
                type="text"
                value={newWord}
                onChange={(e) => setNewWord(e.target.value)}
                placeholder="Add phrase to block..."
                className="flex-1 rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-1.5 text-xs text-[#F1F4F8]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-md border border-[#2C3442] bg-[#171B22] px-2.5 py-1.5 text-xs font-medium text-[#F1F4F8] hover:bg-[#232934]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>
            <div className="flex flex-wrap gap-2">
              {rules.blockedWords.map((word) => (
                <button
                  key={word}
                  type="button"
                  onClick={() =>
                    onUpdateRules({
                      blockedWords: rules.blockedWords.filter((w) => w !== word),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded border border-[#2C3442] bg-[#171B22] px-2.5 py-1 text-xs text-[#E4E7EC] hover:border-[#EF5350]"
                >
                  <span>{word}</span>
                  <Trash2 className="h-3 w-3 text-[#98A2B3]" />
                </button>
              ))}
            </div>
          </div>

          {/* Allowed Domains */}
          <div className="space-y-2.5 pt-3 border-t border-[#232934]">
            <div className="text-xs font-semibold text-[#F1F4F8]">Allowed Link Domains</div>
            <form onSubmit={handleAddDomain} className="flex gap-2">
              <input
                type="text"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="e.g. soundcloud.com"
                className="flex-1 rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-1.5 text-xs text-[#F1F4F8]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-md border border-[#2C3442] bg-[#171B22] px-2.5 py-1.5 text-xs font-medium text-[#F1F4F8] hover:bg-[#232934]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>
            <p className="text-xs text-[#98A2B3] font-mono">
              {rules.allowedDomains.join(' · ')}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
