import { PlayerAttributes, Position } from '../types/basketball';

export interface ArchetypePreset {
  id: string;
  name: string;
  position: Position;
  summary: string;
  playStyle: string;
  boosts: Partial<PlayerAttributes>;
  suggestedBadges: string[];
  nbaComparisons: string[];
}

export const ARCHETYPES_BY_POSITION: Record<Position, ArchetypePreset[]> = {
  PG: [
    {
      id: 'floor_general',
      name: 'Floor General',
      position: 'PG',
      summary: 'Controls tempo, dissects half-court defenses, and elevates every teammate.',
      playStyle: 'Playmaking Orchestrator',
      boosts: {
        passAccuracy: 14,
        passVision: 14,
        passingIQ: 14,
        courtVision: 14,
        ballHandle: 12,
        ballSecurity: 12,
        basketballIQ: 12,
        leadership: 12,
        threePointShot: 6,
      },
      suggestedBadges: ['dimer', 'needle_threader', 'versatile_visionary', 'unpluckable'],
      nbaComparisons: ['Tyrese Haliburton', 'Chris Paul', 'Darius Garland'],
    },
    {
      id: 'slashing_playmaker',
      name: 'Slashing Playmaker',
      position: 'PG',
      summary: 'Applies relentless rim pressure off the bounce and kicks to open shooters.',
      playStyle: 'Downhill Rim Attacker',
      boosts: {
        drivingLayup: 14,
        drivingDunk: 12,
        speedWithBall: 14,
        speed: 12,
        acceleration: 12,
        vertical: 11,
        ballHandle: 11,
        drawFoul: 10,
        passVision: 8,
      },
      suggestedBadges: ['speed_booster', 'posterizer', 'acrobat', 'bail_out'],
      nbaComparisons: ['Ja Morant', "De'Aaron Fox", 'Scoot Henderson'],
    },
    {
      id: 'shot_creating_playmaker',
      name: 'Shot-Creating Playmaker',
      position: 'PG',
      summary: 'Generates pull-up threes and mid-range jumpers while commanding double teams.',
      playStyle: 'Three-Level Lead Guard',
      boosts: {
        threePointShot: 13,
        midRangeShot: 12,
        offDribbleShooting: 14,
        ballHandle: 13,
        passAccuracy: 10,
        clutch: 10,
        freeThrow: 10,
      },
      suggestedBadges: ['agent_3', 'ankle_assassin', 'middy_magician', 'handles_for_days'],
      nbaComparisons: ['Stephen Curry', 'Jalen Brunson', 'Trae Young'],
    },
    {
      id: 'pass_first_guard',
      name: 'Pass-First Guard',
      position: 'PG',
      summary: 'Protects the rock, pushes pace, and threads pinpoint interior dimes.',
      playStyle: 'Classic Distributor',
      boosts: {
        passAccuracy: 15,
        passVision: 15,
        courtVision: 15,
        ballSecurity: 14,
        perimeterDefense: 9,
        steal: 9,
        hands: 10,
        discipline: 10,
      },
      suggestedBadges: ['dimer', 'needle_threader', 'unpluckable', 'pick_dodger'],
      nbaComparisons: ['Mike Conley', 'Fred VanVleet', 'Andrew Nembhard'],
    },
    {
      id: 'two_way_playmaker',
      name: 'Two-Way Playmaker',
      position: 'PG',
      summary: 'Hounds opposing ball-handlers full court while steering the offense.',
      playStyle: 'Two-Way Point',
      boosts: {
        perimeterDefense: 14,
        steal: 13,
        lateralQuickness: 13,
        defensiveAwareness: 12,
        ballHandle: 10,
        passAccuracy: 10,
        drivingLayup: 8,
        stamina: 10,
      },
      suggestedBadges: ['clamps', 'glove', 'challenger', 'dimer'],
      nbaComparisons: ['Shai Gilgeous-Alexander', 'Jalen Suggs', 'Derrick White'],
    },
    {
      id: 'offensive_engine',
      name: 'Offensive Engine',
      position: 'PG',
      summary: 'High-usage heliocentric creator capable of 30-point triple-double nights.',
      playStyle: 'Heliocentric Creator',
      boosts: {
        threePointShot: 12,
        midRangeShot: 12,
        drivingLayup: 11,
        drawFoul: 12,
        ballHandle: 13,
        passVision: 13,
        offensiveIQ: 14,
        clutch: 12,
      },
      suggestedBadges: ['agent_3', 'difficult_shots', 'dimer', 'fearless_finisher'],
      nbaComparisons: ['Luka Dončić', 'Cade Cunningham', 'LaMelo Ball'],
    },
  ],
  SG: [
    {
      id: 'three_level_scorer',
      name: 'Three-Level Scorer',
      position: 'SG',
      summary: 'Scores effortlessly at the rim, from the elbows, and deep beyond the arc.',
      playStyle: 'Complete Perimeter Scorer',
      boosts: {
        threePointShot: 12,
        midRangeShot: 13,
        drivingLayup: 12,
        drivingDunk: 9,
        offDribbleShooting: 12,
        freeThrow: 10,
        clutch: 10,
      },
      suggestedBadges: ['middy_magician', 'agent_3', 'acrobat', 'deadeye'],
      nbaComparisons: ['Devin Booker', 'Donovan Mitchell', 'Anthony Edwards'],
    },
    {
      id: 'sharpshooter',
      name: 'Sharpshooter',
      position: 'SG',
      summary: 'Elite off-screen and catch-and-shoot threat who warps half-court spacing.',
      playStyle: 'Movement Shooter',
      boosts: {
        threePointShot: 16,
        midRangeShot: 11,
        freeThrow: 14,
        shotSelection: 13,
        contestedShooting: 12,
        consistency: 12,
        stamina: 10,
      },
      suggestedBadges: ['limitless_range', 'catch_and_shoot', 'deadeye', 'open_looks'],
      nbaComparisons: ['Desmond Bane', 'Tyler Herro', 'Klay Thompson'],
    },
    {
      id: 'shot_creator',
      name: 'Shot Creator',
      position: 'SG',
      summary: 'Thrives in isolation with crisp footwork, step-backs, and tough buckets.',
      playStyle: 'Iso Buckets Specialist',
      boosts: {
        midRangeShot: 15,
        offDribbleShooting: 15,
        contestedShooting: 13,
        ballHandle: 12,
        threePointShot: 10,
        clutch: 12,
      },
      suggestedBadges: ['difficult_shots', 'middy_magician', 'ankle_assassin', 'green_machine'],
      nbaComparisons: ['Kyrie Irving', 'Cam Thomas', 'Anfernee Simons'],
    },
    {
      id: 'two_way_sg',
      name: 'Two-Way Shooting Guard',
      position: 'SG',
      summary: 'Shuts down opposing lead scorers while spacing and attacking closeouts.',
      playStyle: 'Two-Way Perimeter Wing',
      boosts: {
        perimeterDefense: 14,
        lateralQuickness: 13,
        steal: 11,
        threePointShot: 11,
        drivingDunk: 10,
        defensiveConsistency: 12,
        strength: 8,
      },
      suggestedBadges: ['clamps', 'challenger', 'catch_and_shoot', 'posterizer'],
      nbaComparisons: ['Jaylen Brown', 'Derrick White', 'Dyson Daniels'],
    },
    {
      id: 'slashing_scorer',
      name: 'Slashing Scorer',
      position: 'SG',
      summary: 'Explosive athlete who lives in the paint and finishes above the rim.',
      playStyle: 'Athletic Rim Slasher',
      boosts: {
        drivingDunk: 15,
        drivingLayup: 14,
        contactFinishing: 13,
        vertical: 14,
        speed: 12,
        acceleration: 12,
        drawFoul: 11,
      },
      suggestedBadges: ['posterizer', 'fearless_finisher', 'aerial_finisher', 'hyperdrive'],
      nbaComparisons: ['Shaedon Sharpe', 'Jalen Green', 'Bennedict Mathurin'],
    },
    {
      id: 'defensive_specialist',
      name: 'Defensive Specialist',
      position: 'SG',
      summary: 'Perimeter lockdown stopper who generates deflections, steals, and transition runs.',
      playStyle: 'Lockdown Wing Stopper',
      boosts: {
        perimeterDefense: 16,
        steal: 15,
        lateralQuickness: 14,
        defensiveAwareness: 14,
        helpDefense: 12,
        defensiveIQ: 13,
        threePointShot: 7,
      },
      suggestedBadges: ['clamps', 'glove', 'interceptor', 'off_ball_pest'],
      nbaComparisons: ['Luguentz Dort', 'Alex Caruso', 'Herb Jones'],
    },
  ],
  SF: [
    {
      id: 'two_way_wing',
      name: 'Two-Way Wing',
      position: 'SF',
      summary: 'Versatile multi-positional wing who scores efficiently and guards 1 through 4.',
      playStyle: 'Modern Franchise Wing',
      boosts: {
        perimeterDefense: 13,
        threePointShot: 11,
        midRangeShot: 11,
        drivingDunk: 11,
        defensiveAwareness: 12,
        defensiveRebound: 9,
        strength: 9,
      },
      suggestedBadges: ['challenger', 'clamps', 'middy_magician', 'fearless_finisher'],
      nbaComparisons: ['Jayson Tatum', 'Kawhi Leonard', 'Jaylen Brown'],
    },
    {
      id: 'slashing_shot_creator',
      name: 'Slashing Shot Creator',
      position: 'SF',
      summary: 'Attacks closeouts relentlessly and punishes switches in the mid-post.',
      playStyle: 'Dynamic Scoring Forward',
      boosts: {
        drivingLayup: 14,
        drivingDunk: 13,
        midRangeShot: 12,
        offDribbleShooting: 12,
        contactFinishing: 11,
        ballHandle: 10,
        drawFoul: 11,
      },
      suggestedBadges: ['posterizer', 'difficult_shots', 'acrobat', 'fearless_finisher'],
      nbaComparisons: ['Franz Wagner', 'Brandon Miller', 'DeMar DeRozan'],
    },
    {
      id: 'three_and_d_wing',
      name: '3&D Wing',
      position: 'SF',
      summary: 'Elite spacing and point-of-attack containment built for championship lineups.',
      playStyle: '3&D Championship Wing',
      boosts: {
        threePointShot: 14,
        perimeterDefense: 15,
        steal: 12,
        lateralQuickness: 12,
        defensiveConsistency: 13,
        shotSelection: 11,
        helpDefense: 11,
      },
      suggestedBadges: ['catch_and_shoot', 'corner_specialist', 'challenger', 'clamps'],
      nbaComparisons: ['OG Anunoby', 'Mikal Bridges', 'Trey Murphy III'],
    },
    {
      id: 'point_forward',
      name: 'Point Forward',
      position: 'SF',
      summary: '6\'8"+ primary initiator who sees over defenses and triggers transition offense.',
      playStyle: 'Playmaking Forward',
      boosts: {
        passVision: 14,
        passAccuracy: 13,
        courtVision: 13,
        ballHandle: 12,
        basketballIQ: 13,
        drivingLayup: 10,
        defensiveRebound: 10,
      },
      suggestedBadges: ['dimer', 'versatile_visionary', 'handles_for_days', 'fearless_finisher'],
      nbaComparisons: ['LeBron James', 'Scottie Barnes', 'Jalen Johnson'],
    },
    {
      id: 'inside_out_scorer',
      name: 'Inside-Out Scorer',
      position: 'SF',
      summary: 'Blends length, high-release shooting, and effortless rim finishing.',
      playStyle: 'Unstoppable Scoring Forward',
      boosts: {
        threePointShot: 13,
        midRangeShot: 14,
        closeShot: 12,
        contestedShooting: 13,
        drivingDunk: 10,
        freeThrow: 11,
      },
      suggestedBadges: ['deadeye', 'middy_magician', 'agent_3', 'physical_finisher'],
      nbaComparisons: ['Kevin Durant', 'Paul George', 'Michael Porter Jr.'],
    },
    {
      id: 'all_around_forward',
      name: 'All-Around Forward',
      position: 'SF',
      summary: 'Zero-weakness glue star contributing across scoring, defense, boards, and IQ.',
      playStyle: 'Complete Swiss-Army Forward',
      boosts: {
        drivingLayup: 9,
        threePointShot: 9,
        passAccuracy: 9,
        perimeterDefense: 10,
        interiorDefense: 9,
        defensiveRebound: 10,
        basketballIQ: 12,
        stamina: 11,
      },
      suggestedBadges: ['chase_down_artist', 'rebound_chaser', 'open_looks', 'off_ball_pest'],
      nbaComparisons: ['Cooper Flagg', 'Jimmy Butler', 'Jalen Williams'],
    },
  ],
  PF: [
    {
      id: 'stretch_four',
      name: 'Stretch Four',
      position: 'PF',
      summary: 'Pulls opposing bigs out to the arc with lethal pick-and-pop shooting.',
      playStyle: 'Floor-Spacing Big',
      boosts: {
        threePointShot: 15,
        midRangeShot: 12,
        freeThrow: 11,
        shotSelection: 12,
        defensiveRebound: 10,
        closeShot: 8,
      },
      suggestedBadges: ['catch_and_shoot', 'corner_specialist', 'open_looks', 'deadeye'],
      nbaComparisons: ['Lauri Markkanen', 'Jabari Smith Jr.', 'Keegan Murray'],
    },
    {
      id: 'defensive_anchor',
      name: 'Defensive Anchor',
      position: 'PF',
      summary: 'Switchable rim deterrent who erases drives and anchors help rotations.',
      playStyle: 'Switchable Rim Deterrent',
      boosts: {
        interiorDefense: 15,
        block: 15,
        helpDefense: 14,
        defensiveAwareness: 14,
        perimeterDefense: 10,
        defensiveRebound: 11,
        strength: 11,
      },
      suggestedBadges: ['anchor', 'chase_down_artist', 'immovable_enforcer', 'boxout_beast'],
      nbaComparisons: ['Evan Mobley', 'Jaren Jackson Jr.', 'Draymond Green'],
    },
    {
      id: 'inside_finisher',
      name: 'Inside Finisher',
      position: 'PF',
      summary: 'Explosive paint force who dominates rolls, cuts, and putbacks.',
      playStyle: 'Explosive Rim Runner',
      boosts: {
        drivingDunk: 14,
        standingDunk: 14,
        closeShot: 13,
        contactFinishing: 13,
        vertical: 13,
        strength: 12,
        offensiveRebound: 11,
      },
      suggestedBadges: ['posterizer', 'rise_up', 'aerial_finisher', 'physical_finisher'],
      nbaComparisons: ['Zion Williamson', 'Aaron Gordon', 'Obi Toppin'],
    },
    {
      id: 'two_way_forward',
      name: 'Two-Way Forward',
      position: 'PF',
      summary: 'Dominant two-way power forward built to overwhelm mismatches on both ends.',
      playStyle: 'Dominant Two-Way Four',
      boosts: {
        drivingDunk: 13,
        closeShot: 12,
        interiorDefense: 13,
        block: 11,
        defensiveRebound: 12,
        strength: 12,
        speed: 10,
      },
      suggestedBadges: ['posterizer', 'anchor', 'fearless_finisher', 'rebound_chaser'],
      nbaComparisons: ['Giannis Antetokounmpo', 'Anthony Davis', 'Pascal Siakam'],
    },
    {
      id: 'rebounding_specialist',
      name: 'Rebounding Specialist',
      position: 'PF',
      summary: 'Relentless motor on both glasses generating extra possessions every quarter.',
      playStyle: 'Glass-Controlling Four',
      boosts: {
        offensiveRebound: 16,
        defensiveRebound: 16,
        boxout: 15,
        reboundingIQ: 15,
        strength: 13,
        stamina: 11,
        standingDunk: 9,
      },
      suggestedBadges: ['boxout_beast', 'rebound_chaser', 'immovable_enforcer', 'physical_finisher'],
      nbaComparisons: ['Julius Randle', 'Josh Hart', 'Isaiah Stewart'],
    },
    {
      id: 'post_scorer',
      name: 'Post Scorer',
      position: 'PF',
      summary: 'Crafty footwork in the mid- and low-post with face-up scoring versatility.',
      playStyle: 'Crafty Post Creator',
      boosts: {
        postControl: 15,
        closeShot: 14,
        midRangeShot: 13,
        drawFoul: 12,
        strength: 12,
        passAccuracy: 9,
        offensiveIQ: 12,
      },
      suggestedBadges: ['physical_finisher', 'middy_magician', 'fearless_finisher', 'difficult_shots'],
      nbaComparisons: ['Paolo Banchero', 'Julius Randle', 'Pascal Siakam'],
    },
  ],
  C: [
    {
      id: 'rim_protector',
      name: 'Rim Protector',
      position: 'C',
      summary: 'Towering paint sentinel who deters every drive and owns the defensive glass.',
      playStyle: 'Shot-Blocking Anchor',
      boosts: {
        interiorDefense: 16,
        block: 16,
        defensiveRebound: 13,
        boxout: 13,
        standingDunk: 12,
        helpDefense: 13,
        strength: 12,
      },
      suggestedBadges: ['anchor', 'high_flying_denier', 'boxout_beast', 'rise_up'],
      nbaComparisons: ['Victor Wembanyama', 'Rudy Gobert', 'Walker Kessler'],
    },
    {
      id: 'stretch_five',
      name: 'Stretch Five',
      position: 'C',
      summary: 'Five-out modern big who bombs threes while protecting the rim.',
      playStyle: 'Five-Out Spacing Center',
      boosts: {
        threePointShot: 15,
        midRangeShot: 11,
        freeThrow: 12,
        block: 12,
        interiorDefense: 10,
        defensiveRebound: 10,
      },
      suggestedBadges: ['catch_and_shoot', 'open_looks', 'anchor', 'corner_specialist'],
      nbaComparisons: ['Karl-Anthony Towns', 'Chet Holmgren', 'Kristaps Porziņģis'],
    },
    {
      id: 'interior_scorer',
      name: 'Interior Scorer',
      position: 'C',
      summary: 'Unstoppable low-block powerhouse who draws doubles and lives at the stripe.',
      playStyle: 'Dominant Low-Post Center',
      boosts: {
        closeShot: 15,
        postControl: 15,
        standingDunk: 13,
        drawFoul: 13,
        midRangeShot: 11,
        strength: 14,
        contactFinishing: 12,
      },
      suggestedBadges: ['physical_finisher', 'rise_up', 'fearless_finisher', 'middy_magician'],
      nbaComparisons: ['Joel Embiid', 'Alperen Şengün', 'Ivica Zubac'],
    },
    {
      id: 'glass_cleaner',
      name: 'Glass Cleaner',
      position: 'C',
      summary: 'Vacuums up double-digit boards nightly and finishes efficiently off putbacks.',
      playStyle: 'Elite Paint Rebounder',
      boosts: {
        offensiveRebound: 16,
        defensiveRebound: 16,
        boxout: 16,
        reboundingIQ: 15,
        standingDunk: 12,
        strength: 14,
        interiorDefense: 10,
      },
      suggestedBadges: ['boxout_beast', 'rebound_chaser', 'rise_up', 'immovable_enforcer'],
      nbaComparisons: ['Domantas Sabonis', 'Jarrett Allen', 'Jalen Duren'],
    },
    {
      id: 'two_way_center',
      name: 'Two-Way Center',
      position: 'C',
      summary: 'Mobile modern anchor who defends in space, blocks shots, and finishes inside.',
      playStyle: 'Switchable Two-Way Big',
      boosts: {
        interiorDefense: 14,
        perimeterDefense: 10,
        block: 13,
        closeShot: 12,
        defensiveRebound: 12,
        midRangeShot: 10,
        agility: 10,
      },
      suggestedBadges: ['anchor', 'immovable_enforcer', 'boxout_beast', 'physical_finisher'],
      nbaComparisons: ['Bam Adebayo', 'Anthony Davis', 'Chet Holmgren'],
    },
    {
      id: 'playmaking_center',
      name: 'Playmaking Center',
      position: 'C',
      summary: 'Offensive hub from the high post with elite vision, touch, and basketball IQ.',
      playStyle: 'Point Center Hub',
      boosts: {
        passVision: 15,
        passAccuracy: 14,
        courtVision: 15,
        basketballIQ: 15,
        offensiveIQ: 14,
        closeShot: 12,
        midRangeShot: 11,
        defensiveRebound: 12,
      },
      suggestedBadges: ['dimer', 'needle_threader', 'versatile_visionary', 'physical_finisher'],
      nbaComparisons: ['Nikola Jokić', 'Alperen Şengün', 'Domantas Sabonis'],
    },
  ],
};

export function buildBaseAttributesForPosition(
  position: Position,
  baseLevel = 62,
): PlayerAttributes {
  const attrs: PlayerAttributes = {
    closeShot: baseLevel,
    drivingLayup: baseLevel,
    drivingDunk: baseLevel - 4,
    standingDunk: baseLevel - 10,
    postControl: baseLevel - 10,
    drawFoul: baseLevel - 2,
    contactFinishing: baseLevel - 3,
    midRangeShot: baseLevel,
    threePointShot: baseLevel - 2,
    freeThrow: baseLevel + 4,
    shotSelection: baseLevel,
    contestedShooting: baseLevel - 3,
    offDribbleShooting: baseLevel - 4,
    ballHandle: baseLevel - 4,
    speedWithBall: baseLevel - 4,
    passAccuracy: baseLevel - 2,
    passVision: baseLevel - 4,
    passingIQ: baseLevel - 2,
    courtVision: baseLevel - 3,
    hands: baseLevel + 2,
    ballSecurity: baseLevel,
    interiorDefense: baseLevel - 8,
    perimeterDefense: baseLevel - 2,
    steal: baseLevel - 4,
    block: baseLevel - 10,
    defensiveAwareness: baseLevel - 2,
    helpDefense: baseLevel - 3,
    defensiveConsistency: baseLevel - 2,
    lateralQuickness: baseLevel - 2,
    offensiveRebound: baseLevel - 12,
    defensiveRebound: baseLevel - 6,
    boxout: baseLevel - 8,
    reboundingIQ: baseLevel - 6,
    speed: baseLevel + 2,
    acceleration: baseLevel + 2,
    strength: baseLevel - 4,
    vertical: baseLevel,
    stamina: baseLevel + 8,
    agility: baseLevel + 2,
    durability: 82,
    offensiveIQ: baseLevel,
    defensiveIQ: baseLevel,
    basketballIQ: baseLevel + 2,
    clutch: baseLevel,
    consistency: baseLevel,
    discipline: baseLevel + 2,
    leadership: baseLevel,
    workEthic: 78,
  };

  if (position === 'PG') {
    attrs.ballHandle += 10;
    attrs.speedWithBall += 10;
    attrs.passAccuracy += 9;
    attrs.passVision += 9;
    attrs.speed += 7;
    attrs.acceleration += 7;
    attrs.perimeterDefense += 4;
    attrs.steal += 5;
    attrs.interiorDefense -= 10;
    attrs.block -= 10;
    attrs.standingDunk -= 12;
    attrs.offensiveRebound -= 8;
  } else if (position === 'SG') {
    attrs.threePointShot += 7;
    attrs.midRangeShot += 6;
    attrs.drivingLayup += 5;
    attrs.ballHandle += 5;
    attrs.speed += 5;
    attrs.perimeterDefense += 5;
    attrs.standingDunk -= 6;
  } else if (position === 'SF') {
    attrs.drivingDunk += 6;
    attrs.perimeterDefense += 5;
    attrs.interiorDefense += 4;
    attrs.defensiveRebound += 6;
    attrs.strength += 4;
    attrs.vertical += 4;
  } else if (position === 'PF') {
    attrs.closeShot += 6;
    attrs.standingDunk += 12;
    attrs.postControl += 10;
    attrs.interiorDefense += 12;
    attrs.block += 12;
    attrs.offensiveRebound += 14;
    attrs.defensiveRebound += 13;
    attrs.boxout += 13;
    attrs.reboundingIQ += 11;
    attrs.strength += 10;
    attrs.ballHandle -= 8;
    attrs.speedWithBall -= 8;
    attrs.speed -= 5;
  } else if (position === 'C') {
    attrs.closeShot += 9;
    attrs.standingDunk += 18;
    attrs.postControl += 14;
    attrs.interiorDefense += 16;
    attrs.block += 18;
    attrs.offensiveRebound += 18;
    attrs.defensiveRebound += 17;
    attrs.boxout += 17;
    attrs.reboundingIQ += 15;
    attrs.strength += 15;
    attrs.ballHandle -= 14;
    attrs.speedWithBall -= 14;
    attrs.speed -= 10;
    attrs.acceleration -= 10;
    attrs.threePointShot -= 8;
  }

  return clampAttributes(attrs, 99);
}

export function applyArchetype(
  position: Position,
  archetypeId: string,
  baseLevel = 63,
): PlayerAttributes {
  const base = buildBaseAttributesForPosition(position, baseLevel);
  const preset = ARCHETYPES_BY_POSITION[position].find((a) => a.id === archetypeId);
  if (!preset) return base;
  const next = { ...base };
  for (const [k, delta] of Object.entries(preset.boosts)) {
    const key = k as keyof PlayerAttributes;
    next[key] = next[key] + (delta ?? 0);
  }
  return clampAttributes(next, 99);
}

export function clampAttributes(
  attrs: PlayerAttributes,
  maxCap: number,
): PlayerAttributes {
  const out = { ...attrs };
  for (const k of Object.keys(out) as (keyof PlayerAttributes)[]) {
    out[k] = Math.max(25, Math.min(maxCap, Math.round(out[k])));
  }
  return out;
}

/**
 * Dynamically re-classifies a player's archetype as their attributes evolve over a career.
 */
export function classifyDynamicArchetype(
  attrs: PlayerAttributes,
  position: Position,
): string {
  const shooting =
    (attrs.threePointShot * 1.3 + attrs.midRangeShot + attrs.offDribbleShooting * 0.7) / 3;
  const finishing =
    (attrs.drivingLayup + attrs.drivingDunk + attrs.closeShot + attrs.standingDunk * 0.5) / 3.5;
  const playmaking =
    (attrs.passAccuracy + attrs.passVision + attrs.ballHandle + attrs.courtVision) / 4;
  const defense =
    (attrs.perimeterDefense + attrs.interiorDefense + attrs.steal + attrs.block) / 4;
  const rebounding =
    (attrs.defensiveRebound + attrs.offensiveRebound + attrs.boxout) / 3;

  const isEliteTwoWay = defense >= 82 && (shooting >= 80 || finishing >= 80);

  if (position === 'PG') {
    if (shooting >= 86 && playmaking >= 86 && finishing >= 82) return 'Offensive Engine';
    if (isEliteTwoWay && playmaking >= 80) return 'Two-Way Playmaker';
    if (shooting >= 85 && playmaking >= 80) return 'Shot-Creating Playmaker';
    if (finishing >= 83 && playmaking >= 78) return 'Slashing Playmaker';
    if (playmaking >= 85) return 'Floor General';
    if (defense >= 82) return 'Two-Way Guard';
    return 'Pass-First Guard';
  }
  if (position === 'SG') {
    if (isEliteTwoWay) return 'Two-Way Shooting Guard';
    if (shooting >= 86 && finishing >= 82) return 'Three-Level Scorer';
    if (attrs.threePointShot >= 86) return 'Sharpshooter';
    if (attrs.midRangeShot >= 84 && attrs.offDribbleShooting >= 82) return 'Shot Creator';
    if (finishing >= 84) return 'Slashing Scorer';
    if (defense >= 82) return 'Defensive Specialist';
    return 'Three-Level Scorer';
  }
  if (position === 'SF') {
    if (playmaking >= 82) return 'Point Forward';
    if (attrs.threePointShot >= 83 && attrs.perimeterDefense >= 83) return '3&D Wing';
    if (isEliteTwoWay) return 'Two-Way Wing';
    if (shooting >= 84 && finishing >= 82) return 'Inside-Out Scorer';
    if (finishing >= 84) return 'Slashing Shot Creator';
    return 'All-Around Forward';
  }
  if (position === 'PF') {
    if (attrs.threePointShot >= 82) return 'Stretch Four';
    if (attrs.interiorDefense >= 84 && attrs.block >= 83) return 'Defensive Anchor';
    if (isEliteTwoWay) return 'Two-Way Forward';
    if (rebounding >= 85) return 'Rebounding Specialist';
    if (attrs.postControl >= 82) return 'Post Scorer';
    return 'Inside Finisher';
  }
  // C
  if (playmaking >= 78 && finishing >= 80) return 'Playmaking Center';
  if (attrs.threePointShot >= 80) return 'Stretch Five';
  if (attrs.interiorDefense >= 85 && attrs.block >= 85 && finishing >= 82) return 'Two-Way Center';
  if (attrs.interiorDefense >= 84 && attrs.block >= 84) return 'Rim Protector';
  if (rebounding >= 86) return 'Glass Cleaner';
  return 'Interior Scorer';
}
