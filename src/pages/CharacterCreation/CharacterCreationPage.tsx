import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Infinity as InfinityIcon, RotateCcw, Sparkles } from 'lucide-react';
import {
  ARCHETYPES_BY_POSITION,
  applyArchetype,
  classifyDynamicArchetype,
} from '../../data/archetypes';
import { BADGE_DEFINITIONS, evaluateBadges } from '../../data/badges';
import {
  calculateOverallRating,
  formatHeight,
  getPhysicalModifiers,
  getTopWeightedAttributesForPosition,
} from '../../engine/ratings/overall';
import { CharacterCreationInput } from '../../engine/season-management/careerManager';
import {
  AttributeKey,
  BodyFrame,
  HandPreference,
  PlayerAttributes,
  Position,
} from '../../types/basketball';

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
  const [step, setStep] = useState<'identity' | 'archetype' | 'attributes'>('identity');
  const [firstName, setFirstName] = useState('Marcus');
  const [lastName, setLastName] = useState('Vance');
  const [nickname, setNickname] = useState('Showtime');
  const [jerseyNumber, setJerseyNumber] = useState(1);
  const [dateOfBirth, setDateOfBirth] = useState('2006-06-18');
  const [age, setAge] = useState(19);
  const [nationality, setNationality] = useState('American');
  const [country, setCountry] = useState('United States');
  const [hometown, setHometown] = useState('Chicago');
  const [stateOrRegion, setStateOrRegion] = useState('Illinois');
  const [highSchool, setHighSchool] = useState('Simeon Career Academy');
  const [preferredHand, setPreferredHand] = useState<HandPreference>('Right');
  const [secondaryHand, setSecondaryHand] = useState<HandPreference>('Left');

  const [position, setPosition] = useState<Position>('PG');
  const [secondaryPosition, setSecondaryPosition] = useState<Position | null>('SG');
  const [heightInches, setHeightInches] = useState(75);
  const [weightLbs, setWeightLbs] = useState(194);
  const [wingspanInches, setWingspanInches] = useState(79);
  const [bodyFrame, setBodyFrame] = useState<BodyFrame>('Athletic');
  const [shoeSize, setShoeSize] = useState(13);

  const [archetypeId, setArchetypeId] = useState<string>('shot_creating_playmaker');
  const [overdriveEnabled, setOverdriveEnabled] = useState(false);
  const [attributes, setAttributes] = useState<PlayerAttributes>(() =>
    applyArchetype('PG', 'shot_creating_playmaker', 68),
  );
  const [activeAttrTab, setActiveAttrTab] = useState('finishing');
  const [validationError, setValidationError] = useState<string | null>(null);

  const maxCap = overdriveEnabled ? 120 : 99;
  const standingReachInches = Math.round(heightInches * 1.25 + (wingspanInches - heightInches) * 0.45);

  const overall = useMemo(
    () => calculateOverallRating(attributes, position, overdriveEnabled),
    [attributes, position, overdriveEnabled],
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

  const handlePositionChange = (nextPos: Position) => {
    const spec = POSITIONS.find((p) => p.pos === nextPos)!;
    setPosition(nextPos);
    setSecondaryPosition(SECONDARY_MAP[nextPos][1] ?? null);
    setHeightInches(spec.defaultHeight);
    setWeightLbs(spec.defaultWeight);
    setWingspanInches(spec.defaultHeight + 4);
    const firstArch = ARCHETYPES_BY_POSITION[nextPos][0];
    setArchetypeId(firstArch.id);
    setAttributes(applyArchetype(nextPos, firstArch.id, 68));
  };

  const handleArchetypeSelect = (archId: string) => {
    setArchetypeId(archId);
    setAttributes(applyArchetype(position, archId, 68));
  };

  const handleAttrChange = (key: AttributeKey, val: number) => {
    setAttributes((prev) => ({
      ...prev,
      [key]: Math.max(25, Math.min(maxCap, val)),
    }));
  };

  const handleMaxAll = () => {
    const maxed = { ...attributes };
    for (const k of Object.keys(maxed) as AttributeKey[]) {
      maxed[k] = maxCap;
    }
    setAttributes(maxed);
  };

  const handleResetAttrs = () => {
    setAttributes(applyArchetype(position, archetypeId, 68));
  };

  const handleSubmit = () => {
    if (!firstName.trim() || !lastName.trim()) {
      setValidationError('First name and last name are required.');
      setStep('identity');
      return;
    }
    setValidationError(null);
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
      attributes,
      overdriveEnabled,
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

        <div className="flex items-center gap-2 bg-[#11151E] border border-white/10 rounded p-1">
          {[
            ['identity', '1. Identity & Physicals'],
            ['archetype', '2. Position & Archetype'],
            ['attributes', '3. Infinite Attribute Builder'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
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
          Enter College Recruiting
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
                    <span className="text-slate-400">Starting Age (18–22)</span>
                    <input
                      type="number"
                      min={18}
                      max={22}
                      value={age}
                      onChange={(e) => setAge(Math.max(18, Math.min(22, Number(e.target.value) || 19)))}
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
              </div>

              <div className="bg-[#11151E] border border-white/10 rounded-md p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold text-white">Physical Profile</h2>
                  <span className="text-xs text-slate-400">
                    Measurements directly impact rebounding, rim protection, and lateral agility.
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-400">Height</span>
                      <span className="font-mono tabular-nums text-white font-semibold">
                        {formatHeight(heightInches)} ({heightInches}")
                      </span>
                    </div>
                    <input
                      type="range"
                      min={69}
                      max={90}
                      value={heightInches}
                      onChange={(e) => {
                        const h = Number(e.target.value);
                        setHeightInches(h);
                        setWingspanInches(Math.max(h, Math.min(h + 10, wingspanInches)));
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
                      min={heightInches}
                      max={heightInches + 10}
                      value={wingspanInches}
                      onChange={(e) => setWingspanInches(Number(e.target.value))}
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
                      min={160}
                      max={310}
                      value={weightLbs}
                      onChange={(e) => setWeightLbs(Number(e.target.value))}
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

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setStep('archetype')}
                    className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded"
                  >
                    Next: Position &amp; Archetype
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 'archetype' && (
            <div className="bg-[#11151E] border border-white/10 rounded-md p-6 space-y-6">
              <div>
                <h2 className="font-display text-xl font-bold text-white">Position &amp; Hybrid Role</h2>
                <div className="grid grid-cols-5 gap-2 mt-3">
                  {POSITIONS.map((p) => (
                    <button
                      key={p.pos}
                      type="button"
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

                <div className="mt-4 flex items-center gap-3 text-xs">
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
                  Next: Infinite Attribute Builder
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 'attributes' && (
            <div className="bg-[#11151E] border border-white/10 rounded-md p-6 space-y-5">
              {/* Infinite Points Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
                <div>
                  <div className="flex items-center gap-2 text-amber-400 font-display text-2xl font-extrabold tracking-wide">
                    <InfinityIcon className="w-6 h-6" />
                    <span>ATTRIBUTE POINTS</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Unlimited sandbox progression — adjust any of the 48 attributes freely with zero cost.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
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
                  <button
                    type="button"
                    onClick={handleResetAttrs}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#090B10] hover:bg-white/5 border border-white/15 text-slate-300 text-xs rounded"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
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
                  return (
                    <div key={key} className="bg-[#090B10] border border-white/10 rounded p-3">
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="text-slate-200 font-medium">
                          {label}
                          {isKeyPosDriver && (
                            <span className="ml-1.5 text-[10px] text-amber-400">Key {position} Driver</span>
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
                        max={maxCap}
                        value={val}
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
                  onClick={handleSubmit}
                  className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded"
                >
                  Finalize Player &amp; Enter Recruiting
                  <ArrowRight className="w-4 h-4" />
                </button>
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
                <div className="text-slate-400">Upgrade Points</div>
                <div className="text-amber-400 font-mono font-bold mt-0.5">∞ ATTRIBUTE POINTS</div>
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
