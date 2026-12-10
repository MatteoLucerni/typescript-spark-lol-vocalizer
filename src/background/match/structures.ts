import type { AlertKey } from '../../shared/alerts';
import type { Team } from '../../shared/messages';
import type { SparkSettings } from '../../shared/settings';
import { LanePosition, PlayerInfo, findPlayer, opposingTeam, teamOf } from './players';

export type StructureLane = 'top' | 'mid' | 'bot' | 'nexus';
export type TurretTier = 'outer' | 'inner' | 'inhibitor';
export type StructureKind = 'turret' | 'inhibitor';

export interface Structure {
  kind: StructureKind;
  lane: StructureLane;
  tier: TurretTier | null;
  codeTeam: Team;
}

export interface StructureCallout {
  alert: AlertKey;
}

const kTurretPattern = /^Turret_T([12])_([LCR])_(\d{2})_A$/;
const kInhibitorPattern = /^Barracks_T([12])_([LCR])1$/;
const kSideLanes: Readonly<Record<string, StructureLane>> = { L: 'top', C: 'mid', R: 'bot' };
const kSideTiers: Readonly<Record<string, TurretTier>> = { '03': 'outer', '02': 'inner', '01': 'inhibitor' };
const kMidTiers: Readonly<Record<string, TurretTier>> = { '05': 'outer', '04': 'inner', '03': 'inhibitor' };

function codeTeam(code: string): Team {
  return code === '1' ? 'ORDER' : 'CHAOS';
}

export function parseStructure(name: unknown): Structure | null {
  if (typeof name !== 'string') {
    return null;
  }
  const turret = kTurretPattern.exec(name);
  if (turret) {
    const [, team, side, index] = turret;
    if (side === 'C' && (index === '01' || index === '02')) {
      return { kind: 'turret', lane: 'nexus', tier: null, codeTeam: codeTeam(team) };
    }
    const tier = (side === 'C' ? kMidTiers : kSideTiers)[index];
    return tier ? { kind: 'turret', lane: kSideLanes[side], tier, codeTeam: codeTeam(team) } : null;
  }
  const inhibitor = kInhibitorPattern.exec(name);
  if (inhibitor) {
    const [, team, side] = inhibitor;
    return { kind: 'inhibitor', lane: kSideLanes[side], tier: null, codeTeam: codeTeam(team) };
  }
  return null;
}

export function laneOfPosition(position: LanePosition | null): StructureLane | null {
  switch (position) {
    case 'TOP':
      return 'top';
    case 'MIDDLE':
      return 'mid';
    case 'BOTTOM':
    case 'UTILITY':
      return 'bot';
    default:
      return null;
  }
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function structureAlert(structure: Structure, ally: boolean, respawning: boolean): AlertKey {
  const side = ally ? 'ally' : 'enemy';
  const lane = capitalize(structure.lane);
  if (structure.kind === 'turret') {
    return `${side}${lane}Turret` as AlertKey;
  }
  return `${side}${lane}Inhibitor${respawning ? 'Soon' : ''}` as AlertKey;
}

export interface StructureContext {
  team: Team | null;
  myLane: StructureLane | null;
  players: PlayerInfo[];
  settings: SparkSettings;
}

export class StructureTracker {
  private owners = new Map<string, Team>();

  public reset(): void {
    this.owners.clear();
  }

  public onDestroyed(name: unknown, killerName: string | undefined, context: StructureContext): StructureCallout[] {
    const structure = parseStructure(name);
    if (!structure || typeof name !== 'string') {
      return [];
    }
    const killerTeam = teamOf(findPlayer(killerName, context.players));
    const owner = killerTeam ? opposingTeam(killerTeam) : structure.codeTeam;
    this.owners.set(name, owner);
    const enabled = structure.kind === 'turret' ? context.settings.turrets : context.settings.inhibitors;
    return enabled ? this.callout(structure, owner, false, context) : [];
  }

  public onRespawningSoon(name: unknown, context: StructureContext): StructureCallout[] {
    const structure = parseStructure(name);
    if (!structure || structure.kind !== 'inhibitor' || typeof name !== 'string' || !context.settings.inhibitorRespawn) {
      return [];
    }
    return this.callout(structure, this.owners.get(name) ?? structure.codeTeam, true, context);
  }

  private callout(structure: Structure, owner: Team, respawning: boolean, context: StructureContext): StructureCallout[] {
    const { team, myLane, settings } = context;
    if (!team) {
      return [];
    }
    const ally = owner === team;
    if ((ally && !settings.structuresOurs) || (!ally && !settings.structuresEnemy)) {
      return [];
    }
    if (!settings.structuresAllLanes && myLane !== null && structure.lane !== myLane) {
      return [];
    }
    return [{ alert: structureAlert(structure, ally, respawning) }];
  }
}
