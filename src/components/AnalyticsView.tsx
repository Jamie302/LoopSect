import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Megaphone } from 'lucide-react';
import {
  LedgerTransaction,
  MonetizationConfig,
  SponsorOverlay,
  StreamDestination,
  StudioScene,
  PlatformId,
} from '../types';
import { ANALYTICS_SERIES, PEAK_HOURS_DATA, REVENUE_BREAKDOWN } from '../data/seedData';
import { LiveViewersApiPanel, ViewersApiSnapshot } from './LiveViewersApiPanel';

interface AnalyticsViewProps {
  isLive: boolean;
  destinations: StreamDestination[];
  scenes: StudioScene[];
  monetization: MonetizationConfig;
  sponsor: SponsorOverlay;
  transactions: LedgerTransaction[];
  adBreakActiveSec: number;
  adsDisabled?: boolean;
  viewersSnapshot: ViewersApiSnapshot | null;
  onRefreshViewers: () => Promise<void>;
  onPushViewerUpdate: (platform: PlatformId, viewers: number) => Promise<void>;
  onUpdateMonetization: (patch: Partial<MonetizationConfig>) => void;
  onUpdateSponsor: (patch: Partial<SponsorOverlay>) => void;
  onTriggerAdBreak: () => void;
  onNotify: (msg: string) => void;
}

type RangeKey = '24H' | '7D' | '30D';
type SubTab = 'analytics' | 'monetization';

export function AnalyticsView({
  isLive,
  destinations,
  scenes,
  monetization,
  sponsor,
  transactions,
  adBreakActiveSec,
  adsDisabled = false,
  viewersSnapshot,
  onRefreshViewers,
  onPushViewerUpdate,
  onUpdateMonetization,
  onUpdateSponsor,
  onTriggerAdBreak,
  onNotify,
}: AnalyticsViewProps) {
  const [subTab, setSubTab] = useState<SubTab>('analytics');
  const [range, setRange] = useState<RangeKey>('7D');
  const [sceneSort, setSceneSort] = useState<'views' | 'retention'>('views');

  const chartSeries = ANALYTICS_SERIES[range];

  const totalLiveViewers = useMemo(
    () => destinations.reduce((s, d) => s + (isLive && d.enabled ? d.viewers : 0), 0),
    [destinations, isLive]
  );

  const totalFollowers = useMemo(
    () => destinations.reduce((s, d) => s + d.followers, 0),
    [destinations]
  );

  const totalRevenue30d = useMemo(
    () => destinations.reduce((s, d) => s + d.revenue30d, 0),
    [destinations]
  );

  const avgUptime = useMemo(
    () =>
      (
        destinations.reduce((s, d) => s + d.uptimePercent, 0) / Math.max(1, destinations.length)
      ).toFixed(2),
    [destinations]
  );

  const sortedScenes = useMemo(() => {
    return [...scenes].sort((a, b) =>
      sceneSort === 'views' ? b.views24h - a.views24h : b.avgRetentionSec - a.avgRetentionSec
    );
  }, [scenes, sceneSort]);

  const handleExportCsv = () => {
    const header = 'ID,Date,Source,Platform,Description,GrossUSD,FeeUSD,NetUSD,Status';
    const rows = transactions.map(
      (t) =>
        `${t.id},${t.date},"${t.source}",${t.platform},"${t.description}",${t.grossUsd.toFixed(2)},${t.feeUsd.toFixed(2)},${t.netUsd.toFixed(2)},${t.status}`
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jamiestra-revenue-ledger-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Downloaded revenue ledger CSV.');
  };

  const tooltipStyle = {
    backgroundColor: '#111419',
    borderColor: '#2C3442',
    borderRadius: 6,
    fontSize: 12,
    color: '#F1F4F8',
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-6">
      {/* Header + Segmented View Switch */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#232934] pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[#F1F4F8]">
            Analytics &amp; Monetization
          </h1>
          <p className="text-xs text-[#98A2B3]">
            Cross-platform audience trends, retention, revenue streams, and sponsor tools (sample studio data).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center p-1 rounded-md bg-[#111419] border border-[#232934]">
            <button
              type="button"
              onClick={() => setSubTab('analytics')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                subTab === 'analytics'
                  ? 'bg-[#232934] text-[#F1F4F8]'
                  : 'text-[#98A2B3] hover:text-[#F1F4F8]'
              }`}
            >
              Audience Analytics
            </button>
            <button
              type="button"
              onClick={() => setSubTab('monetization')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                subTab === 'monetization'
                  ? 'bg-[#232934] text-[#F1F4F8]'
                  : 'text-[#98A2B3] hover:text-[#F1F4F8]'
              }`}
            >
              Monetization Options
            </button>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-[#232934] bg-[#111419] p-4 space-y-1">
          <div className="text-xs text-[#98A2B3]">Concurrent Viewers</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#F1F4F8]">
            {totalLiveViewers.toLocaleString()}
          </div>
          <div className="text-xs text-[#98A2B3]">Across 3 linked feeds</div>
        </div>
        <div className="rounded-lg border border-[#232934] bg-[#111419] p-4 space-y-1">
          <div className="text-xs text-[#98A2B3]">Total Audience Reach</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#F1F4F8]">
            {totalFollowers.toLocaleString()}
          </div>
          <div className="text-xs text-[#86EFAC]">+6.4% past 30 days</div>
        </div>
        <div className="rounded-lg border border-[#232934] bg-[#111419] p-4 space-y-1">
          <div className="text-xs text-[#98A2B3]">24/7 Loop Uptime</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#F1F4F8]">
            {avgUptime}%
          </div>
          <div className="text-xs text-[#98A2B3]">Auto-reconnect enabled</div>
        </div>
        <div className="rounded-lg border border-[#232934] bg-[#111419] p-4 space-y-1">
          <div className="text-xs text-[#98A2B3]">30-Day Gross Revenue</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#F1F4F8]">
            ${totalRevenue30d.toLocaleString()}
          </div>
          <div className="text-xs text-[#86EFAC]">+14.2% vs prior period</div>
        </div>
      </section>

      {subTab === 'analytics' && (
        <div className="space-y-6">
          {/* Viewer Trend Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-8 rounded-lg border border-[#232934] bg-[#111419] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#F1F4F8]">
                    Viewers by Platform
                  </h2>
                  <p className="text-xs text-[#98A2B3]">
                    YouTube Live · TikTok Live · Spotify Audio
                  </p>
                </div>
                <div className="flex items-center p-1 rounded-md bg-[#0E1116] border border-[#232934]">
                  {(['24H', '7D', '30D'] as RangeKey[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setRange(k)}
                      className={`px-2.5 py-1 text-xs font-mono rounded ${
                        range === k ? 'bg-[#232934] text-[#F1F4F8]' : 'text-[#98A2B3]'
                      }`}
                    >
                      {k}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="#232934" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" stroke="#667085" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#667085" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Area type="monotone" dataKey="youtube" name="YouTube" stroke="#E53935" fill="#E53935" fillOpacity={0.14} strokeWidth={2} />
                    <Area type="monotone" dataKey="tiktok" name="TikTok" stroke="#38BDF8" fill="#38BDF8" fillOpacity={0.1} strokeWidth={2} />
                    <Area type="monotone" dataKey="spotify" name="Spotify" stroke="#22C55E" fill="#22C55E" fillOpacity={0.1} strokeWidth={2} />
                    <Area type="monotone" dataKey="kick" name="Kick" stroke="#53FC18" fill="#53FC18" fillOpacity={0.08} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="lg:col-span-4 rounded-lg border border-[#232934] bg-[#111419] p-5 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#F1F4F8]">Peak Listening Hours</h2>
                <p className="text-xs text-[#98A2B3]">Average combined audience by UTC block</p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={PEAK_HOURS_DATA} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke="#232934" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="hour" stroke="#667085" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#667085" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="viewers" name="Viewers" fill="#F1F4F8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Top Performing Scenes Table */}
          <section className="rounded-lg border border-[#232934] bg-[#111419] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-[#232934]">
              <h2 className="text-base font-semibold text-[#F1F4F8]">Top Performing Loop Scenes</h2>
              <div className="flex items-center gap-1 p-1 rounded bg-[#0E1116] border border-[#232934]">
                <button
                  type="button"
                  onClick={() => setSceneSort('views')}
                  className={`px-2.5 py-1 text-xs rounded ${
                    sceneSort === 'views' ? 'bg-[#232934] text-[#F1F4F8]' : 'text-[#98A2B3]'
                  }`}
                >
                  By Views
                </button>
                <button
                  type="button"
                  onClick={() => setSceneSort('retention')}
                  className={`px-2.5 py-1 text-xs rounded ${
                    sceneSort === 'retention' ? 'bg-[#232934] text-[#F1F4F8]' : 'text-[#98A2B3]'
                  }`}
                >
                  By Retention
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#232934] bg-[#0E1116] text-[#98A2B3]">
                  <tr>
                    <th className="py-3 px-5 font-medium">Scene</th>
                    <th className="py-3 px-5 font-medium">Category</th>
                    <th className="py-3 px-5 font-medium text-right">24h Views</th>
                    <th className="py-3 px-5 font-medium text-right">Avg Watch</th>
                    <th className="py-3 px-5 font-medium text-right">Loop Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#232934]">
                  {sortedScenes.map((s) => (
                    <tr key={s.id} className="hover:bg-[#161A22]">
                      <td className="py-3 px-5 font-medium text-[#F1F4F8]">{s.title}</td>
                      <td className="py-3 px-5 text-[#98A2B3]">{s.category}</td>
                      <td className="py-3 px-5 font-mono tabular-nums text-right text-[#F1F4F8]">
                        {s.views24h.toLocaleString()}
                      </td>
                      <td className="py-3 px-5 font-mono tabular-nums text-right text-[#F1F4F8]">
                        {Math.floor(s.avgRetentionSec / 60)}m {s.avgRetentionSec % 60}s
                      </td>
                      <td className="py-3 px-5 text-right text-[#98A2B3]">
                        {s.enabledInLoop ? 'In rotation' : 'Paused'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <LiveViewersApiPanel
            snapshot={viewersSnapshot}
            onRefresh={onRefreshViewers}
            onPushUpdate={onPushViewerUpdate}
            onNotify={onNotify}
          />
        </div>
      )}

      {subTab === 'monetization' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Revenue Source Breakdown Chart */}
            <section className="lg:col-span-7 rounded-lg border border-[#232934] bg-[#111419] p-5 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#F1F4F8]">Revenue Mix by Platform</h2>
                <p className="text-xs text-[#98A2B3]">Past 30 days gross earnings (USD)</p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={REVENUE_BREAKDOWN} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="#232934" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="category" stroke="#667085" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#667085" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="youtube" name="YouTube" stackId="rev" fill="#E53935" />
                    <Bar dataKey="tiktok" name="TikTok" stackId="rev" fill="#38BDF8" />
                    <Bar dataKey="spotify" name="Spotify" stackId="rev" fill="#22C55E" />
                    <Bar dataKey="kick" name="Kick" stackId="rev" fill="#53FC18" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Ad Break Scheduler */}
              <div className="pt-4 border-t border-[#232934] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 flex-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[#F1F4F8]">Auto Ad Break Cadence</span>
                    <span className="font-mono tabular-nums text-[#98A2B3]">
                      Every {monetization.adBreakIntervalMin} min
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={90}
                    step={5}
                    value={monetization.adBreakIntervalMin}
                    onChange={(e) =>
                      onUpdateMonetization({ adBreakIntervalMin: Number(e.target.value) })
                    }
                    className="studio-slider w-full"
                  />
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={onTriggerAdBreak}
                    disabled={adBreakActiveSec > 0 || adsDisabled}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#E53935] text-white hover:bg-[#C62828] disabled:opacity-50 whitespace-nowrap"
                  >
                    <Megaphone className="h-3.5 w-3.5" />
                    {adsDisabled
                      ? 'Ads Disabled'
                      : adBreakActiveSec > 0
                        ? `Ad Running (${adBreakActiveSec}s)`
                        : 'Trigger Ad Break'}
                  </button>
                  {adsDisabled && (
                    <span className="text-[11px] text-[#98A2B3]">
                      Disabled by parental controls
                    </span>
                  )}
                </div>
              </div>
            </section>

            {/* Monetization Feature Toggles & Live Sponsor Overlay */}
            <aside className="lg:col-span-5 rounded-lg border border-[#232934] bg-[#111419] p-5 space-y-5">
              <h2 className="text-base font-semibold text-[#F1F4F8]">Revenue Channels</h2>
              <div className="divide-y divide-[#232934]">
                {(
                  [
                    { key: 'youtubeSuperChat', label: 'YouTube Super Chat & Stickers' },
                    { key: 'youtubeMemberships', label: `YouTube Memberships ($${monetization.youtubeMemberPrice}/mo)` },
                    { key: 'tiktokGifts', label: 'TikTok Live Gifts' },
                    { key: 'tiktokSubs', label: 'TikTok Subscriptions' },
                    { key: 'spotifySupport', label: 'Spotify Listener Support' },
                    { key: 'spotifySponsorReads', label: 'Automated Sponsor Reads' },
                  ] as const
                ).map((item) => (
                  <div key={item.key} className="py-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#F1F4F8]">{item.label}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateMonetization({ [item.key]: !monetization[item.key] })
                      }
                      className={`px-2.5 py-1 text-xs font-medium rounded border whitespace-nowrap ${
                        monetization[item.key]
                          ? 'border-[#16A34A]/50 bg-[#16A34A]/15 text-[#86EFAC]'
                          : 'border-[#2C3442] bg-[#171B22] text-[#98A2B3]'
                      }`}
                    >
                      {monetization[item.key] ? 'Enabled' : 'Off'}
                    </button>
                  </div>
                ))}
              </div>

              {/* Sponsor Banner Control */}
              <div className="pt-4 border-t border-[#232934] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F1F4F8]">Live Sponsor Banner</span>
                  <button
                    type="button"
                    disabled={adsDisabled}
                    onClick={() => {
                      onUpdateSponsor({ enabled: !sponsor.enabled });
                      onNotify(!sponsor.enabled ? 'Sponsor banner pushed live to Studio monitor.' : 'Sponsor banner removed.');
                    }}
                    className={`px-2.5 py-1 text-xs font-medium rounded border whitespace-nowrap disabled:opacity-50 ${
                      sponsor.enabled && !adsDisabled
                        ? 'border-[#F59E0B]/60 bg-[#F59E0B]/15 text-[#FCD34D]'
                        : 'border-[#2C3442] bg-[#171B22] text-[#98A2B3]'
                    }`}
                  >
                    {adsDisabled ? 'Blocked' : sponsor.enabled ? 'Live on Air' : 'Show on Air'}
                  </button>
                </div>
                <input
                  type="text"
                  value={sponsor.headline}
                  onChange={(e) => onUpdateSponsor({ headline: e.target.value })}
                  placeholder="Sponsor headline"
                  className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-1.5 text-xs text-[#F1F4F8]"
                />
                <input
                  type="text"
                  value={sponsor.subline}
                  onChange={(e) => onUpdateSponsor({ subline: e.target.value })}
                  placeholder="Offer details or promo code"
                  className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-1.5 text-xs text-[#F1F4F8]"
                />
              </div>
            </aside>
          </div>

          {/* Payout Ledger */}
          <section className="rounded-lg border border-[#232934] bg-[#111419] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-[#232934]">
              <div>
                <h2 className="text-base font-semibold text-[#F1F4F8]">Payout &amp; Transaction Ledger</h2>
                <p className="text-xs text-[#98A2B3]">
                  Payout schedule: {monetization.payoutSchedule} · Threshold ${monetization.payoutThresholdUsd}
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#232934] bg-[#0E1116] text-[#98A2B3]">
                  <tr>
                    <th className="py-3 px-5 font-medium">Date</th>
                    <th className="py-3 px-5 font-medium">Source</th>
                    <th className="py-3 px-5 font-medium">Platform</th>
                    <th className="py-3 px-5 font-medium text-right">Gross</th>
                    <th className="py-3 px-5 font-medium text-right">Fees</th>
                    <th className="py-3 px-5 font-medium text-right">Net</th>
                    <th className="py-3 px-5 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#232934]">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#161A22]">
                      <td className="py-3 px-5 font-mono tabular-nums text-[#98A2B3] whitespace-nowrap">
                        {tx.date}
                      </td>
                      <td className="py-3 px-5">
                        <div className="font-medium text-[#F1F4F8]">{tx.source}</div>
                        <div className="text-[11px] text-[#98A2B3]">{tx.description}</div>
                      </td>
                      <td className="py-3 px-5 capitalize text-[#98A2B3]">{tx.platform}</td>
                      <td className="py-3 px-5 font-mono tabular-nums text-right text-[#F1F4F8]">
                        ${tx.grossUsd.toFixed(2)}
                      </td>
                      <td className="py-3 px-5 font-mono tabular-nums text-right text-[#98A2B3]">
                        -${tx.feeUsd.toFixed(2)}
                      </td>
                      <td className="py-3 px-5 font-mono tabular-nums text-right font-medium text-[#86EFAC]">
                        ${tx.netUsd.toFixed(2)}
                      </td>
                      <td className="py-3 px-5 text-right text-[#98A2B3]">{tx.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
