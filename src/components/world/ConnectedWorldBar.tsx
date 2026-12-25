import React from 'react';
import {
  Activity,
  Building2,
  Calendar,
  GitBranch,
  Globe2,
  Inbox,
  ShieldCheck,
  User,
} from 'lucide-react';
import { CourtLegacyWorldState } from '../../types/world';
import { formatCanonicalDateLabel } from '../../engine/calendar/globalCalendar';

interface ConnectedWorldBarProps {
  world: CourtLegacyWorldState;
  activeView: 'career' | 'franchise' | 'universe' | 'world_integrity';
  saveStatus: 'Saved' | 'Saving' | 'Needs Attention';
  onSwitchView: (target: 'career' | 'franchise' | 'universe' | 'world_integrity') => void;
  onOpenInbox: () => void;
  onAdvanceWorldDay: () => void;
}

export const ConnectedWorldBar: React.FC<ConnectedWorldBarProps> = ({
  world,
  activeView,
  saveStatus,
  onSwitchView,
  onOpenInbox,
  onAdvanceWorldDay,
}) => {
  const activeBranch = world.branches[world.activeBranchId];
  const unreadInbox = world.inbox.filter((i) => !i.read).length;
  const statusLabel =
    world.metadata.connectionStatus === 'CONNECTED'
      ? 'Connected World'
      : world.metadata.connectionStatus === 'READ_ONLY_SNAPSHOT'
      ? 'Read-Only Snapshot'
      : 'Isolated Branch';

  const statusColor =
    world.metadata.connectionStatus === 'CONNECTED'
      ? 'text-emerald-400'
      : world.metadata.connectionStatus === 'READ_ONLY_SNAPSHOT'
      ? 'text-slate-400'
      : 'text-amber-400';

  return (
    <div
      data-testid="connected-world-bar"
      className="w-full bg-[#0B0E14] border-b border-white/10 px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs"
    >
      {/* Left: Universe Identity, Branch, World Date & Connection Status (clean unboxed metadata) */}
      <div className="flex flex-wrap items-center gap-2.5 text-slate-300 min-w-0">
        <span className="font-semibold text-white whitespace-nowrap">{world.metadata.name}</span>
        <span className="text-slate-600" aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1 font-mono text-slate-300 whitespace-nowrap">
          <GitBranch className="w-3.5 h-3.5 text-sky-400" />
          {activeBranch?.name ?? world.activeBranchId}
        </span>
        <span className="text-slate-600" aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-200 whitespace-nowrap">
          <Calendar className="w-3.5 h-3.5 text-amber-400" />
          {formatCanonicalDateLabel(world.worldClock.currentDate)}
        </span>
        <span className="text-slate-600" aria-hidden="true">·</span>
        <span className={`font-medium whitespace-nowrap ${statusColor}`}>{statusLabel}</span>
        <span className="text-slate-600 hidden sm:inline" aria-hidden="true">·</span>
        <span className="text-slate-400 hidden sm:inline whitespace-nowrap">{saveStatus}</span>
      </div>

      {/* Right: Perspective Switcher & Global Actions */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <div className="flex items-center gap-1 bg-[#11151E] border border-white/10 rounded p-0.5">
          {world.attachedCareer && (
            <button
              type="button"
              data-testid="world-switch-career"
              onClick={() => onSwitchView('career')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeView === 'career'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              MyPLAYER
            </button>
          )}
          {world.attachedFranchise && (
            <button
              type="button"
              data-testid="world-switch-franchise"
              onClick={() => onSwitchView('franchise')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeView === 'franchise'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              Franchise / GM
            </button>
          )}
          <button
            type="button"
            data-testid="world-switch-universe"
            onClick={() => onSwitchView('universe')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeView === 'universe'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" />
            Global Hub
          </button>
          <button
            type="button"
            data-testid="world-switch-integrity"
            onClick={() => onSwitchView('world_integrity')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeView === 'world_integrity'
                ? 'bg-white text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            World Integrity
          </button>
        </div>

        <button
          type="button"
          data-testid="world-advance-day-btn"
          onClick={onAdvanceWorldDay}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#11151E] hover:bg-white/10 border border-white/15 text-slate-200 font-medium whitespace-nowrap transition-colors cursor-pointer"
          title="Advance Global Basketball Calendar by 1 day across all connected competitions"
        >
          <Activity className="w-3.5 h-3.5 text-amber-400" />
          +1 World Day
        </button>

        <button
          type="button"
          data-testid="world-open-inbox-btn"
          onClick={onOpenInbox}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#11151E] hover:bg-white/10 border border-white/15 text-slate-200 font-medium whitespace-nowrap transition-colors cursor-pointer"
        >
          <Inbox className="w-3.5 h-3.5 text-sky-400" />
          Inbox
          {unreadInbox > 0 && (
            <span className="font-mono tabular-nums text-amber-400 font-semibold">({unreadInbox})</span>
          )}
        </button>
      </div>
    </div>
  );
};
