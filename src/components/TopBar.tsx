import { ViewId } from '../types';

interface TopBarProps {
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
  isLive: boolean;
  onToggleLive: () => void;
  accountLabel?: string;
}

const NAV_ITEMS: { id: ViewId; label: string }[] = [
  { id: 'studio', label: 'Studio' },
  { id: 'editor', label: 'Editor' },
  { id: 'streams', label: 'Streams' },
  { id: 'moderation', label: 'Moderation' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'account', label: 'Account' },
  { id: 'wiki', label: 'Wiki' },
];

export function TopBar({
  activeView,
  onSelectView,
  isLive,
  onToggleLive,
  accountLabel,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 h-16 w-full border-b border-[#232934] bg-[#0B0D10]/95 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectView('studio')}
          className="font-display text-lg font-bold tracking-tight text-[#F1F4F8] whitespace-nowrap shrink-0 transition-opacity hover:opacity-85"
        >
          Jamiestra
        </button>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            const label = item.id === 'account' && accountLabel ? accountLabel : item.label;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'text-[#F1F4F8]' : 'text-[#98A2B3] hover:text-[#F1F4F8]'
                }`}
              >
                {label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#E53935]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onToggleLive}
          className={`px-4 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
            isLive
              ? 'bg-[#232934] text-[#F1F4F8] border border-[#3A4354] hover:bg-[#2C3442]'
              : 'bg-[#E53935] text-white hover:bg-[#C62828]'
          }`}
        >
          {isLive ? 'End Stream' : 'Go Live'}
        </button>
      </div>

      {/* Compact horizontal mobile view switch */}
      <nav
        aria-label="Mobile sections"
        className="flex md:hidden items-center gap-5 overflow-x-auto border-t border-[#232934] bg-[#0B0D10] px-4 py-2"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          const label = item.id === 'account' && accountLabel ? accountLabel : item.label;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                active ? 'text-[#E53935]' : 'text-[#98A2B3]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
