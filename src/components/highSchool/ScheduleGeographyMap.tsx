import React, { useMemo, useState } from 'react';
import { HighSchoolScheduleReason, HighSchoolTeam, ScheduledGame } from '../../types/basketball';
import {
  areStatesAdjacent,
  estimateTravelMilesBetweenSchools,
  getSchoolCoordinates,
  projectUSCoordinateToSvg,
} from '../../engine/highSchool/schoolGeographyService';
import { getSchoolScheduleGeographySummary } from '../../engine/highSchool/highSchoolScheduleEngine';

interface ScheduleGeographyMapProps {
  school: HighSchoolTeam;
  schools: Record<string, HighSchoolTeam>;
  schedule: ScheduledGame[];
  onSelectOpponent?: (schoolId: string) => void;
}

type TravelCategory = 'district' | 'same_state' | 'bordering' | 'showcase';

interface MappedGameNode {
  game: ScheduledGame;
  opponent: HighSchoolTeam;
  isHome: boolean;
  travelMiles: number;
  category: TravelCategory;
  reasonLabel: string;
  x: number;
  y: number;
  inset: 'mainland' | 'AK' | 'HI';
}

const CATEGORY_META: Record<
  TravelCategory,
  { label: string; stroke: string; fill: string; textClass: string }
> = {
  district: {
    label: 'District / League',
    stroke: '#10B981',
    fill: '#10B981',
    textClass: 'text-emerald-400',
  },
  same_state: {
    label: 'Same State',
    stroke: '#38BDF8',
    fill: '#38BDF8',
    textClass: 'text-sky-400',
  },
  bordering: {
    label: 'Bordering State',
    stroke: '#F59E0B',
    fill: '#F59E0B',
    textClass: 'text-amber-400',
  },
  showcase: {
    label: 'Showcase / Prep Circuit',
    stroke: '#F43F5E',
    fill: '#F43F5E',
    textClass: 'text-rose-400',
  },
};

export function formatScheduleReasonLabel(reason?: HighSchoolScheduleReason): string {
  switch (reason) {
    case 'DISTRICT_LEAGUE':
      return 'District / League';
    case 'SAME_CLASSIFICATION':
      return 'Same-Class In-State';
    case 'IN_STATE_LOCAL':
      return 'In-State Local';
    case 'BORDER_STATE_REGIONAL':
      return 'Bordering Regional';
    case 'NATIONAL_PREP_CIRCUIT':
      return 'National Prep Circuit';
    case 'HOLIDAY_TOURNAMENT':
      return 'Holiday Tournament';
    case 'NATIONAL_SHOWCASE':
      return 'National Showcase';
    case 'VERIFIED_RIVALRY':
      return 'Verified Rivalry';
    case 'STATE_PLAYOFF':
      return 'State Playoff';
    default:
      return 'Scheduled';
  }
}

// Clean, lightweight stylized contiguous US silhouette mapped to the 960x540 projection
const CONTIGUOUS_US_PATH =
  'M 95,48 L 165,42 L 265,45 L 385,46 L 495,52 L 560,78 L 620,108 L 685,126 L 745,105 L 810,92 L 858,64 L 892,86 L 872,148 L 832,196 L 798,255 L 774,312 L 738,376 L 748,448 L 722,468 L 696,418 L 664,386 L 605,392 L 552,410 L 502,422 L 478,464 L 444,458 L 412,418 L 352,402 L 262,382 L 178,358 L 122,312 L 96,238 L 76,158 Z';

const ALASKA_SILHOUETTE_PATH =
  'M 64,450 L 92,412 L 138,408 L 162,438 L 178,478 L 162,486 L 146,466 L 116,468 L 84,484 L 58,476 Z';

const HAWAII_ISLANDS = [
  { cx: 244, cy: 446, r: 4.5 },
  { cx: 266, cy: 454, r: 6 },
  { cx: 288, cy: 465, r: 5 },
  { cx: 312, cy: 482, r: 9.5 },
];

const REGION_HINTS = [
  { label: 'NW', x: 145, y: 112 },
  { label: 'SW', x: 195, y: 295 },
  { label: 'MOUNTAIN', x: 320, y: 205 },
  { label: 'PLAINS', x: 465, y: 200 },
  { label: 'TX / SOUTH', x: 485, y: 355 },
  { label: 'MIDWEST', x: 605, y: 185 },
  { label: 'SE', x: 695, y: 315 },
  { label: 'MID-ATL', x: 785, y: 222 },
  { label: 'NE', x: 854, y: 122 },
];

export const ScheduleGeographyMap: React.FC<ScheduleGeographyMapProps> = ({
  school,
  schools,
  schedule,
  onSelectOpponent,
}) => {
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<'ALL' | TravelCategory>('ALL');

  const homeCoords = useMemo(() => getSchoolCoordinates(school), [school]);
  const homePoint = useMemo(
    () => projectUSCoordinateToSvg(homeCoords.lat, homeCoords.lng, school.stateCode),
    [homeCoords, school.stateCode],
  );

  const summary = useMemo(
    () => getSchoolScheduleGeographySummary(school.id, schedule, schools),
    [school.id, schedule, schools],
  );

  const nodes = useMemo<MappedGameNode[]>(() => {
    const teamGames = schedule
      .filter((g) => g.homeTeamId === school.id || g.awayTeamId === school.id)
      .sort((a, b) => a.day - b.day);

    return teamGames
      .map((game) => {
        const isHome = game.homeTeamId === school.id;
        const oppId = isHome ? game.awayTeamId : game.homeTeamId;
        const opponent = schools[oppId];
        if (!opponent) return null;
        const coords = getSchoolCoordinates(opponent);
        const pt = projectUSCoordinateToSvg(coords.lat, coords.lng, opponent.stateCode);
        const dist = game.travelDistanceMiles ?? estimateTravelMilesBetweenSchools(school, opponent);
        let category: TravelCategory;
        if (game.scheduleReason === 'DISTRICT_LEAGUE') {
          category = 'district';
        } else if (
          game.scheduleReason === 'NATIONAL_PREP_CIRCUIT' ||
          game.scheduleReason === 'NATIONAL_SHOWCASE' ||
          game.scheduleReason === 'HOLIDAY_TOURNAMENT' ||
          (!areStatesAdjacent(school.stateCode, opponent.stateCode) && dist > 350)
        ) {
          category = 'showcase';
        } else if (opponent.stateCode === school.stateCode) {
          category = 'same_state';
        } else {
          category = 'bordering';
        }
        return {
          game,
          opponent,
          isHome,
          travelMiles: dist,
          category,
          reasonLabel: formatScheduleReasonLabel(game.scheduleReason),
          x: pt.x,
          y: pt.y,
          inset: pt.inset,
        };
      })
      .filter((n): n is MappedGameNode => n !== null);
  }, [school, schools, schedule]);

  const filteredNodes = useMemo(
    () => (activeFilter === 'ALL' ? nodes : nodes.filter((n) => n.category === activeFilter)),
    [nodes, activeFilter],
  );

  const activeNode = useMemo(
    () =>
      filteredNodes.find((n) => n.game.id === selectedGameId) ??
      filteredNodes[0] ??
      null,
    [filteredNodes, selectedGameId],
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<TravelCategory, number> = {
      district: 0,
      same_state: 0,
      bordering: 0,
      showcase: 0,
    };
    nodes.forEach((n) => {
      counts[n.category]++;
    });
    return counts;
  }, [nodes]);

  const buildArcPath = (x1: number, y1: number, x2: number, y2: number): string => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) return `M ${x1},${y1} L ${x2},${y2}`;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 - Math.min(72, dist * 0.22);
    return `M ${x1},${y1} Q ${mx.toFixed(1)},${my.toFixed(1)} ${x2},${y2}`;
  };

  return (
    <div className="bg-[#0D1017] border border-slate-800/80 rounded-xl overflow-hidden">
      {/* Header & Legend Controls */}
      <div className="px-4 py-3 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Schedule Geography Map · {school.city}, {school.stateCode}
          </h4>
          <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
            <span className="text-emerald-400 font-medium">{summary.sameStatePct}%</span> Same-State
            <span className="mx-1.5 text-slate-600">·</span>
            <span className="text-slate-200 font-medium">{summary.districtGames}</span> District/League
            <span className="mx-1.5 text-slate-600">·</span>
            <span className="text-slate-200 font-medium">{summary.avgTravelMiles} mi</span> Avg Travel
            <span className="mx-1.5 text-slate-600">·</span>
            <span className="text-slate-200 font-medium">{summary.maxTravelMiles} mi</span> Max
            {summary.verifiedOfficialGames > 0 && (
              <>
                <span className="mx-1.5 text-slate-600">·</span>
                <span className="text-amber-400 font-medium">{summary.verifiedOfficialGames}</span> Verified 2025–26
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveFilter('ALL')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              activeFilter === 'ALL'
                ? 'bg-slate-800 border-amber-500/60 text-amber-300'
                : 'bg-[#11151E] border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            All ({nodes.length})
          </button>
          {(['district', 'same_state', 'bordering', 'showcase'] as TravelCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveFilter(cat)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeFilter === cat
                  ? 'bg-slate-800 border-slate-600 text-slate-100'
                  : 'bg-[#11151E] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: CATEGORY_META[cat].fill }}
              />
              <span>{CATEGORY_META[cat].label}</span>
              <span className="text-slate-500 tabular-nums">({categoryCounts[cat]})</span>
            </button>
          ))}
        </div>
      </div>

      {/* SVG Map Canvas */}
      <div className="relative bg-[#090B10] px-2 py-2">
        <svg
          viewBox="0 0 960 540"
          className="w-full h-auto max-h-[340px] block select-none"
          role="img"
          aria-label={`Schedule travel map for ${school.officialName}`}
        >
          {/* Subtle grid */}
          <defs>
            <pattern id="hs-map-grid" width="48" height="48" patternUnits="userSpaceOnUse">
              <path
                d="M 48 0 L 0 0 0 48"
                fill="none"
                stroke="#1E293B"
                strokeOpacity="0.22"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect x="0" y="0" width="960" height="540" fill="url(#hs-map-grid)" />

          {/* Contiguous US silhouette */}
          <path
            d={CONTIGUOUS_US_PATH}
            fill="#111827"
            stroke="#334155"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />

          {/* Subtle regional anchor hints */}
          {REGION_HINTS.map((h) => (
            <text
              key={h.label}
              x={h.x}
              y={h.y}
              fill="#334155"
              fontSize="10"
              fontWeight="600"
              letterSpacing="1.2"
              textAnchor="middle"
            >
              {h.label}
            </text>
          ))}

          {/* Alaska Inset Box */}
          <rect
            x="28"
            y="380"
            width="170"
            height="135"
            rx="8"
            fill="#0D121D"
            stroke="#334155"
            strokeWidth="1.2"
          />
          <text x="38" y="398" fill="#64748B" fontSize="10" fontWeight="700" letterSpacing="1">
            ALASKA (INSET)
          </text>
          <path
            d={ALASKA_SILHOUETTE_PATH}
            fill="#172033"
            stroke="#475569"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />

          {/* Hawaii Inset Box */}
          <rect
            x="208"
            y="410"
            width="132"
            height="105"
            rx="8"
            fill="#0D121D"
            stroke="#334155"
            strokeWidth="1.2"
          />
          <text x="218" y="427" fill="#64748B" fontSize="10" fontWeight="700" letterSpacing="1">
            HAWAII (INSET)
          </text>
          {HAWAII_ISLANDS.map((isl, idx) => (
            <circle
              key={idx}
              cx={isl.cx}
              cy={isl.cy}
              r={isl.r}
              fill="#172033"
              stroke="#475569"
              strokeWidth="1"
            />
          ))}

          {/* Travel Arcs */}
          {filteredNodes.map((node) => {
            const isSelected = activeNode?.game.id === node.game.id;
            const meta = CATEGORY_META[node.category];
            const crossInset = node.inset !== homePoint.inset;
            return (
              <path
                key={`arc_${node.game.id}`}
                d={buildArcPath(homePoint.x, homePoint.y, node.x, node.y)}
                fill="none"
                stroke={meta.stroke}
                strokeWidth={isSelected ? 2.6 : 1.4}
                strokeOpacity={isSelected ? 0.95 : 0.45}
                strokeDasharray={crossInset || node.category === 'showcase' ? '5 4' : undefined}
              />
            );
          })}

          {/* Opponent Pins */}
          {filteredNodes.map((node) => {
            const isSelected = activeNode?.game.id === node.game.id;
            const meta = CATEGORY_META[node.category];
            return (
              <g
                key={`pin_${node.game.id}`}
                onClick={() => setSelectedGameId(node.game.id)}
                onMouseEnter={() => setSelectedGameId(node.game.id)}
                className="cursor-pointer"
              >
                {isSelected && (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={10}
                    fill={meta.fill}
                    fillOpacity="0.22"
                    stroke={meta.stroke}
                    strokeWidth="1.2"
                  />
                )}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={isSelected ? 5.2 : 3.8}
                  fill={meta.fill}
                  stroke="#090B10"
                  strokeWidth="1.2"
                />
              </g>
            );
          })}

          {/* Home School Pin (Amber Diamond) */}
          <g>
            <circle
              cx={homePoint.x}
              cy={homePoint.y}
              r={12}
              fill="#F59E0B"
              fillOpacity="0.2"
            />
            <polygon
              points={`${homePoint.x},${homePoint.y - 7.5} ${homePoint.x + 7.5},${homePoint.y} ${homePoint.x},${homePoint.y + 7.5} ${homePoint.x - 7.5},${homePoint.y}`}
              fill="#F59E0B"
              stroke="#090B10"
              strokeWidth="1.6"
            />
            <text
              x={homePoint.x}
              y={homePoint.y - 12}
              fill="#FDE68A"
              fontSize="10"
              fontWeight="700"
              textAnchor="middle"
            >
              {school.abbr}
            </text>
          </g>
        </svg>
      </div>

      {/* Active Matchup Detail Strip */}
      {activeNode ? (
        <div className="px-4 py-3 border-t border-slate-800/80 bg-[#11151E] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-100">
                Day {activeNode.game.day} · {activeNode.game.neutralSite ? 'Neutral vs' : activeNode.isHome ? 'Home vs' : 'Away @'}{' '}
                {activeNode.opponent.commonName}
              </span>
              <span className="text-slate-400">
                ({activeNode.opponent.city}, {activeNode.opponent.stateCode})
              </span>
              <span className={`font-medium ${CATEGORY_META[activeNode.category].textClass}`}>
                · {activeNode.reasonLabel}
              </span>
              {activeNode.game.eventName && (
                <span className="text-amber-300 font-medium">· {activeNode.game.eventName}</span>
              )}
            </div>
            <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
              Distance: <span className="text-slate-200 font-medium">{activeNode.travelMiles} mi</span>
              <span className="mx-1.5 text-slate-600">·</span>
              Source:{' '}
              <span className="text-slate-300">
                {activeNode.game.scheduleSource === 'verified_official'
                  ? 'Verified 2025–26 Matchup'
                  : 'Geo-Validated Schedule'}
              </span>
              <span className="mx-1.5 text-slate-600">·</span>
              Opponent Type: <span className="text-slate-300">{activeNode.opponent.programType ?? 'Traditional'}</span>
            </div>
          </div>

          {onSelectOpponent && (
            <button
              type="button"
              onClick={() => onSelectOpponent(activeNode.opponent.id)}
              className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-700 bg-slate-800/80 text-slate-200 hover:border-amber-500/60 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0"
            >
              Inspect {activeNode.opponent.abbr}
            </button>
          )}
        </div>
      ) : (
        <div className="px-4 py-3 border-t border-slate-800/80 text-xs text-slate-500">
          No scheduled matchups match the selected travel filter.
        </div>
      )}
    </div>
  );
};
