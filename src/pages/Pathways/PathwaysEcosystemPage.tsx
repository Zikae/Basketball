import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Compass,
  Download,
  Globe2,
  Inbox,
  Radar,
  RotateCcw,
  Save,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { AttributeKey, Position } from '../../types/basketball';
import {
  GLeagueAssignmentRecord,
  PathwayDifficultyMode,
  PathwayEcosystemState,
  PathwayLevel,
  PathwayModeId,
  TrainingFocusTemplateId,
} from '../../types/pathways';
import {
  CAREER_ORIGIN_PRESETS,
  PATHWAY_MODES,
} from '../../data/pathways/grassrootsAndShowcasesData';
import {
  advanceWorldCalendar,
  applySandboxAttributeUpgrade,
  assignScoutToPlayer,
  createPathwayEcosystem,
  respondToOpportunityOffer,
  simulateCurrentLevelSeason,
  toggleWatchlistPlayer,
  updateDevelopmentFocus,
} from '../../engine/pathways/pathwayEcosystemEngine';
import {
  applyDevelopmentTick,
  discoverHiddenProspects,
  runShowcaseOrCombineEvent,
} from '../../engine/pathways/developmentAndScoutingEngine';
import {
  assignOrRecallGLeagueAffiliate,
  runNBATrainingCamp,
  simulateGLeagueSeasonAndPlayoffs,
  simulateSummerLeagueSlate,
} from '../../engine/pathways/gLeagueAndProBridgeEngine';
import {
  exportPathwayPersonalJson,
  loadPathwaySlot,
  restorePathwayBackup,
  savePathwaySlot,
} from '../../services/saves/pathwaySaveManager';
import { PathwayGraphView } from './PathwayGraphView';
import { DevelopmentCenterPanel } from './DevelopmentCenterPanel';
import { ScoutingCentralPanel } from './ScoutingCentralPanel';
import { OpportunityInboxPanel } from './OpportunityInboxPanel';
import { CompetitionBrowserPanel } from './CompetitionBrowserPanel';

type PathwaySubTab = 'map' | 'development' | 'scouting' | 'inbox' | 'competitions';

export const PathwaysEcosystemPage: React.FC = () => {
  const [state, setState] = useState<PathwayEcosystemState>(() =>
    createPathwayEcosystem('origin_underrated_local'),
  );
  const [subTab, setSubTab] = useState<PathwaySubTab>('map');
  const [highlightedOfferId, setHighlightedOfferId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showOriginDrawer, setShowOriginDrawer] = useState(false);

  // Custom Origin Builder form state
  const [customFirst, setCustomFirst] = useState('Jordan');
  const [customLast, setCustomLast] = useState('Mercer');
  const [customGender, setCustomGender] = useState<'M' | 'W'>('M');
  const [customPos, setCustomPos] = useState<Position>('PG');
  const [customAge, setCustomAge] = useState(18);
  const [customLevel, setCustomLevel] = useState<PathwayLevel>('JUCO');
  const [customDifficulty, setCustomDifficulty] = useState<PathwayDifficultyMode>('Standard');

  useEffect(() => {
    let mounted = true;
    void loadPathwaySlot('pathway_primary').then((saved) => {
      if (mounted && saved && saved.saveVersion === 5 && saved.players[saved.userPlayerId]) {
        setState(saved);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const commit = (next: PathwayEcosystemState, message?: string) => {
    const stamped = { ...next, slotId: 'pathway_primary', lastSavedAt: new Date().toISOString() };
    setState(stamped);
    void savePathwaySlot(stamped);
    if (message) flash(message);
  };

  const user = state.players[state.userPlayerId];
  const elig = state.eligibility[state.userPlayerId];
  const activePrimaryAff =
    (state.affiliations[state.userPlayerId] ?? []).find((a) => a.status === 'Active' && !a.isSecondaryConcurrent) ??
    (state.affiliations[state.userPlayerId] ?? []).find((a) => a.status === 'Active');

  const openOffersCount = state.offers.filter(
    (o) =>
      o.expiresDate >= state.currentDate &&
      (o.status === 'New' || o.status === 'Viewed' || o.status === 'Interested' || o.status === 'Negotiating'),
  ).length;

  const handleSelectOriginPreset = (presetId: string) => {
    const fresh = createPathwayEcosystem(presetId);
    commit(fresh, `Started Career Origin: ${CAREER_ORIGIN_PRESETS.find((p) => p.id === presetId)?.title}`);
    setShowOriginDrawer(false);
    setSubTab('map');
  };

  const handleCreateCustomOrigin = () => {
    const fresh = createPathwayEcosystem(customGender === 'W' ? 'origin_womens_pathway' : 'origin_juco_route', {
      firstName: customFirst,
      lastName: customLast,
      gender: customGender,
      position: customPos,
      age: customAge,
      startingLevel: customLevel,
      difficultyMode: customDifficulty,
      unlimitedSandboxUpgrades: true,
    });
    commit(fresh, `Created Custom Pathway Origin for ${customFirst} ${customLast} (${customLevel.replace(/_/g, ' ')}).`);
    setShowOriginDrawer(false);
    setSubTab('map');
  };

  const handleSelectMode = (modeId: PathwayModeId) => {
    commit({ ...state, mode: modeId }, `Switched Pathway Mode to ${PATHWAY_MODES.find((m) => m.id === modeId)?.title}.`);
  };

  const handleSimulateCurrentSeason = (overrideAffId?: string) => {
    const res = simulateCurrentLevelSeason(state, Date.now() % 99999, overrideAffId);
    commit(
      res.nextState,
      `Logged ${res.statLine.seasonLabel} ${res.statLine.level.replace(/_/g, ' ')} stats: ${res.statLine.ppg} PPG, ${res.statLine.rpg} RPG, ${res.statLine.apg} APG.`,
    );
  };

  const handleAdvanceCalendar = (mode: 'DAY' | 'WEEK' | 'MONTH' | 'SEASON') => {
    const next = advanceWorldCalendar(state, mode, Date.now() % 99999);
    commit(
      next,
      mode === 'SEASON'
        ? `Advanced living basketball world 1 full season to ${next.seasonLabel} (all 24 AI prospects updated).`
        : `Advanced World Calendar to ${next.currentDate}.`,
    );
  };

  const handleRespondOffer = (offerId: string, decision: 'Accept' | 'Reject' | 'Negotiate') => {
    const res = respondToOpportunityOffer(state, offerId, decision);
    if (res.error) {
      flash(`Blocked: ${res.error}`);
      return;
    }
    commit(
      res.nextState,
      decision === 'Accept'
        ? 'Offer accepted — pathway graph, affiliation, and milestones updated.'
        : decision === 'Negotiate'
        ? 'Negotiated stronger role commitment (+3 projected MPG).'
        : 'Offer declined.',
    );
  };

  const handleRunTrainingTick = () => {
    const dev = state.development[user.id];
    if (!dev) return;
    const res = applyDevelopmentTick(user, dev, 86, state.seasonLabel, state.currentDate, Date.now() % 99999, 12);
    commit(
      {
        ...state,
        players: { ...state.players, [user.id]: res.updatedPlayer },
        development: { ...state.development, [user.id]: res.updatedProfile },
      },
      `Training block completed — ${res.report.improvedAreas[0] ?? 'Execution sharpened'}.`,
    );
  };

  const handleSandboxUpgrade = (attrKey: AttributeKey, value: number) => {
    const next = applySandboxAttributeUpgrade(state, attrKey, value);
    commit(next);
  };

  const handleDiscoverHidden = () => {
    const res = discoverHiddenProspects(state, Date.now() % 99999);
    commit(
      res.nextState,
      res.discoveredIds.length > 0
        ? `Scouting Network discovered ${res.discoveredIds.length} hidden low-visibility prospect(s)!`
        : 'All current sleepers have already been surfaced; advance seasons for new breakouts.',
    );
  };

  const handleRunShowcase = (eventId: string) => {
    const res = runShowcaseOrCombineEvent(state, eventId, Date.now() % 99999);
    if (res.error || !res.report) {
      flash(res.error ?? 'Could not attend showcase.');
      return;
    }
    commit(res.nextState, `${res.report.eventName}: ${res.report.peerPercentile}th percentile (${res.report.scrimmageStats.points} PTS, IQ ${res.report.scrimmageStats.decisionMakingGrade}).`);
  };

  const handleRunGLeagueSeason = () => {
    const res = simulateGLeagueSeasonAndPlayoffs(state, Date.now() % 99999);
    commit(res.nextState, `31-Team G League Season complete — ${res.championName} won the championship.`);
  };

  const handleGLeagueBridgeAction = (
    gLeagueTeamId: string,
    action: GLeagueAssignmentRecord['action'],
  ) => {
    const res = assignOrRecallGLeagueAffiliate(
      state,
      user.id,
      gLeagueTeamId,
      action,
      `User-directed ${action.replace(/_/g, ' ')} via Affiliate Bridge.`,
    );
    if (res.error) {
      flash(`Blocked: ${res.error}`);
      return;
    }
    commit(res.nextState, `${res.record?.action.replace(/_/g, ' ')} completed (${res.record?.gLeagueTeamName} ↔ ${res.record?.nbaTeamName}).`);
  };

  const handleRunSummerLeague = (gLeagueTeamId: string) => {
    const res = simulateSummerLeagueSlate(state, gLeagueTeamId, Date.now() % 99999);
    commit(
      res.nextState,
      `Las Vegas Summer League complete — ${res.result.userStats?.ppg ?? 0} PPG (isolated Summer League stats logged).`,
    );
  };

  const handleRunTrainingCamp = (teamName: string, gLeagueTeamId: string) => {
    const res = runNBATrainingCamp(state, teamName, gLeagueTeamId, Date.now() % 99999);
    commit(res.nextState, `Training Camp outcome: ${res.outcome.decision.replace(/_/g, ' ')} — check Opportunity Inbox for branch offers.`);
  };

  const handleExportPersonalJson = () => {
    const json = exportPathwayPersonalJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `court_legacy_pathway_${user.lastName.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash('Exported lean personal pathway career JSON.');
  };

  const handleRestoreBackup = async () => {
    const restored = await restorePathwayBackup('pathway_primary');
    if (restored) {
      setState(restored);
      flash('Restored previous IndexedDB pathway backup snapshot.');
    } else {
      flash('No prior backup snapshot found yet.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Pathway Identity & World Calendar Command Bar */}
      <div className="bg-[#0D1017] border border-white/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-widest text-amber-400">
              Player Pathways & Development Ecosystem · {PATHWAY_MODES.find((m) => m.id === state.mode)?.title}
            </div>
            <h2 className="text-xl font-bold text-white mt-0.5">
              {user.firstName} {user.lastName}{' '}
              <span className="text-sm font-mono font-normal text-zinc-400">
                ({user.position} · OVR {user.overall} · Age {elig.age} · {elig.gender === 'W' ? "Women's" : "Men's"})
              </span>
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Active Stage: <span className="text-zinc-100 font-semibold">{activePrimaryAff?.organizationName ?? 'Free Agent'}</span> (
              {activePrimaryAff?.level.replace(/_/g, ' ') ?? 'Open'} · {activePrimaryAff?.contractStatus ?? 'FreeAgent'}) · World Date{' '}
              <span className="font-mono text-amber-300">{state.currentDate}</span> ({state.seasonLabel})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowOriginDrawer((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 border border-amber-400/40 text-amber-300 hover:bg-amber-500/25"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Origin Presets & Builder (16)
            </button>
            <button
              onClick={() => {
                void savePathwaySlot(state);
                flash('Saved Pathway Ecosystem v5 to IndexedDB.');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-white/10 text-zinc-200 hover:bg-zinc-800"
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </button>
            <button
              onClick={handleRestoreBackup}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-white/10 text-zinc-300 hover:bg-zinc-800"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore
            </button>
            <button
              onClick={handleExportPersonalJson}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-white/10 text-zinc-300 hover:bg-zinc-800"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
          </div>
        </div>

        {/* World Calendar & Mode Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-zinc-400 mr-1">
              <Calendar className="w-3.5 h-3.5 text-sky-400" />
              World Calendar
            </span>
            <button
              onClick={() => handleAdvanceCalendar('DAY')}
              className="px-2.5 py-1 rounded-md text-xs bg-zinc-900 border border-white/10 text-zinc-200 hover:bg-zinc-800"
            >
              +1 Day
            </button>
            <button
              onClick={() => handleAdvanceCalendar('WEEK')}
              className="px-2.5 py-1 rounded-md text-xs bg-zinc-900 border border-white/10 text-zinc-200 hover:bg-zinc-800"
            >
              +1 Week
            </button>
            <button
              onClick={() => handleAdvanceCalendar('MONTH')}
              className="px-2.5 py-1 rounded-md text-xs bg-zinc-900 border border-white/10 text-zinc-200 hover:bg-zinc-800"
            >
              +1 Month
            </button>
            <button
              onClick={() => handleAdvanceCalendar('SEASON')}
              className="px-3 py-1 rounded-md text-xs font-semibold bg-sky-500/20 border border-sky-400/40 text-sky-300 hover:bg-sky-500/30"
            >
              Advance World 1 Season (AI Moves)
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-zinc-500">Mode:</span>
            <select
              value={state.mode}
              onChange={(e) => handleSelectMode(e.target.value as PathwayModeId)}
              className="bg-zinc-950 border border-white/15 rounded-lg px-2.5 py-1 text-xs text-zinc-200"
            >
              {PATHWAY_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} — {m.subtitle}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Feedback Toast */}
      {toast && (
        <div className="bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs font-medium rounded-lg px-4 py-2.5">
          {toast}
        </div>
      )}

      {/* Collapsible 16 Origin Presets + Custom Origin Builder */}
      {showOriginDrawer && (
        <div className="bg-[#0D1017] border border-amber-400/35 rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white">Select Career Origin Preset (16 Verified Scenarios)</h3>
              <p className="text-xs text-zinc-400">
                Includes Local Prospect, Prep, JUCO, NCAA D2, NAIA, International Academy, Undrafted, G League, Training Camp, Comeback, and Women&apos;s Pathway.
              </p>
            </div>
            <button
              onClick={() => setShowOriginDrawer(false)}
              className="text-xs text-zinc-400 hover:text-white"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {CAREER_ORIGIN_PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => handleSelectOriginPreset(preset.id)}
                className={`text-left p-3 rounded-lg border transition text-xs ${
                  state.originPresetId === preset.id
                    ? 'bg-amber-500/15 border-amber-400/60'
                    : 'bg-zinc-900/70 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="font-semibold text-white">{preset.title}</div>
                <div className="text-[11px] text-amber-300 mt-0.5">{preset.shortSubtitle}</div>
                <div className="text-[11px] text-zinc-400 mt-1 line-clamp-2">{preset.description}</div>
              </button>
            ))}
          </div>

          {/* Custom Origin Builder */}
          <div className="pt-4 border-t border-white/10">
            <div className="text-xs font-semibold uppercase tracking-wider text-sky-400 mb-3">
              Custom Origin Builder (Validated Rulesets)
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
              <input
                value={customFirst}
                onChange={(e) => setCustomFirst(e.target.value)}
                placeholder="First Name"
                className="bg-zinc-950 border border-white/15 rounded-lg px-2.5 py-1.5 text-white"
              />
              <input
                value={customLast}
                onChange={(e) => setCustomLast(e.target.value)}
                placeholder="Last Name"
                className="bg-zinc-950 border border-white/15 rounded-lg px-2.5 py-1.5 text-white"
              />
              <select
                value={customGender}
                onChange={(e) => setCustomGender(e.target.value as 'M' | 'W')}
                className="bg-zinc-950 border border-white/15 rounded-lg px-2.5 py-1.5 text-white"
              >
                <option value="M">Men&apos;s Pathway</option>
                <option value="W">Women&apos;s Pathway</option>
              </select>
              <select
                value={customPos}
                onChange={(e) => setCustomPos(e.target.value as Position)}
                className="bg-zinc-950 border border-white/15 rounded-lg px-2.5 py-1.5 text-white"
              >
                {(['PG', 'SG', 'SF', 'PF', 'C'] as Position[]).map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <input
                type="number"
                min={16}
                max={28}
                value={customAge}
                onChange={(e) => setCustomAge(Number(e.target.value))}
                className="bg-zinc-950 border border-white/15 rounded-lg px-2.5 py-1.5 text-white"
              />
              <select
                value={customLevel}
                onChange={(e) => setCustomLevel(e.target.value as PathwayLevel)}
                className="bg-zinc-950 border border-white/15 rounded-lg px-2.5 py-1.5 text-white"
              >
                <option value="GRASSROOTS_CLUB">Grassroots Club</option>
                <option value="PREP_SCHOOL">Prep School</option>
                <option value="JUCO">JUCO</option>
                <option value="NCAA_D2">NCAA D2</option>
                <option value="NCAA_D3">NCAA D3</option>
                <option value="NAIA">NAIA</option>
                <option value="INTL_ACADEMY">Intl Academy</option>
                {customGender === 'M' && <option value="G_LEAGUE">G League</option>}
              </select>
              <button
                onClick={handleCreateCustomOrigin}
                className="px-3 py-1.5 rounded-lg font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
              >
                Launch Custom
              </button>
            </div>
            <div className="flex items-center gap-3 mt-2.5 text-[11px] text-zinc-400">
              <span>Difficulty:</span>
              {(['Sandbox', 'Standard', 'Challenge', 'Custom'] as PathwayDifficultyMode[]).map((d) => (
                <button
                  key={d}
                  onClick={() => setCustomDifficulty(d)}
                  className={`px-2 py-0.5 rounded ${customDifficulty === d ? 'bg-amber-500 text-zinc-950 font-semibold' : 'bg-zinc-900 text-zinc-300'}`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Primary Part 6 Module Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3">
        {[
          { id: 'map', label: 'Player Pathway Hub', icon: Compass },
          { id: 'development', label: 'Development Center', icon: TrendingUp },
          { id: 'scouting', label: 'Scouting Central', icon: Radar },
          { id: 'inbox', label: `Opportunity Inbox (${openOffersCount})`, icon: Inbox },
          { id: 'competitions', label: 'Global Competitions & G League', icon: Globe2 },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as PathwaySubTab)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition ${
                active
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-[#0D1017] text-zinc-300 border border-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Active Panel */}
      {subTab === 'map' && (
        <PathwayGraphView
          state={state}
          onJumpToOffer={(offerId) => {
            setHighlightedOfferId(offerId);
            setSubTab('inbox');
          }}
          onSimulateSeason={() => handleSimulateCurrentSeason()}
          onSimulateClubSeason={(clubAffId) => handleSimulateCurrentSeason(clubAffId)}
        />
      )}

      {subTab === 'development' && (
        <DevelopmentCenterPanel
          state={state}
          onUpdateFocus={(primary: TrainingFocusTemplateId, secondary: TrainingFocusTemplateId) =>
            commit(updateDevelopmentFocus(state, primary, secondary), 'Updated Individual Development Plan focus.')
          }
          onSandboxUpgrade={handleSandboxUpgrade}
          onRunTrainingTick={handleRunTrainingTick}
        />
      )}

      {subTab === 'scouting' && (
        <ScoutingCentralPanel
          state={state}
          onToggleWatchlist={(pid) => commit(toggleWatchlistPlayer(state, pid))}
          onAssignScout={(scoutId, pid) =>
            commit(assignScoutToPlayer(state, scoutId, pid, Date.now() % 99999), 'Filed new multi-scout uncertainty-band report.')
          }
          onDiscoverHidden={handleDiscoverHidden}
        />
      )}

      {subTab === 'inbox' && (
        <OpportunityInboxPanel
          state={state}
          highlightedOfferId={highlightedOfferId}
          onRespondOffer={handleRespondOffer}
        />
      )}

      {subTab === 'competitions' && (
        <CompetitionBrowserPanel
          state={state}
          onRunShowcase={handleRunShowcase}
          onRunGLeagueSeason={handleRunGLeagueSeason}
          onGLeagueBridgeAction={handleGLeagueBridgeAction}
          onRunSummerLeague={handleRunSummerLeague}
          onRunTrainingCamp={handleRunTrainingCamp}
        />
      )}
    </div>
  );
};
