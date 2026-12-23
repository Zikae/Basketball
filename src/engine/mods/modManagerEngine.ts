import {
  ContentPackPayload,
  CustomTeamDesign,
  InstalledContentPack,
  ModConflictItem,
  UniversePlayer,
} from '../../types/universe';
import { createCustomTeamDesign } from '../studio/creationStudioEngine';

const MAX_PACK_BYTES = 2 * 1024 * 1024; // 2 MB strict safety limit
const FORBIDDEN_KEYS = new Set([
  'script',
  'scripts',
  'eval',
  'function',
  'code',
  'onclick',
  'onload',
  'onerror',
  '__proto__',
  'constructor',
  'prototype',
]);

function computeSimpleChecksum(str: string): string {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `sha_sim_${(h >>> 0).toString(16).padStart(8, '0')}`;
}

export function sanitizeModText(input: string): string {
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim();
}

function scanForUnsafeFields(obj: unknown, path = 'root'): string[] {
  const issues: string[] = [];
  if (obj === null || obj === undefined) return issues;
  if (typeof obj === 'string') {
    if (/<script/i.test(obj) || /javascript:/i.test(obj) || /data:text\/html/i.test(obj)) {
      issues.push(`Unsafe executable string detected at ${path}.`);
    }
    return issues;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => issues.push(...scanForUnsafeFields(item, `${path}[${idx}]`)));
    return issues;
  }
  if (typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(k.toLowerCase())) {
        issues.push(`Forbidden executable or prototype key "${k}" at ${path}.`);
      } else {
        issues.push(...scanForUnsafeFields(v, `${path}.${k}`));
      }
    }
  }
  return issues;
}

export function validateContentPackJson(rawJson: string): {
  valid: boolean;
  installedPack?: InstalledContentPack;
  errors: string[];
} {
  const errors: string[] = [];
  if (!rawJson || !rawJson.trim()) {
    return { valid: false, errors: ['Content pack JSON is empty.'] };
  }
  if (rawJson.length > MAX_PACK_BYTES) {
    return { valid: false, errors: ['Content pack exceeds 2 MB maximum safe browser payload size.'] };
  }

  let parsed: ContentPackPayload;
  try {
    parsed = JSON.parse(rawJson) as ContentPackPayload;
  } catch (err) {
    return {
      valid: false,
      errors: [`Malformed JSON: ${err instanceof Error ? err.message : 'parse error'}`],
    };
  }

  const securityIssues = scanForUnsafeFields(parsed);
  if (securityIssues.length > 0) {
    return { valid: false, errors: securityIssues };
  }

  const m = parsed.manifest;
  if (!m || typeof m !== 'object') {
    errors.push('Missing manifest object.');
  } else {
    if (!m.packId || typeof m.packId !== 'string') errors.push('manifest.packId is required.');
    if (!m.name || typeof m.name !== 'string') errors.push('manifest.name is required.');
    if (!m.version || typeof m.version !== 'string') errors.push('manifest.version is required.');
    if (!m.supportedGameVersion || typeof m.supportedGameVersion !== 'string') {
      errors.push('manifest.supportedGameVersion is required.');
    }
    if (!Array.isArray(m.categories) || m.categories.length === 0) {
      errors.push('manifest.categories must contain at least one category.');
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  // Sanitize display text & enforce mod_provided provenance on added entities
  const sanitizedPack: ContentPackPayload = {
    ...parsed,
    manifest: {
      ...parsed.manifest,
      packId: sanitizeModText(parsed.manifest.packId),
      name: sanitizeModText(parsed.manifest.name),
      author: sanitizeModText(parsed.manifest.author || 'Community Creator'),
      description: sanitizeModText(parsed.manifest.description || ''),
      priority: Number.isFinite(parsed.manifest.priority) ? parsed.manifest.priority : 10,
      dependencies: Array.isArray(parsed.manifest.dependencies) ? parsed.manifest.dependencies : [],
      createdAt: parsed.manifest.createdAt || new Date().toISOString(),
    },
    customTeams: parsed.customTeams?.map((t) => ({
      ...t,
      fullName: sanitizeModText(t.fullName),
      provenanceClass: 'mod_provided',
    })),
    customPlayers: parsed.customPlayers?.map((p) => ({
      ...p,
      firstName: sanitizeModText(p.firstName),
      lastName: sanitizeModText(p.lastName),
      provenanceClass: 'mod_provided',
    })),
  };

  const notes: string[] = [];
  if (sanitizedPack.customTeams?.length) notes.push(`Adds ${sanitizedPack.customTeams.length} custom team(s).`);
  if (sanitizedPack.customPlayers?.length) notes.push(`Adds ${sanitizedPack.customPlayers.length} custom player(s).`);
  if (sanitizedPack.playerRatingOverrides && Object.keys(sanitizedPack.playerRatingOverrides).length) {
    notes.push(`Overrides ${Object.keys(sanitizedPack.playerRatingOverrides).length} player rating record(s).`);
  }
  if (sanitizedPack.teamNameOverrides && Object.keys(sanitizedPack.teamNameOverrides).length) {
    notes.push(`Overrides ${Object.keys(sanitizedPack.teamNameOverrides).length} team identity record(s).`);
  }

  return {
    valid: true,
    errors: [],
    installedPack: {
      pack: sanitizedPack,
      enabled: true,
      installedAt: new Date().toISOString(),
      checksum: computeSimpleChecksum(rawJson),
      validationStatus: notes.length > 0 ? 'VALID' : 'WARNING',
      validationNotes: notes.length > 0 ? notes : ['Valid manifest with no active entity overrides.'],
    },
  };
}

export function detectModConflicts(
  packs: InstalledContentPack[],
  resolutionOverrides: Record<string, ModConflictItem['resolution']> = {},
): ModConflictItem[] {
  const enabled = packs.filter((p) => p.enabled).sort((a, b) => b.pack.manifest.priority - a.pack.manifest.priority);
  const playerMap = new Map<string, string[]>();
  const teamMap = new Map<string, string[]>();

  for (const item of enabled) {
    const pid = item.pack.manifest.packId;
    for (const playerId of Object.keys(item.pack.playerRatingOverrides ?? {})) {
      const list = playerMap.get(playerId) ?? [];
      list.push(pid);
      playerMap.set(playerId, list);
    }
    for (const teamId of Object.keys(item.pack.teamNameOverrides ?? {})) {
      const list = teamMap.get(teamId) ?? [];
      list.push(pid);
      teamMap.set(teamId, list);
    }
  }

  const conflicts: ModConflictItem[] = [];
  for (const [targetId, packIds] of playerMap.entries()) {
    if (packIds.length > 1) {
      conflicts.push({
        targetType: 'PLAYER',
        targetId,
        packIds,
        winningPackId: packIds[0],
        resolution: resolutionOverrides[`PLAYER:${targetId}`] ?? 'HIGHER_PRIORITY',
      });
    }
  }
  for (const [targetId, packIds] of teamMap.entries()) {
    if (packIds.length > 1) {
      conflicts.push({
        targetType: 'TEAM',
        targetId,
        packIds,
        winningPackId: packIds[0],
        resolution: resolutionOverrides[`TEAM:${targetId}`] ?? 'HIGHER_PRIORITY',
      });
    }
  }
  return conflicts;
}

/**
 * Non-destructively applies enabled content packs onto a cloned base map.
 * Disabling or uninstalling a mod leaves base game records completely untouched!
 */
export function applyActiveModsOverlay(
  basePlayers: Record<string, UniversePlayer>,
  baseCustomTeams: CustomTeamDesign[],
  packs: InstalledContentPack[],
  resolutionOverrides: Record<string, ModConflictItem['resolution']> = {},
): {
  players: Record<string, UniversePlayer>;
  customTeams: CustomTeamDesign[];
  appliedCount: number;
} {
  const players: Record<string, UniversePlayer> = {};
  for (const [k, v] of Object.entries(basePlayers)) {
    players[k] = { ...v, attributes: { ...v.attributes } };
  }
  const customTeams = baseCustomTeams.map((t) => ({ ...t }));

  // Sort ascending priority so higher-priority packs cleanly win on overwrite
  const enabled = packs.filter((p) => p.enabled).sort((a, b) => a.pack.manifest.priority - b.pack.manifest.priority);
  let appliedCount = 0;

  for (const item of enabled) {
    const p = item.pack;
    if (p.customTeams?.length) {
      for (const ct of p.customTeams) {
        if (!customTeams.some((x) => x.id === ct.id)) {
          customTeams.push({ ...ct, provenanceClass: 'mod_provided' });
          appliedCount++;
        }
      }
    }
    if (p.customPlayers?.length) {
      for (const cp of p.customPlayers) {
        players[cp.id] = { ...cp, provenanceClass: 'mod_provided' };
        appliedCount++;
      }
    }
    if (p.playerRatingOverrides) {
      for (const [targetId, ov] of Object.entries(p.playerRatingOverrides)) {
        const resMode = resolutionOverrides[`PLAYER:${targetId}`] ?? 'HIGHER_PRIORITY';
        if (resMode === 'KEEP_BASE') continue;
        const target = players[targetId];
        if (!target) continue;
        players[targetId] = {
          ...target,
          overall: ov.overall ?? target.overall,
          teamId: ov.teamId ?? target.teamId,
          attributes: ov.attributes ? { ...target.attributes, ...ov.attributes } : target.attributes,
          provenanceClass: 'mod_provided',
        };
        appliedCount++;
      }
    }
  }

  return { players, customTeams, appliedCount };
}

export function createSampleContentPack(variant: 'EXPANSION' | 'BALANCE'): ContentPackPayload {
  if (variant === 'EXPANSION') {
    const { team, players } = createCustomTeamDesign({
      id: 'mod_team_mexico_city_aztecs',
      city: 'Mexico City',
      name: 'Capitanes Pro',
      abbr: 'MEX',
      conference: 'Americas Expansion',
      primaryColor: '#006847',
      secondaryColor: '#FFFFFF',
      accentColor: '#CE1126',
      arenaName: 'Arena CDMX',
      baseOvr: 83,
    });
    return {
      manifest: {
        packId: 'mod_americas_expansion_v1',
        name: 'Americas Expansion Franchise Pack',
        author: 'Court Legacy Mod Kit',
        version: '1.0.0',
        supportedGameVersion: '5.0',
        description: 'Adds the Mexico City Capitanes Pro expansion franchise with custom branding, SVG crest, arena, and 10-player roster.',
        categories: ['TEAM_BRANDING', 'ROSTER_PACK'],
        dependencies: [],
        priority: 20,
        createdAt: new Date().toISOString(),
      },
      customTeams: [{ ...team, provenanceClass: 'mod_provided' }],
      customPlayers: players.map((pl) => ({ ...pl, provenanceClass: 'mod_provided' })),
    };
  }

  return {
    manifest: {
      packId: 'mod_wnba_star_boost_v1',
      name: 'WNBA Superteam Showcase Ratings Pack',
      author: 'Court Legacy Mod Kit',
      version: '1.0.0',
      supportedGameVersion: '5.0',
      description: 'Sample non-destructive rating override pack that elevates rising WNBA stars Caitlin Clark & Paige Bueckers for exhibition testing.',
      categories: ['ROSTER_PACK'],
      dependencies: [],
      priority: 30,
      createdAt: new Date().toISOString(),
    },
    playerRatingOverrides: {
      wnba_ind_p_1: { overall: 97 },
      wnba_dal_p_2: { overall: 93 },
    },
  };
}

export function exportContentPackJson(pack: ContentPackPayload): string {
  return JSON.stringify(pack, null, 2);
}
