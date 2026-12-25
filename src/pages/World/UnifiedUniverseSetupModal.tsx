import React, { useState } from 'react';
import { ArrowRight, Check, Globe2, Layers, ShieldAlert, X } from 'lucide-react';
import { SaveSlotMeta } from '../../types/basketball';
import { FranchiseSaveSlotMeta } from '../../types/franchise';
import { UniverseProfileType } from '../../types/world';

export interface UnifiedUniverseLaunchConfig {
  universeName: string;
  profileType: UniverseProfileType;
  attachCareerSlotId: number | null;
  attachFranchiseSlotId: number | null;
  importAsCopy: boolean;
  conflictPolicy: 'USE_FRANCHISE_ROSTER' | 'USE_CAREER_ROSTER';
  autoCreateConnectedPair: boolean;
}

interface UnifiedUniverseSetupModalProps {
  open: boolean;
  careerSlots: SaveSlotMeta[];
  franchiseSlots: FranchiseSaveSlotMeta[];
  onClose: () => void;
  onLaunchUniverse: (config: UnifiedUniverseLaunchConfig) => void;
}

const UNIVERSE_PROFILES: Array<{
  id: UniverseProfileType;
  title: string;
  tag: string;
  description: string;
}> = [
  {
    id: 'CONNECTED_UNIVERSE',
    title: 'Connected Basketball Universe',
    tag: 'Recommended',
    description:
      'MyPLAYER, Franchise / GM, Coaching, Pathways, and FIBA National Teams share one world calendar, canonical player identities, rosters, and event history.',
  },
  {
    id: 'CAREER_FOCUSED',
    title: 'Career-Focused Universe',
    tag: 'Lightweight',
    description:
      'Focus on one MyPLAYER journey from High School or College through Pro ranks while other leagues evolve in the background.',
  },
  {
    id: 'FRANCHISE_UNIVERSE',
    title: 'Franchise & Front Office Universe',
    tag: 'GM / Coach',
    description:
      'Full front-office control over contracts, trades, scouting, and draft classes with optional individual player tracking in the same world.',
  },
  {
    id: 'HISTORICAL_WHAT_IF',
    title: 'Historical / What-If Branch',
    tag: 'Isolated Era',
    description:
      'An isolated timeline pinned to a historical snapshot so alternate draft picks and trades never affect your primary world.',
  },
  {
    id: 'CUSTOM_SANDBOX',
    title: 'Custom Sandbox Universe',
    tag: 'Commissioner',
    description:
      'Commissioner controls enabled for custom rosters, alternate rulesets, and experimental multi-mode scenarios.',
  },
];

export const UnifiedUniverseSetupModal: React.FC<UnifiedUniverseSetupModalProps> = ({
  open,
  careerSlots,
  franchiseSlots,
  onClose,
  onLaunchUniverse,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [universeName, setUniverseName] = useState('2025–26 Connected Basketball World');
  const [profileType, setProfileType] = useState<UniverseProfileType>('CONNECTED_UNIVERSE');
  const [attachCareerSlotId, setAttachCareerSlotId] = useState<number | null>(null);
  const [attachFranchiseSlotId, setAttachFranchiseSlotId] = useState<number | null>(null);
  const [importAsCopy, setImportAsCopy] = useState(true);
  const [conflictPolicy, setConflictPolicy] = useState<'USE_FRANCHISE_ROSTER' | 'USE_CAREER_ROSTER'>(
    'USE_FRANCHISE_ROSTER',
  );

  if (!open) return null;

  const existingCareers = careerSlots.filter((s) => s.exists);
  const existingFranchises = franchiseSlots.filter((s) => s.exists);
  const attachingBoth = attachCareerSlotId !== null && attachFranchiseSlotId !== null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Unified Basketball Universe Setup"
    >
      <div className="w-full max-w-3xl bg-[#0D1017] border border-white/10 rounded-md overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Globe2 className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Launch Unified Basketball Universe
              </h2>
              <p className="text-xs text-slate-400">
                Step {step} of 2 · One canonical identity, one calendar, and one shared event history
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Unified Universe Setup"
            className="p-2 rounded text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {step === 1 ? (
            <>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-300">Universe Name</span>
                <input
                  type="text"
                  data-testid="universe-setup-name-input"
                  value={universeName}
                  onChange={(e) => setUniverseName(e.target.value)}
                  className="w-full bg-[#090B10] border border-white/15 rounded px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </label>

              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-300">Choose World Profile</div>
                <div className="grid grid-cols-1 gap-2.5">
                  {UNIVERSE_PROFILES.map((prof) => {
                    const selected = profileType === prof.id;
                    return (
                      <button
                        key={prof.id}
                        type="button"
                        data-testid={`universe-profile-${prof.id}`}
                        onClick={() => setProfileType(prof.id)}
                        className={`text-left p-4 rounded-md border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#141A26] border-amber-500'
                            : 'bg-[#11151E] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white">{prof.title}</span>
                          <span className="text-xs text-amber-400 font-medium">{prof.tag}</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                          {prof.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-5">
              <div className="bg-[#11151E] border border-white/10 rounded-md p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Layers className="w-4 h-4 text-sky-400" />
                  Attach Existing Saves (Optional)
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Leave empty to start a brand-new connected world (with both MyPLAYER and NBA Franchise linked on the
                  same canonical 2025–26 rosters), or attach existing saves non-destructively.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <label className="block space-y-1.5">
                    <span className="text-xs text-slate-300 font-medium">MyPLAYER Career Slot</span>
                    <select
                      value={attachCareerSlotId ?? ''}
                      onChange={(e) =>
                        setAttachCareerSlotId(e.target.value ? Number(e.target.value) : null)
                      }
                      className="w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-xs text-white"
                    >
                      <option value="">Start Fresh Connected MyPLAYER</option>
                      {existingCareers.map((s) => (
                        <option key={s.slotId} value={s.slotId}>
                          Slot {s.slotId}: {s.playerName} ({s.teamName} · {s.seasonLabel})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs text-slate-300 font-medium">Franchise / GM Slot</span>
                    <select
                      value={attachFranchiseSlotId ?? ''}
                      onChange={(e) =>
                        setAttachFranchiseSlotId(e.target.value ? Number(e.target.value) : null)
                      }
                      className="w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-xs text-white"
                    >
                      <option value="">Start Fresh Connected NBA Franchise</option>
                      {existingFranchises.map((s) => (
                        <option key={s.slotId} value={s.slotId}>
                          Slot {s.slotId}: {s.teamName} ({s.recordLabel} · {s.seasonLabel})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="flex items-center gap-2.5 pt-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={importAsCopy}
                    onChange={(e) => setImportAsCopy(e.target.checked)}
                    className="rounded border-white/20 bg-[#090B10]"
                  />
                  Import attached saves as safe copies (preserves original standalone save slots untouched)
                </label>
              </div>

              {attachingBoth && (
                <div className="bg-[#11151E] border border-amber-500/40 rounded-md p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
                    <ShieldAlert className="w-4 h-4" />
                    Cross-Save Roster Conflict Policy
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    If the attached MyPLAYER and Franchise saves have different NBA team memberships for the same
                    canonical player, choose which roster state takes priority in the new connected timeline. Neither
                    original save is deleted.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setConflictPolicy('USE_FRANCHISE_ROSTER')}
                      className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                        conflictPolicy === 'USE_FRANCHISE_ROSTER'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#090B10] border border-white/15 text-slate-300'
                      }`}
                    >
                      Prefer Franchise Roster State
                    </button>
                    <button
                      type="button"
                      onClick={() => setConflictPolicy('USE_CAREER_ROSTER')}
                      className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                        conflictPolicy === 'USE_CAREER_ROSTER'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#090B10] border border-white/15 text-slate-300'
                      }`}
                    >
                      Prefer MyPLAYER Roster State
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/10 bg-[#090B10] flex items-center justify-between gap-3">
          {step === 2 ? (
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-4 py-2 rounded border border-white/15 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
            >
              Back
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded border border-white/15 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          )}

          {step === 1 ? (
            <button
              type="button"
              data-testid="universe-setup-next-btn"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 px-5 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Next: Save Attachment
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              data-testid="universe-setup-launch-btn"
              onClick={() =>
                onLaunchUniverse({
                  universeName: universeName.trim() || 'Connected Basketball Universe',
                  profileType,
                  attachCareerSlotId,
                  attachFranchiseSlotId,
                  importAsCopy,
                  conflictPolicy,
                  autoCreateConnectedPair:
                    attachCareerSlotId === null && attachFranchiseSlotId === null,
                })
              }
              className="inline-flex items-center gap-2 px-5 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Create &amp; Enter Connected World
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
