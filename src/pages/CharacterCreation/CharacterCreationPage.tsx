import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Brain, Infinity as InfinityIcon, Lock, RotateCcw, ShieldCheck, Sliders, Sparkles } from 'lucide-react';
import {
  ARCHETYPES_BY_POSITION,
  applyArchetype,
  classifyDynamicArchetype,
} from '../../data/archetypes';
import { BADGE_DEFINITIONS, evaluateBadges } from '../../data/badges';
import {
  ATHLETIC_ANOMALY_PROFILES,
  calculateAttributeCeilings,
  enforceStandardBuildCaps,
  summarizeBuildTradeoffs,
} from '../../engine/player/buildCapsEngine';
import {
  buildPersonalityPreview,
  PERSONALITY_PRESETS,
  PERSONALITY_TRAIT_META,
} from '../../engine/player/personalityEngine';
import {
  createDefaultTendencyProfile,
  TENDENCY_CATEGORIES,
  TendencyKey,
} from '../../engine/player/tendenciesEngine';
import {
  calculateOverallRating,
  formatHeight,
  getPhysicalModifiers,
  getTopWeightedAttributesForPosition,
} from '../../engine/ratings/overall';
import { CharacterCreationInput } from '../../engine/season-management/careerManager';
import {
  AthleticAnomalyId,
  AttributeKey,
  BodyFrame,
  CareerCreationMode,
  GlobalCareerPathway,
  HandPreference,
  PlayerAttributes,
  PlayerPersonalityProfile,
  PlayerTendencyProfile,
  Position,
} from '../../types/basketball';
import { HIGH_SCHOOL_SEEDS } from '../../data/highSchool/schools';
import { HIGH_SCHOOL_EXTERNAL_RANKINGS, HIGH_SCHOOL_VERIFIED_RECORDS } from '../../data/highSchool/rankings';
import { VERIFIED_HIGH_SCHOOL_PLAYERS } from '../../data/highSchool/rosters';
import { resolveProgramType } from '../../engine/highSchool/schoolGeographyService';
import { INTERNATIONAL_CLUB_SEEDS } from '../../data/international/clubs';
import { NBA_TEAM_SEEDS } from '../../data/nba/teams';

interface CharacterCreationPageProps {
  slotId: number;
  onBack: () => void;
  onComplete: (input: CharacterCreationInput) => void;
}

const POSITIONS: { pos: Position; label: string; defaultHeight: number; defaultWeight: number }[] = [
  { pos: 'PG', label: 'Point Guard', defaultHeight: 75, defaultWeight: 192 },
  { pos: 'SG', label: 'Shooting Guard', defaultHeight: 77, defaultWeight: 206 },
  { pos: 'SF', label: 'Small Forward', defaultHeight: 80, defaultWeight: 222 },
  { pos: 'PF', label: 'Power Forward', defaultHeight: 82, defaultWeight: 238 },
  { pos: 'C', label: 'Center', defaultHeight: 84, defaultWeight: 254 },
];

const SECONDARY_MAP: Record<Position, (Position | null)[]> = {
  PG: [null, 'SG', 'SF'],
  SG: [null, 'PG', 'SF'],
  SF: [null, 'SG', 'PF'],
  PF: [null, 'SF', 'C'],
  C: [null, 'PF'],
};

const ATTR_CATEGORIES: { id: string; label: string; attrs: [AttributeKey, string][] }[] = [
  {
    id: 'finishing',
    label: 'Finishing',
    attrs: [
      ['closeShot', 'Close Shot'],
      ['drivingLayup', 'Driving Layup'],
      ['drivingDunk', 'Driving Dunk'],
      ['standingDunk', 'Standing Dunk'],
      ['postControl', 'Post Control'],
      ['drawFoul', 'Draw Foul'],
      ['contactFinishing', 'Contact Finishing'],
    ],
  },
  {
    id: 'shooting',
    label: 'Shooting',
    attrs: [
      ['midRangeShot', 'Mid-Range Shot'],
      ['threePointShot', 'Three-Point Shot'],
      ['freeThrow', 'Free Throw'],
      ['shotSelection', 'Shot Selection'],
      ['contestedShooting', 'Contested Shooting'],
      ['offDribbleShooting', 'Off-Dribble Shooting'],
    ],
  },
  {
    id: 'playmaking',
    label: 'Playmaking',
    attrs: [
      ['ballHandle', 'Ball Handle'],
      ['speedWithBall', 'Speed With Ball'],
      ['passAccuracy', 'Pass Accuracy'],
      ['passVision', 'Pass Vision'],
      ['passingIQ', 'Passing IQ'],
      ['courtVision', 'Court Vision'],
      ['hands', 'Hands'],
      ['ballSecurity', 'Ball Security'],
    ],
  },
  {
    id: 'defense',
    label: 'Defense',
    attrs: [
      ['interiorDefense', 'Interior Defense'],
      ['perimeterDefense', 'Perimeter Defense'],
      ['steal', 'Steal'],
      ['block', 'Block'],
      ['defensiveAwareness', 'Defensive Awareness'],
      ['helpDefense', 'Help Defense'],
      ['defensiveConsistency', 'Defensive Consistency'],
      ['lateralQuickness', 'Lateral Quickness'],
    ],
  },
  {
    id: 'rebounding',
    label: 'Rebounding',
    attrs: [
      ['offensiveRebound', 'Offensive Rebound'],
      ['defensiveRebound', 'Defensive Rebound'],
      ['boxout', 'Boxout'],
      ['reboundingIQ', 'Rebounding IQ'],
    ],
  },
  {
    id: 'physical',
    label: 'Physical',
    attrs: [
      ['speed', 'Speed'],
      ['acceleration', 'Acceleration'],
      ['strength', 'Strength'],
      ['vertical', 'Vertical'],
      ['stamina', 'Stamina'],
      ['agility', 'Agility'],
      ['durability', 'Durability'],
    ],
  },
  {
    id: 'mental',
    label: 'Mental',
    attrs: [
      ['offensiveIQ', 'Offensive IQ'],
      ['defensiveIQ', 'Defensive IQ'],
      ['basketballIQ', 'Basketball IQ'],
      ['clutch', 'Clutch'],
      ['consistency', 'Consistency'],
      ['discipline', 'Discipline'],
      ['leadership', 'Leadership'],
      ['workEthic', 'Work Ethic'],
    ],
  },
];

export const CharacterCreationPage: React.FC<CharacterCreationPageProps> = ({
  slotId,
  onBack,
  onComplete,
}) => {
  const [careerMode, setCareerMode] = useState<CareerCreationMode>('STANDARD');
  const [pathway, setPathway] = useState<GlobalCareerPathway>('US_HIGH_SCHOOL');
  const [startingTeamId, setStartingTeamId] = useState<string>('hs_sierra_canyon_ca');
  const [hsClassYear, setHsClassYear] = useState<'FR' | 'SO' | 'JR' | 'SR'>('SR');
  const [step, setStep] = useState<'identity' | 'archetype' | 'attributes' | 'personality'>('identity');
  const [firstName, setFirstName] = useState('Marcus');
  const [lastName, setLastName] = useState('Vance');
  const [nickname, setNickname] = useState('Showtime');
  const [jerseyNumber, setJerseyNumber] = useState(1);
  const [dateOfBirth, setDateOfBirth] = useState('2008-06-18');
  const [age, setAge] = useState(17);
  const [nationality, setNationality] = useState('American');
  const [country, setCountry] = useState('United States');
  const [hometown, setHometown] = useState('Chatsworth');
  const [stateOrRegion, setStateOrRegion] = useState('California');
  const [highSchool, setHighSchool] = useState('Sierra Canyon School');
  const [preferredHand, setPreferredHand] = useState<HandPreference>('Right');
  const [secondaryHand, setSecondaryHand] = useState<HandPreference>('Left');

  const [position, setPosition] = useState<Position>('PG');
  const [secondaryPosition, setSecondaryPosition] = useState<Position | null>('SG');
  const [heightInches, setHeightInches] = useState(75);
  const [weightLbs, setWeightLbs] = useState(194);
  const [wingspanInches, setWingspanInches] = useState(79);
  const [customPhysicals, setCustomPhysicals] = useState<{
    height: boolean;
    weight: boolean;
    wingspan: boolean;
  }>({ height: false, weight: false, wingspan: false });
  const [bodyFrame, setBodyFrame] = useState<BodyFrame>('Athletic');
  const [athleticAnomaly, setAthleticAnomaly] = useState<AthleticAnomalyId | null>(null);
  const [shoeSize, setShoeSize] = useState(13);

  const [archetypeId, setArchetypeId] = useState<string>('shot_creating_playmaker');
  const [overdriveEnabled, setOverdriveEnabled] = useState(false);
  const [attributes, setAttributes] = useState<PlayerAttributes>(() =>
    applyArchetype('PG', 'shot_creating_playmaker', 68),
  );
  const [personalityProfile, setPersonalityProfile] = useState<PlayerPersonalityProfile>(() => ({
    ...PERSONALITY_PRESETS[0].profile,
  }));
  const [selectedPersonalityPreset, setSelectedPersonalityPreset] = useState<string>(PERSONALITY_PRESETS[0].id);
  const [tendencyProfile, setTendencyProfile] = useState<PlayerTendencyProfile>(() =>
    createDefaultTendencyProfile('PG', applyArchetype('PG', 'shot_creating_playmaker', 68), 'shot_creating_playmaker'),
  );
  const [activeTendencyCat, setActiveTendencyCat] = useState<string>(TENDENCY_CATEGORIES[0].id);
  const [activeAttrTab, setActiveAttrTab] = useState('finishing');
  const [validationError, setValidationError] = useState<string | null>(null);

  const [hsSearch, setHsSearch] = useState('');
  const [hsStateFilter, setHsStateFilter] = useState<string>('ALL');
  const [hsProgramFilter, setHsProgramFilter] = useState<string>('ALL');
  const [hsRosterFilter, setHsRosterFilter] = useState<'ALL' | 'VERIFIED' | 'RANKED'>('ALL');

  const verifiedCountBySchool = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of VERIFIED_HIGH_SCHOOL_PLAYERS) {
      counts[p.schoolId] = (counts[p.schoolId] ?? 0) + 1;
    }
    return counts;
  }, []);

  const prepSchools = useMemo(
    () =>
      HIGH_SCHOOL_SEEDS.filter((s) => s.schoolType === 'Prep' || s.schoolType === 'Academy').sort(
        (a, b) => b.prestige - a.prestige,
      ),
    [],
  );
  const allHighSchools = useMemo(
    () => [...HIGH_SCHOOL_SEEDS].sort((a, b) => a.stateCode.localeCompare(b.stateCode) || b.prestige - a.prestige),
    [],
  );
  const hsStateOptions = useMemo(
    () => Array.from(new Set(HIGH_SCHOOL_SEEDS.map((s) => s.stateCode))).sort(),
    [],
  );
  const filteredHighSchools = useMemo(() => {
    const base = pathway === 'US_PREP_SCHOOL' ? prepSchools : allHighSchools;
    const q = hsSearch.trim().toLowerCase();
    return base.filter((s) => {
      if (hsStateFilter !== 'ALL' && s.stateCode !== hsStateFilter) return false;
      const pType = resolveProgramType({
        schoolType: s.schoolType,
        conferenceOrCircuit: s.conferenceOrCircuit,
        classification: s.classification,
        programType: s.programType,
      });
      if (hsProgramFilter !== 'ALL' && pType !== hsProgramFilter) return false;
      const vCount = verifiedCountBySchool[s.id] ?? 0;
      const ranks = HIGH_SCHOOL_EXTERNAL_RANKINGS[s.id] ?? [];
      if (hsRosterFilter === 'VERIFIED' && vCount === 0) return false;
      if (hsRosterFilter === 'RANKED' && ranks.length === 0) return false;
      if (q) {
        const hay = `${s.officialName} ${s.commonName} ${s.mascot} ${s.city} ${s.stateCode} ${s.conferenceOrCircuit} ${(s.aliases ?? []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pathway, prepSchools, allHighSchools, hsSearch, hsStateFilter, hsProgramFilter, hsRosterFilter, verifiedCountBySchool]);

  const selectedHsSeed = useMemo(
    () => HIGH_SCHOOL_SEEDS.find((s) => s.id === startingTeamId) ?? filteredHighSchools[0] ?? allHighSchools[0],
    [startingTeamId, filteredHighSchools, allHighSchools],
  );
  const allIntlClubs = useMemo(
    () => [...INTERNATIONAL_CLUB_SEEDS].sort((a, b) => b.prestige - a.prestige),
    [],
  );

  const handlePathwaySelect = (nextPathway: GlobalCareerPathway) => {
    setPathway(nextPathway);
    if (nextPathway === 'US_HIGH_SCHOOL') {
      setStartingTeamId('hs_sierra_canyon_ca');
      setAge(17);
      setHsClassYear('SR');
      setHighSchool('Sierra Canyon School');
    } else if (nextPathway === 'US_PREP_SCHOOL') {
      const def = prepSchools[0]?.id ?? 'hs_montverde_fl';
      setStartingTeamId(def);
      setAge(18);
      setHsClassYear('SR');
      setHighSchool(prepSchools[0]?.officialName ?? 'Montverde Academy');
    } else if (nextPathway === 'INTL_PRO_DEV' || nextPathway === 'INTL_ACADEMY') {
      setStartingTeamId('club_real_madrid_es');
      setAge(18);
      setCountry('Spain');
      setNationality('Spanish');
    } else if (nextPathway === 'NCAA_DIRECT') {
      setStartingTeamId('');
      setAge(19);
    } else if (nextPathway === 'NBA_SANDBOX') {
      setStartingTeamId('nba_lal');
      setAge(20);
      setCareerMode('CHEAT_SANDBOX');
    }
  };

  const launchCtaLabel =
    pathway === 'US_HIGH_SCHOOL' || pathway === 'US_PREP_SCHOOL'
      ? 'Start High School Career'
      : pathway === 'INTL_PRO_DEV' || pathway === 'INTL_ACADEMY'
      ? 'Start International Career'
      : pathway === 'NBA_SANDBOX'
      ? 'Enter NBA Sandbox'
      : 'Enter College Recruiting';

  const isCheatMode = careerMode === 'CHEAT_SANDBOX';
  const effectiveOverdrive = isCheatMode && overdriveEnabled;
  const maxCap = effectiveOverdrive ? 120 : 99;
  const standingReachInches = Math.round(heightInches * 1.25 + (wingspanInches - heightInches) * 0.45);

  const buildInput = useMemo(
    () => ({
      position,
      heightInches,
      weightLbs,
      wingspanInches,
      standingReachInches,
      bodyFrame,
      age,
      potential: 88,
      athleticAnomaly,
      attributes,
    }),
    [position, heightInches, weightLbs, wingspanInches, standingReachInches, bodyFrame, age, athleticAnomaly, attributes],
  );

  const buildCeilings = useMemo(
    () => calculateAttributeCeilings(buildInput, careerMode),
    [buildInput, careerMode],
  );
  const buildTradeoffs = useMemo(
    () => summarizeBuildTradeoffs(buildInput, careerMode),
    [buildInput, careerMode],
  );
  const eligibleAnomalies = useMemo(
    () =>
      Object.values(ATHLETIC_ANOMALY_PROFILES).filter(
        (a) =>
          a.allowedPositions.includes(position) &&
          (!a.heightRangeInches ||
            (heightInches >= a.heightRangeInches[0] && heightInches <= a.heightRangeInches[1])),
      ),
    [position, heightInches],
  );
  const personalityPreview = useMemo(
    () => buildPersonalityPreview(personalityProfile),
    [personalityProfile],
  );

  const overall = useMemo(
    () => calculateOverallRating(attributes, position, effectiveOverdrive),
    [attributes, position, effectiveOverdrive],
  );
  const dynamicArchetype = useMemo(
    () => classifyDynamicArchetype(attributes, position),
    [attributes, position],
  );
  const badges = useMemo(() => evaluateBadges(attributes, position), [attributes, position]);
  const topWeights = useMemo(() => getTopWeightedAttributesForPosition(position, 6), [position]);
  const physMods = useMemo(
    () => getPhysicalModifiers({ heightInches, wingspanInches, weightLbs, position }),
    [heightInches, wingspanInches, weightLbs, position],
  );
  const selectedPreset = useMemo(
    () =>
      ARCHETYPES_BY_POSITION[position].find((a) => a.id === archetypeId) ??
      ARCHETYPES_BY_POSITION[position][0],
    [position, archetypeId],
  );

  const handleCareerModeChange = (nextMode: CareerCreationMode) => {
    setCareerMode(nextMode);
    if (nextMode === 'STANDARD') {
      setOverdriveEnabled(false);
      setAttributes(
        (prev) =>
          enforceStandardBuildCaps({ ...buildInput, attributes: prev }, 'STANDARD').attributes,
      );
    }
  };

  const handlePositionChange = (nextPos: Position) => {
    const spec = POSITIONS.find((p) => p.pos === nextPos)!;
    const nextHeight = customPhysicals.height ? heightInches : spec.defaultHeight;
    const nextWeight = customPhysicals.weight ? weightLbs : spec.defaultWeight;
    const nextWingspan = customPhysicals.wingspan
      ? Math.max(nextHeight, Math.min(nextHeight + 10, wingspanInches))
      : nextHeight + 4;
    const nextAnomaly =
      athleticAnomaly &&
      ATHLETIC_ANOMALY_PROFILES[athleticAnomaly].allowedPositions.includes(nextPos) &&
      (!ATHLETIC_ANOMALY_PROFILES[athleticAnomaly].heightRangeInches ||
        (nextHeight >= ATHLETIC_ANOMALY_PROFILES[athleticAnomaly].heightRangeInches![0] &&
          nextHeight <= ATHLETIC_ANOMALY_PROFILES[athleticAnomaly].heightRangeInches![1]))
        ? athleticAnomaly
        : null;

    setPosition(nextPos);
    setSecondaryPosition(SECONDARY_MAP[nextPos][1] ?? null);
    setHeightInches(nextHeight);
    setWeightLbs(nextWeight);
    setWingspanInches(nextWingspan);
    setAthleticAnomaly(nextAnomaly);
    const firstArch = ARCHETYPES_BY_POSITION[nextPos][0];
    setArchetypeId(firstArch.id);
    const nextAttrs = applyArchetype(nextPos, firstArch.id, 68);
    const nextReach = Math.round(nextHeight * 1.25 + (nextWingspan - nextHeight) * 0.45);
    const capped =
      careerMode === 'STANDARD'
        ? enforceStandardBuildCaps(
            {
              position: nextPos,
              heightInches: nextHeight,
              weightLbs: nextWeight,
              wingspanInches: nextWingspan,
              standingReachInches: nextReach,
              bodyFrame,
              age,
              potential: 88,
              athleticAnomaly: nextAnomaly,
              attributes: nextAttrs,
            },
            'STANDARD',
          ).attributes
        : nextAttrs;
    setAttributes(capped);
    setTendencyProfile(createDefaultTendencyProfile(nextPos, capped, firstArch.id));
  };

  const handleResetPhysicalsToPosition = () => {
    const spec = POSITIONS.find((p) => p.pos === position)!;
    setHeightInches(spec.defaultHeight);
    setWeightLbs(spec.defaultWeight);
    setWingspanInches(spec.defaultHeight + 4);
    setCustomPhysicals({ height: false, weight: false, wingspan: false });
  };

  const handleArchetypeSelect = (archId: string) => {
    setArchetypeId(archId);
    const nextAttrs = applyArchetype(position, archId, 68);
    const capped =
      careerMode === 'STANDARD'
        ? enforceStandardBuildCaps({ ...buildInput, attributes: nextAttrs }, 'STANDARD').attributes
        : nextAttrs;
    setAttributes(capped);
    setTendencyProfile(createDefaultTendencyProfile(position, capped, archId));
  };

  const handleAttrChange = (key: AttributeKey, val: number) => {
    const attrMax = isCheatMode ? maxCap : Math.min(99, buildCeilings[key]?.buildCeiling ?? 99);
    setAttributes((prev) => ({
      ...prev,
      [key]: Math.max(25, Math.min(attrMax, val)),
    }));
  };

  const handleMaxAll = () => {
    if (!isCheatMode) return;
    const maxed = { ...attributes };
    for (const k of Object.keys(maxed) as AttributeKey[]) {
      maxed[k] = maxCap;
    }
    setAttributes(maxed);
  };

  const handleResetAttrs = () => {
    const nextAttrs = applyArchetype(position, archetypeId, 68);
    setAttributes(
      careerMode === 'STANDARD'
        ? enforceStandardBuildCaps({ ...buildInput, attributes: nextAttrs }, 'STANDARD').attributes
        : nextAttrs,
    );
  };

  const handleSubmit = () => {
    if (!firstName.trim() || !lastName.trim()) {
      setValidationError('First name and last name are required.');
      setStep('identity');
      return;
    }
    setValidationError(null);
    const finalAttrs =
      careerMode === 'STANDARD'
        ? enforceStandardBuildCaps(buildInput, 'STANDARD').attributes
        : attributes;
    onComplete({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      nickname: nickname.trim(),
      jerseyNumber,
      dateOfBirth,
      age,
      nationality,
      country,
      hometown,
      stateOrRegion,
      highSchool,
      preferredHand,
      secondaryHand,
      position,
      secondaryPosition,
      heightInches,
      weightLbs,
      wingspanInches,
      standingReachInches,
      bodyFrame,
      shoeSize,
      playStyle: selectedPreset.playStyle,
      archetypeId,
      attributes: finalAttrs,
      overdriveEnabled: effectiveOverdrive,
      pathway,
      startingTeamId: startingTeamId || undefined,
      hsClassYear,
      careerMode,
      athleticAnomaly: athleticAnomaly ?? undefined,
      personalityProfile,
      tendencyProfile,
    });
  };

  const currentCat = ATTR_CATEGORIES.find((c) => c.id === activeAttrTab) ?? ATTR_CATEGORIES[0];

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-6 px-8 py-4 border-b border-white/10 bg-[#0D1017]">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Main Menu
          </button>
          <span className="text-slate-600">/</span>
          <h1 className="font-display text-xl font-bold text-white tracking-wide">
            MyPLAYER Builder · Save Slot {slotId}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 bg-[#11151E] border border-white/10 rounded p-1 overflow-x-auto">
          {[
            ['identity', '1. Mode & Identity'],
            ['archetype', '2. Position, Physicals & Archetype'],
            ['attributes', isCheatMode ? '3. Infinite Attributes' : '3. Attributes & Caps'],
            ['personality', '4. Personality & Tendencies'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`creation-step-${id}`}
              onClick={() => setStep(id as typeof step)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                step === id ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded transition-colors whitespace-nowrap"
        >
          {launchCtaLabel}
          <ArrowRight className="w-4 h-4" />
        </button>
      </header>

      <div className="max-w-7xl mx-auto w-full px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1">
        {/* Left Main Builder Canvas (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {validationError && (
            <div className="p-3 bg-rose-950/60 border border-rose-500/40 rounded text-xs text-rose-200">
              {validationError}
            </div>
          )}

          {step === 'identity' && (
            <div className="space-y-6">
              {/* CAREER INTEGRITY & CHEAT LOCK SELECTOR */}
              <div className="bg-[#11151E] border border-white/10 rounded-md p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                      Career Ruleset Lock · Persisted Permanently in Save
                    </div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Choose Standard Progression or Cheat / Sandbox Mode
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-slate-400">
                    {careerMode === 'STANDARD' ? 'DEFAULT · EARNED GROWTH' : 'UNRESTRICTED SANDBOX'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <button
                    type="button"
                    data-testid="mode-standard-btn"
                    onClick={() => handleCareerModeChange('STANDARD')}
                    className={`p-4 rounded-md border text-left transition-colors ${
                      careerMode === 'STANDARD'
                        ? 'bg-emerald-500/15 border-emerald-500 text-white'
                        : 'bg-[#090B10] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-display text-lg font-bold text-white">
                        <ShieldCheck className="w-4 h-4 text-emerald-400" />
                        Standard Mode (Recommended)
                      </span>
                      {careerMode === 'STANDARD' && (
                        <span className="text-[10px] font-mono uppercase text-emerald-400 font-bold">Active</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                      Authentic basketball career: physical build ceilings enforced, no free rating edits after creation, no Overdrive 120, and genuine draft / undrafted outcomes. Grow through drills, games, and coaching.
                    </p>
                  </button>

                  <button
                    type="button"
                    data-testid="mode-cheat-btn"
                    onClick={() => handleCareerModeChange('CHEAT_SANDBOX')}
                    className={`p-4 rounded-md border text-left transition-colors ${
                      careerMode === 'CHEAT_SANDBOX'
                        ? 'bg-amber-500/15 border-amber-500 text-white'
                        : 'bg-[#090B10] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-display text-lg font-bold text-white">
                        <InfinityIcon className="w-4 h-4 text-amber-400" />
                        Cheat / Sandbox Mode
                      </span>
                      {careerMode === 'CHEAT_SANDBOX' && (
                        <span className="text-[10px] font-mono uppercase text-amber-400 font-bold">Active</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                      Unlocks ∞ Infinite Attribute Editor, Overdrive Cap (up to 120), live Tendency sliders, and manual role overrides at any point in the career. Clearly tagged as Sandbox in save metadata.
                    </p>
                  </button>
                </div>
              </div>

              {/* GLOBAL CAREER PATHWAY PICKER */}
              <div className="bg-[#11151E] border border-amber-500/30 rounded-md p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                      Global Basketball Career Pathways
                    </div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Choose Your Starting Origin
                    </h2>
                  </div>
                  <span className="text-xs text-slate-400">
                    Seamless HS → NCAA / Overseas Pro → NBA Draft progression
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                  {(
                    [
                      ['US_HIGH_SCHOOL', 'U.S. High School', 'All 50 States + D.C.'],
                      ['US_PREP_SCHOOL', 'Prep / Academy', 'Montverde, IMG, Oak Hill'],
                      ['INTL_PRO_DEV', 'International Pro', 'EuroLeague, NBL, B.League'],
                      ['NCAA_DIRECT', 'NCAA Recruiting', '365 D1 Programs'],
                      ['NBA_SANDBOX', 'NBA Sandbox', 'Direct to 30 NBA Teams'],
                    ] as [GlobalCareerPathway, string, string][]
                  ).map(([id, label, sub]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handlePathwaySelect(id)}
                      className={`p-3 rounded-md border text-left transition-colors ${
                        pathway === id
                          ? 'bg-amber-500 text-slate-950 border-amber-500'
                          : 'bg-[#090B10] border-white/10 text-slate-200 hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-bold leading-tight">{label}</div>
                      <div
                        className={`text-[10px] mt-1 leading-snug ${
                          pathway === id ? 'text-slate-900 font-medium' : 'text-slate-400'
                        }`}
                      >
                        {sub}
                      </div>
                    </button>
                  ))}
                </div>

                {(pathway === 'US_HIGH_SCHOOL' || pathway === 'US_PREP_SCHOOL') && (
                  <div className="space-y-3 pt-3 border-t border-white/10">
                    {/* School Directory Filters */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        aria-label="Search high schools"
                        value={hsSearch}
                        onChange={(e) => setHsSearch(e.target.value)}
                        placeholder="Search school, city, league..."
                        className="bg-[#090B10] border border-white/15 rounded px-3 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
                      />
                      <select
                        aria-label="Filter high schools by state"
                        value={hsStateFilter}
                        onChange={(e) => setHsStateFilter(e.target.value)}
                        className="bg-[#090B10] border border-white/15 rounded px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="ALL">All 51 Jurisdictions ({HIGH_SCHOOL_SEEDS.length})</option>
                        {hsStateOptions.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Filter high schools by program type"
                        value={hsProgramFilter}
                        onChange={(e) => setHsProgramFilter(e.target.value)}
                        className="bg-[#090B10] border border-white/15 rounded px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="ALL">All Program Types</option>
                        <option value="Traditional State-Association">Traditional State-Association</option>
                        <option value="Regional Private League">Regional Private League</option>
                        <option value="National Prep Academy">National Prep Academy</option>
                        <option value="Independent Circuit">Independent Circuit</option>
                      </select>
                      <select
                        aria-label="Filter high schools by verification"
                        value={hsRosterFilter}
                        onChange={(e) => setHsRosterFilter(e.target.value as typeof hsRosterFilter)}
                        className="bg-[#090B10] border border-white/15 rounded px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="ALL">All Rosters &amp; Ranks</option>
                        <option value="VERIFIED">Verified 2025–26 Roster</option>
                        <option value="RANKED">Nationally Ranked (2025–26)</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="block text-xs sm:col-span-2">
                        <span className="text-slate-400">
                          {pathway === 'US_PREP_SCHOOL'
                            ? `Select Prep School / National Academy (${filteredHighSchools.length} matching)`
                            : `Select Real U.S. High School (${filteredHighSchools.length} of ${HIGH_SCHOOL_SEEDS.length})`}
                        </span>
                        <select
                          value={startingTeamId}
                          onChange={(e) => {
                            setStartingTeamId(e.target.value);
                            const found = HIGH_SCHOOL_SEEDS.find((s) => s.id === e.target.value);
                            if (found) {
                              setHighSchool(found.officialName);
                              setHometown(found.city);
                              setStateOrRegion(found.stateCode);
                            }
                          }}
                          className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-xs text-white"
                        >
                          {filteredHighSchools.map((s) => {
                            const vCount = verifiedCountBySchool[s.id] ?? 0;
                            const topRank = (HIGH_SCHOOL_EXTERNAL_RANKINGS[s.id] ?? [])[0];
                            return (
                              <option key={s.id} value={s.id}>
                                [{s.stateCode}] {s.officialName} — {s.city}
                                {topRank ? ` · #${topRank.rank} ${topRank.provider}` : ''}
                                {vCount > 0 ? ` · ${vCount} Verified` : ''}
                              </option>
                            );
                          })}
                        </select>
                      </label>
                      <label className="block text-xs">
                        <span className="text-slate-400">Starting Class Year</span>
                        <select
                          value={hsClassYear}
                          onChange={(e) => {
                            const cy = e.target.value as 'FR' | 'SO' | 'JR' | 'SR';
                            setHsClassYear(cy);
                            setAge(cy === 'FR' ? 14 : cy === 'SO' ? 15 : cy === 'JR' ? 16 : 17);
                          }}
                          className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-xs text-white"
                        >
                          <option value="FR">Freshman (9th Grade)</option>
                          <option value="SO">Sophomore (10th Grade)</option>
                          <option value="JR">Junior (11th Grade)</option>
                          <option value="SR">Senior (12th Grade)</option>
                        </select>
                      </label>
                    </div>

                    {/* Selected High School Profile Preview */}
                    {selectedHsSeed && (() => {
                      const vCount = verifiedCountBySchool[selectedHsSeed.id] ?? 0;
                      const ranks = HIGH_SCHOOL_EXTERNAL_RANKINGS[selectedHsSeed.id] ?? [];
                      const verifiedRec = HIGH_SCHOOL_VERIFIED_RECORDS[selectedHsSeed.id];
                      const pType = resolveProgramType({
                        schoolType: selectedHsSeed.schoolType,
                        conferenceOrCircuit: selectedHsSeed.conferenceOrCircuit,
                        classification: selectedHsSeed.classification,
                        programType: selectedHsSeed.programType,
                      });
                      const estOvr = Math.max(64, Math.min(93, Math.round(selectedHsSeed.prestige * 0.88 + 4)));
                      return (
                        <div className="bg-[#090B10] border border-white/10 rounded-md px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold text-white">
                              {selectedHsSeed.officialName}{' '}
                              <span className="text-slate-400 font-normal">
                                · {selectedHsSeed.city}, {selectedHsSeed.stateCode}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {pType} · {selectedHsSeed.classification} · {selectedHsSeed.conferenceOrCircuit}
                              {verifiedRec ? ` · 2025–26 Real Record: ${verifiedRec.wins}-${verifiedRec.losses}` : ''}
                            </div>
                            {ranks.length > 0 && (
                              <div className="text-[11px] text-amber-300 mt-0.5">
                                External Ranking: #{ranks[0].rank} {ranks[0].provider} ({ranks[0].season} · as of {ranks[0].asOfDate})
                              </div>
                            )}
                          </div>
                          <div className="text-right font-mono tabular-nums shrink-0">
                            <div className="text-amber-400 font-bold">
                              {estOvr} <span className="text-[10px] font-sans text-slate-400">HS Sim OVR (Est)</span>
                            </div>
                            <div className={`text-[11px] font-sans ${vCount > 0 ? 'text-emerald-400' : 'text-slate-500'}`}>
                              {vCount >= 10
                                ? `${vCount} Verified 2025–26 Players (Complete)`
                                : vCount > 0
                                ? `${vCount} Verified 2025–26 Players + Sim Depth`
                                : 'Verified School · Sim Depth Roster'}
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {(pathway === 'INTL_PRO_DEV' || pathway === 'INTL_ACADEMY') && (
                  <div className="pt-2 border-t border-white/10">
                    <label className="block text-xs">
                      <span className="text-slate-400">
                        Select Real International Pro Club (EuroLeague, ACB, NBL, B.League, CBA, BAL, NBB)
                      </span>
                      <select
                        value={startingTeamId}
                        onChange={(e) => {
                          setStartingTeamId(e.target.value);
                          const found = INTERNATIONAL_CLUB_SEEDS.find((c) => c.id === e.target.value);
                          if (found) {
                            setCountry(found.countryName);
                            setHometown(found.city);
                            setStateOrRegion(found.region);
                          }
                        }}
                        className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-xs text-white"
                      >
                        {allIntlClubs.map((c) => (
                          <option key={c.id} value={c.id}>
                            [{c.countryCode}] {c.canonicalName} — {c.city}, {c.countryName} ({c.prestige} Prestige)
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}

                {pathway === 'NBA_SANDBOX' && (
                  <div className="pt-2 border-t border-white/10">
                    <label className="block text-xs">
                      <span className="text-slate-400">Select Starting NBA Franchise (Sandbox Direct)</span>
                      <select
                        value={startingTeamId}
                        onChange={(e) => setStartingTeamId(e.target.value)}
                        className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-xs text-white"
                      >
                        {NBA_TEAM_SEEDS.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.city} {t.name} ({t.conference} · {t.division})
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
              </div>

              <div className="bg-[#11151E] border border-white/10 rounded-md p-6 space-y-4">
                <h2 className="font-display text-xl font-bold text-white">Player Identity</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="block text-xs">
                    <span className="text-slate-400">First Name</span>
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-slate-400">Last Name</span>
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-slate-400">Nickname</span>
                    <input
                      type="text"
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-slate-400">Jersey Number (0–99)</span>
                    <input
                      type="number"
                      min={0}
                      max={99}
                      value={jerseyNumber}
                      onChange={(e) => setJerseyNumber(Math.max(0, Math.min(99, Number(e.target.value) || 0)))}
                      className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-sm font-mono text-white"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-slate-400">Date of Birth</span>
                    <input
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-sm font-mono text-white"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-slate-400">Starting Age (14–22)</span>
                    <input
                      type="number"
                      min={14}
                      max={22}
                      value={age}
                      onChange={(e) => setAge(Math.max(14, Math.min(22, Number(e.target.value) || 17)))}
                      className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-sm font-mono text-white"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-slate-400">Nationality</span>
                    <input
                      type="text"
                      value={nationality}
                      onChange={(e) => setNationality(e.target.value)}
                      className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-sm text-white"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-slate-400">Country</span>
                    <input
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-sm text-white"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-slate-400">Hometown</span>
                    <input
                      type="text"
                      value={hometown}
                      onChange={(e) => setHometown(e.target.value)}
                      className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-sm text-white"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-slate-400">State / Region</span>
                    <input
                      type="text"
                      value={stateOrRegion}
                      onChange={(e) => setStateOrRegion(e.target.value)}
                      className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-sm text-white"
                    />
                  </label>
                  <label className="block text-xs sm:col-span-2">
                    <span className="text-slate-400">High School / Academy</span>
                    <input
                      type="text"
                      value={highSchool}
                      onChange={(e) => setHighSchool(e.target.value)}
                      className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-sm text-white"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-slate-400">Preferred Hand</span>
                    <select
                      value={preferredHand}
                      onChange={(e) => {
                        const h = e.target.value as HandPreference;
                        setPreferredHand(h);
                        setSecondaryHand(h === 'Right' ? 'Left' : 'Right');
                      }}
                      className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-sm text-white"
                    >
                      <option value="Right">Right</option>
                      <option value="Left">Left</option>
                    </select>
                  </label>
                  <label className="block text-xs">
                    <span className="text-slate-400">Secondary Hand</span>
                    <select
                      value={secondaryHand}
                      onChange={(e) => setSecondaryHand(e.target.value as HandPreference)}
                      className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-sm text-white"
                    >
                      <option value="Left">Left</option>
                      <option value="Right">Right</option>
                    </select>
                  </label>
                  <label className="block text-xs">
                    <span className="text-slate-400">Shoe Size (US)</span>
                    <input
                      type="number"
                      min={8}
                      max={20}
                      step={0.5}
                      value={shoeSize}
                      onChange={(e) => setShoeSize(Number(e.target.value) || 13)}
                      className="mt-1 w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-sm font-mono text-white"
                    />
                  </label>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setStep('archetype')}
                    className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded"
                  >
                    Next: Position, Physicals &amp; Archetype
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 'archetype' && (
            <div className="space-y-6">
              {/* 1. Position & Hybrid Role FIRST */}
              <div className="bg-[#11151E] border border-white/10 rounded-md p-6 space-y-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-bold text-white">Position &amp; Hybrid Role</h2>
                    <span className="text-xs text-slate-400">
                      Pick your position first — custom physical measurements stay locked when you switch.
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-2 mt-3">
                    {POSITIONS.map((p) => (
                      <button
                        key={p.pos}
                        type="button"
                        data-testid={`position-btn-${p.pos}`}
                        onClick={() => handlePositionChange(p.pos)}
                        className={`p-3 rounded border text-left transition-colors ${
                          position === p.pos
                            ? 'bg-amber-500 text-slate-950 border-amber-500'
                            : 'bg-[#090B10] border-white/10 text-slate-200 hover:border-white/25'
                        }`}
                      >
                        <div className="font-display text-xl font-extrabold leading-none">{p.pos}</div>
                        <div className={`text-[11px] mt-1 ${position === p.pos ? 'text-slate-900 font-medium' : 'text-slate-400'}`}>
                          {p.label}
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="text-slate-400">Secondary / Hybrid Position:</span>
                    {SECONDARY_MAP[position].map((sec) => (
                      <button
                        key={sec ?? 'none'}
                        type="button"
                        onClick={() => setSecondaryPosition(sec)}
                        className={`px-3 py-1 rounded border ${
                          secondaryPosition === sec
                            ? 'bg-white/15 border-amber-500 text-white font-semibold'
                            : 'bg-[#090B10] border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        {sec ? `${position}/${sec}` : 'Pure ' + position}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 2. Physical Profile AFTER Position */}
              <div className="bg-[#11151E] border border-white/10 rounded-md p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">Physical Profile ({position})</h2>
                    <span className="text-xs text-slate-400">
                      Measurements directly impact rebounding, rim protection, lateral agility, and build ceilings.
                    </span>
                  </div>
                  {(customPhysicals.height || customPhysicals.weight || customPhysicals.wingspan) && (
                    <button
                      type="button"
                      data-testid="reset-position-physicals-btn"
                      onClick={handleResetPhysicalsToPosition}
                      className="px-2.5 py-1 text-[11px] font-medium rounded border border-white/15 bg-[#090B10] text-slate-300 hover:text-white hover:border-amber-500/50 transition-colors"
                    >
                      Reset to Typical {position} Size
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-400">Height</span>
                      <span
                        data-testid="physical-height-display"
                        className="font-mono tabular-nums text-white font-semibold"
                      >
                        {formatHeight(heightInches)} ({heightInches}")
                      </span>
                    </div>
                    <input
                      type="range"
                      data-testid="physical-height-slider"
                      min={69}
                      max={90}
                      value={heightInches}
                      onChange={(e) => {
                        const h = Number(e.target.value);
                        setHeightInches(h);
                        setCustomPhysicals((prev) => ({ ...prev, height: true }));
                        setWingspanInches((prevWing) => Math.max(h, Math.min(h + 10, prevWing)));
                      }}
                      className="w-full attr-slider"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-400">Wingspan</span>
                      <span className="font-mono tabular-nums text-white font-semibold">
                        {formatHeight(wingspanInches)} ({wingspanInches}")
                      </span>
                    </div>
                    <input
                      type="range"
                      data-testid="physical-wingspan-slider"
                      min={heightInches}
                      max={heightInches + 10}
                      value={wingspanInches}
                      onChange={(e) => {
                        setWingspanInches(Number(e.target.value));
                        setCustomPhysicals((prev) => ({ ...prev, wingspan: true }));
                      }}
                      className="w-full attr-slider"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-400">Weight</span>
                      <span className="font-mono tabular-nums text-white font-semibold">{weightLbs} lbs</span>
                    </div>
                    <input
                      type="range"
                      data-testid="physical-weight-slider"
                      min={160}
                      max={310}
                      value={weightLbs}
                      onChange={(e) => {
                        setWeightLbs(Number(e.target.value));
                        setCustomPhysicals((prev) => ({ ...prev, weight: true }));
                      }}
                      className="w-full attr-slider"
                    />
                  </div>
                  <div>
                    <div className="text-xs text-slate-400 mb-1.5">Body Frame</div>
                    <div className="grid grid-cols-5 gap-1">
                      {(['Lean', 'Athletic', 'Solid', 'Broad', 'Burly'] as BodyFrame[]).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setBodyFrame(f)}
                          className={`py-1.5 text-xs rounded border transition-colors ${
                            bodyFrame === f
                              ? 'bg-amber-500 text-slate-950 border-amber-500 font-semibold'
                              : 'bg-[#090B10] text-slate-300 border-white/10 hover:border-white/25'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-white/10 text-xs font-mono tabular-nums">
                  <div>
                    <span className="text-slate-400 font-sans">Standing Reach:</span>{' '}
                    <span className="text-white font-semibold">{formatHeight(standingReachInches)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-sans">Rim Defense Mod:</span>{' '}
                    <span className={physMods.rimDefenseMod >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                      {physMods.rimDefenseMod >= 0 ? '+' : ''}
                      {physMods.rimDefenseMod.toFixed(1)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-sans">Rebounding Mod:</span>{' '}
                    <span className={physMods.reboundMod >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                      {physMods.reboundMod >= 0 ? '+' : ''}
                      {physMods.reboundMod.toFixed(1)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-sans">Perimeter Agility:</span>{' '}
                    <span className={physMods.perimeterAgilityMod >= 0 ? 'text-emerald-400' : 'text-amber-300'}>
                      {physMods.perimeterAgilityMod >= 0 ? '+' : ''}
                      {physMods.perimeterAgilityMod.toFixed(1)}
                    </span>
                  </div>
                </div>

                {/* Athletic Anomaly & Physical Build Ceiling Preview */}
                <div className="pt-4 border-t border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-white">
                        Optional Rare Athletic Anomaly ({eligibleAnomalies.length} eligible for {position} · {formatHeight(heightInches)})
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Anomalies raise specific ceilings while imposing realistic physical trade-offs.
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAthleticAnomaly(null)}
                      className={`p-3 rounded border text-left text-xs transition-colors ${
                        athleticAnomaly === null
                          ? 'bg-amber-500/15 border-amber-500 text-white'
                          : 'bg-[#090B10] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="font-semibold">Standard Natural Build (No Anomaly)</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">Balanced physical caps directly tied to height, wingspan, and frame.</div>
                    </button>
                    {eligibleAnomalies.map((an) => (
                      <button
                        key={an.id}
                        type="button"
                        onClick={() => setAthleticAnomaly(an.id)}
                        className={`p-3 rounded border text-left text-xs transition-colors ${
                          athleticAnomaly === an.id
                            ? 'bg-amber-500/15 border-amber-500 text-white'
                            : 'bg-[#090B10] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 font-semibold">
                          <span>{an.name}</span>
                          <span className="text-[10px] font-mono text-amber-400">{an.rarity}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">{an.tagline}</div>
                      </button>
                    ))}
                  </div>

                  {/* Build Trade-Off Summary */}
                  <div className="bg-[#090B10] border border-white/10 rounded p-3 space-y-1 text-xs">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                      Live Physical Build Ceiling &amp; Trade-Off Assessment
                    </div>
                    {buildTradeoffs.map((line, i) => (
                      <div key={i} className="text-slate-300 text-[11px]">• {line}</div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 3. Starting Archetype */}
              <div className="bg-[#11151E] border border-white/10 rounded-md p-6 space-y-5">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-display text-xl font-bold text-white">Starting Archetype ({position})</h3>
                    <span className="text-xs text-slate-400">
                      Your archetype evolves organically as you upgrade attributes.
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {ARCHETYPES_BY_POSITION[position].map((arch) => {
                      const active = arch.id === archetypeId;
                      return (
                        <button
                          key={arch.id}
                          type="button"
                          onClick={() => handleArchetypeSelect(arch.id)}
                          className={`p-4 rounded-md border text-left transition-colors ${
                            active
                              ? 'bg-amber-500/10 border-amber-500 text-white'
                              : 'bg-[#090B10] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-display text-lg font-bold text-white">{arch.name}</span>
                            <span className="text-[11px] text-amber-400">{arch.playStyle}</span>
                          </div>
                          <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{arch.summary}</p>
                          <div className="text-[11px] text-slate-500 mt-2">
                            NBA Comps: {arch.nbaComparisons.join(' · ')}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep('identity')}
                    className="px-4 py-2 text-xs text-slate-300 border border-white/15 rounded hover:bg-white/5"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('attributes')}
                    className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded"
                  >
                    {isCheatMode ? 'Next: Infinite Attribute Builder' : 'Next: Attributes & Ceilings'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 'attributes' && (
            <div className="bg-[#11151E] border border-white/10 rounded-md p-6 space-y-5">
              {/* Attributes Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
                <div>
                  <div className="flex items-center gap-2 text-amber-400 font-display text-2xl font-extrabold tracking-wide">
                    {isCheatMode ? (
                      <>
                        <InfinityIcon className="w-6 h-6" />
                        <span>INFINITE ATTRIBUTE POINTS (SANDBOX)</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-5 h-5 text-emerald-400" />
                        <span className="text-white">PROSPECT ATTRIBUTES &amp; BUILD CEILINGS</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {isCheatMode
                      ? 'Cheat / Sandbox Mode active — adjust any of the 48 attributes freely with optional Overdrive 120.'
                      : 'Standard Mode active — every attribute is bounded by your physical build ceiling and locks after creation so progression is earned through training & games.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isCheatMode && (
                    <>
                      <label className="flex items-center gap-2 text-xs text-slate-300 bg-[#090B10] border border-white/10 rounded px-3 py-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={overdriveEnabled}
                          onChange={(e) => {
                            const en = e.target.checked;
                            setOverdriveEnabled(en);
                            if (!en) {
                              setAttributes((prev) => {
                                const next = { ...prev };
                                for (const k of Object.keys(next) as AttributeKey[]) {
                                  next[k] = Math.min(99, next[k]);
                                }
                                return next;
                              });
                            }
                          }}
                          className="accent-amber-500"
                        />
                        Overdrive Cap (120)
                      </label>
                      <button
                        type="button"
                        onClick={handleMaxAll}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-semibold rounded"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Max All ({maxCap})
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleResetAttrs}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#090B10] hover:bg-white/5 border border-white/15 text-slate-300 text-xs rounded"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Baseline
                  </button>
                </div>
              </div>

              {/* 7 Category Tabs */}
              <div className="flex flex-wrap gap-1.5">
                {ATTR_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveAttrTab(cat.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                      activeAttrTab === cat.id
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'bg-[#090B10] text-slate-400 hover:text-white border border-white/10'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Attribute Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {currentCat.attrs.map(([key, label]) => {
                  const val = attributes[key];
                  const isKeyPosDriver = topWeights.some((w) => w.key === key);
                  const capEntry = buildCeilings[key];
                  const attrMax = isCheatMode ? maxCap : Math.min(99, capEntry?.buildCeiling ?? 99);
                  return (
                    <div key={key} className="bg-[#090B10] border border-white/10 rounded p-3">
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="text-slate-200 font-medium">
                          {label}
                          {isKeyPosDriver && (
                            <span className="ml-1.5 text-[10px] text-amber-400">Key {position}</span>
                          )}
                          {!isCheatMode && capEntry && (
                            <span className="ml-1.5 text-[10px] font-mono text-slate-400">
                              Cap {capEntry.buildCeiling}
                            </span>
                          )}
                        </span>
                        <div className="flex items-center gap-1.5 font-mono tabular-nums">
                          <button
                            type="button"
                            onClick={() => handleAttrChange(key, val - 1)}
                            aria-label={`Decrease ${label}`}
                            className="w-5 h-5 rounded bg-white/5 hover:bg-white/15 text-slate-300"
                          >
                            -
                          </button>
                          <span
                            className={`w-8 text-center font-bold ${
                              val >= 99
                                ? 'text-purple-300'
                                : val >= 90
                                ? 'text-amber-400'
                                : val >= 80
                                ? 'text-emerald-400'
                                : 'text-white'
                            }`}
                          >
                            {val}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAttrChange(key, val + 1)}
                            aria-label={`Increase ${label}`}
                            className="w-5 h-5 rounded bg-white/5 hover:bg-white/15 text-slate-300"
                          >
                            +
                          </button>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={25}
                        max={attrMax}
                        value={Math.min(val, attrMax)}
                        aria-label={label}
                        onChange={(e) => handleAttrChange(key, Number(e.target.value))}
                        className="w-full attr-slider"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep('archetype')}
                  className="px-4 py-2 text-xs text-slate-300 border border-white/15 rounded hover:bg-white/5"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep('personality')}
                  className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded"
                >
                  Next: Personality &amp; Tendencies
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 'personality' && (
            <div className="space-y-6" data-testid="creation-personality-step">
              {/* 16-Dimension Personality */}
              <div className="bg-[#11151E] border border-white/10 rounded-md p-6 space-y-5">
                <div>
                  <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-wider">
                    <Brain className="w-4 h-4" />
                    16-Dimension Player Personality
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                    Define Temperament, Habits &amp; Locker-Room Style
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Influences training adherence, coaching alignment, interviews, role friction, and late-game composure.
                  </p>
                </div>

                {/* Presets */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {PERSONALITY_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setSelectedPersonalityPreset(preset.id);
                        setPersonalityProfile({ ...preset.profile });
                      }}
                      className={`p-3 rounded border text-left text-xs transition-colors ${
                        selectedPersonalityPreset === preset.id
                          ? 'bg-amber-500/15 border-amber-500 text-white'
                          : 'bg-[#090B10] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="font-bold text-white">{preset.label}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">{preset.summary}</div>
                    </button>
                  ))}
                </div>

                {/* 16 Sliders */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {PERSONALITY_TRAIT_META.map((meta) => (
                    <div key={meta.key} className="bg-[#090B10] border border-white/10 rounded p-3 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-200">{meta.label}</span>
                        <span className="font-mono tabular-nums font-bold text-amber-400">
                          {personalityProfile[meta.key]}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={25}
                        max={98}
                        value={personalityProfile[meta.key]}
                        aria-label={meta.label}
                        onChange={(e) => {
                          setSelectedPersonalityPreset('custom');
                          setPersonalityProfile((prev) => ({
                            ...prev,
                            [meta.key]: Number(e.target.value),
                          }));
                        }}
                        className="w-full attr-slider"
                      />
                      <div className="flex justify-between text-[10px] text-slate-500">
                        <span>{meta.lowLabel}</span>
                        <span>{meta.highLabel}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Contextual Preview */}
                <div className="bg-[#090B10] border border-white/10 rounded p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="text-emerald-400 font-semibold text-[11px] uppercase">Locker-Room &amp; Coaching Fit</div>
                    <p className="text-slate-300 mt-1">{personalityPreview.lockerRoomStyle}</p>
                    <p className="text-slate-400 mt-1">{personalityPreview.preferredCoachingEnvironment}</p>
                  </div>
                  <div>
                    <div className="text-amber-400 font-semibold text-[11px] uppercase">Training &amp; Role Dynamics</div>
                    <p className="text-slate-300 mt-1">{personalityPreview.trainingStrengths}</p>
                    <p className="text-slate-400 mt-1">{personalityPreview.potentialChallenges}</p>
                  </div>
                </div>
              </div>

              {/* Tendencies 2.0 Starting Habits */}
              <div className="bg-[#11151E] border border-white/10 rounded-md p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-wider">
                      <Sliders className="w-4 h-4" />
                      Tendencies 2.0 · On-Court Decision Style
                    </div>
                    <h3 className="font-display text-xl font-bold text-white mt-0.5">
                      Customize Starting Possession Tendencies
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setTendencyProfile(createDefaultTendencyProfile(position, attributes, archetypeId))
                    }
                    className="px-3 py-1.5 rounded bg-[#090B10] border border-white/15 text-xs text-slate-300 hover:text-white"
                  >
                    Sync to Archetype
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {TENDENCY_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveTendencyCat(cat.id)}
                      className={`px-3 py-1.5 rounded text-xs font-semibold ${
                        activeTendencyCat === cat.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#090B10] border border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(TENDENCY_CATEGORIES.find((c) => c.id === activeTendencyCat) ?? TENDENCY_CATEGORIES[0]).sliders.map(
                    (spec) => (
                      <div key={spec.key} className="bg-[#090B10] border border-white/10 rounded p-3 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-200">{spec.label}</span>
                          <span className="font-mono tabular-nums font-bold text-amber-400">
                            {tendencyProfile[spec.key]}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={tendencyProfile[spec.key]}
                          aria-label={spec.label}
                          onChange={(e) =>
                            setTendencyProfile((prev) => ({
                              ...prev,
                              [spec.key as TendencyKey]: Number(e.target.value),
                            }))
                          }
                          className="w-full attr-slider"
                        />
                      </div>
                    ),
                  )}
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep('attributes')}
                    className="px-4 py-2 text-xs text-slate-300 border border-white/15 rounded hover:bg-white/5"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    data-testid="creation-finalize-btn"
                    onClick={handleSubmit}
                    className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded"
                  >
                    Finalize Player &amp; {launchCtaLabel}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Live Scouting & OVR Summary Card (4 cols) */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-[#11151E] border border-white/10 rounded-md p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-white/10 pb-4">
              <div>
                <div className="text-xs text-amber-400 font-medium">
                  {position}
                  {secondaryPosition ? `/${secondaryPosition}` : ''} · #{jerseyNumber}
                </div>
                <div className="font-display text-3xl font-extrabold text-white leading-tight mt-0.5">
                  {firstName || 'First'} {lastName || 'Last'}
                </div>
                {nickname && <div className="text-xs text-slate-400">"{nickname}"</div>}
              </div>
              <div className="text-right">
                <div className="font-mono tabular-nums text-4xl font-extrabold text-amber-400 leading-none">
                  {overall}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">{position}-Weighted OVR</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-slate-400">Dynamic Archetype</div>
                <div className="text-white font-semibold mt-0.5">{dynamicArchetype}</div>
              </div>
              <div>
                <div className="text-slate-400">Career Ruleset</div>
                <div className={`font-mono font-bold mt-0.5 ${isCheatMode ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {isCheatMode ? 'SANDBOX / CHEATS' : 'STANDARD · EARNED'}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Measurables</div>
                <div className="text-white font-mono tabular-nums mt-0.5">
                  {formatHeight(heightInches)} · {weightLbs} lbs · {formatHeight(wingspanInches)} WS
                </div>
              </div>
              <div>
                <div className="text-slate-400">Hometown</div>
                <div className="text-white mt-0.5 truncate">
                  {hometown}, {stateOrRegion}
                </div>
              </div>
            </div>

            <div className="border-t border-white/10 pt-4">
              <div className="text-xs font-semibold text-slate-200 mb-2">
                Unlocked Badges ({badges.length})
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                {badges.slice(0, 14).map((b) => {
                  const def = BADGE_DEFINITIONS.find((d) => d.id === b.badgeId);
                  if (!def) return null;
                  return (
                    <span
                      key={b.badgeId}
                      className="text-[11px] px-2 py-0.5 rounded bg-[#090B10] border border-white/10 text-slate-200"
                    >
                      {def.name} ·{' '}
                      <span
                        className={
                          b.tier === 'Hall of Fame'
                            ? 'text-purple-300 font-semibold'
                            : b.tier === 'Gold'
                            ? 'text-amber-400 font-semibold'
                            : 'text-slate-400'
                        }
                      >
                        {b.tier === 'Hall of Fame' ? 'HOF' : b.tier}
                      </span>
                    </span>
                  );
                })}
                {badges.length === 0 && (
                  <span className="text-xs text-slate-500">Upgrade attributes to unlock badges.</span>
                )}
              </div>
            </div>

            <div className="border-t border-white/10 pt-4">
              <div className="text-xs font-semibold text-slate-200 mb-1.5">
                Top {position} OVR Drivers
              </div>
              <div className="text-xs text-slate-400 leading-relaxed">
                {topWeights
                  .map((w) =>
                    w.key
                      .replace(/([A-Z])/g, ' $1')
                      .replace(/^./, (c) => c.toUpperCase()),
                  )
                  .join(' · ')}
              </div>
            </div>

            <div className="border-t border-white/10 pt-4">
              <div className="text-xs font-semibold text-slate-200 mb-1">Shades Of (NBA Comps)</div>
              <div className="text-xs text-amber-300">{selectedPreset.nbaComparisons.join(' · ')}</div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
