import React, { useMemo, useState } from 'react';
import { CheckCircle2, Inbox, Newspaper, X } from 'lucide-react';
import { CourtLegacyWorldState } from '../../types/world';
import { buildWorldNewsFeed } from '../../engine/world/worldEventLedger';

interface WorldInboxDrawerProps {
  open: boolean;
  world: CourtLegacyWorldState;
  onClose: () => void;
  onMarkAllRead: () => void;
  onResolveInboxAction: (inboxId: string, actionLabel: string) => void;
}

export const WorldInboxDrawer: React.FC<WorldInboxDrawerProps> = ({
  open,
  world,
  onClose,
  onMarkAllRead,
  onResolveInboxAction,
}) => {
  const [activeTab, setActiveTab] = useState<'inbox' | 'activity'>('inbox');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  const newsFeed = useMemo(() => buildWorldNewsFeed(world, { limit: 60 }), [world]);

  const filteredInbox = useMemo(() => {
    if (categoryFilter === 'ALL') return world.inbox;
    return world.inbox.filter((item) => item.category === categoryFilter);
  }, [world.inbox, categoryFilter]);

  const filteredNews = useMemo(() => {
    if (categoryFilter === 'ALL') return newsFeed;
    return newsFeed.filter((n) => n.category === categoryFilter);
  }, [newsFeed, categoryFilter]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-label="Unified World Inbox and Activity Feed"
    >
      <div className="w-full max-w-xl bg-[#0D1017] border-l border-white/10 h-full flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Unified World Inbox &amp; Activity</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {world.metadata.name} · Branch {world.activeBranchId} · {world.worldClock.currentDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Unified World Inbox"
            className="p-2 rounded text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 py-3 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-[#11151E] border border-white/10 rounded p-0.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab('inbox');
                setCategoryFilter('ALL');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${
                activeTab === 'inbox'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Inbox className="w-3.5 h-3.5" />
              Decision Inbox ({world.inbox.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('activity');
                setCategoryFilter('ALL');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${
                activeTab === 'activity'
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Newspaper className="w-3.5 h-3.5" />
              World Activity ({newsFeed.length})
            </button>
          </div>

          {activeTab === 'inbox' && world.inbox.some((i) => !i.read) && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-xs text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
            >
              Mark all read
            </button>
          )}
        </div>

        {/* Filter Bar */}
        <div className="px-6 py-2.5 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto">
          {(activeTab === 'inbox'
            ? ['ALL', 'TRADE', 'CONTRACT', 'INJURY', 'DRAFT', 'COACHING', 'NATIONAL_TEAM']
            : ['ALL', 'TRANSACTION', 'INJURY', 'DRAFT', 'GAME', 'COACHING', 'CAREER']
          ).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-white/15 text-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              {cat === 'ALL' ? 'All' : cat.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {activeTab === 'inbox' ? (
            filteredInbox.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm">
                No inbox decisions or alerts in this category yet. Transactions, injuries, coaching hires, and draft
                events from any connected mode appear here automatically.
              </div>
            ) : (
              filteredInbox.map((item) => (
                <div
                  key={item.inboxId}
                  className="bg-[#11151E] border border-white/10 rounded-md p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-semibold text-white">{item.title}</div>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                      {item.date}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {item.category.replace(/_/g, ' ')} ·{' '}
                    {item.affectsWholeWorld ? 'Connected World Event' : 'Personal Event'}
                    {item.deadlineDate ? ` · Deadline ${item.deadlineDate}` : ''}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.body}</p>
                  {item.availableActions.length > 0 && !item.resolved && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {item.availableActions.map((act) => (
                        <button
                          key={act.actionId}
                          type="button"
                          onClick={() => onResolveInboxAction(item.inboxId, act.label)}
                          className="px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  )}
                  {item.resolutionNote && (
                    <div className="inline-flex items-center gap-1.5 text-xs text-emerald-400 pt-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {item.resolutionNote}
                    </div>
                  )}
                </div>
              ))
            )
          ) : filteredNews.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-sm">
              No canonical world activity recorded yet. Advance the global calendar or execute a transaction to see
              live cross-mode events.
            </div>
          ) : (
            filteredNews.map((n) => (
              <div key={n.id} className="bg-[#11151E] border border-white/10 rounded-md p-4 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-semibold text-white">{n.headline}</div>
                  <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                    {n.date}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {n.category}
                  {n.competitionId ? ` · ${n.competitionId}` : ''}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{n.summary}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
