import type { AlertKey } from '../../shared/alerts';
import type { Team, TimersSnapshot } from '../../shared/messages';
import type { SparkSettings } from '../../shared/settings';
import type { CalloutDetails } from '../../shared/callouts';
import type { Role } from '../../shared/roles';
import { CannonWaveTracker } from './cannonWaves';
import { DeathTracker } from './deaths';
import { GoldTracker, parseGold } from './gold';
import { JungleTracker, campSpawnAlert, isFirstBuffSpawn } from './jungle';
import { LiveEventDeduper, LiveEvent, parseLiveEvents } from './liveEvents';
import { DragonTracker, RespawnTimer, kBaronFirstSpawn, kBaronRespawn } from './objectives';
import { CsTracker, GankWarning, UltimateTracker } from './laning';
import { PlayerInfo, findPlayer, findTeam, laneOfRole, parseActivePlayerId, parseActivePlayerLevel, parsePlayers, roleOf } from './players';
import { StructureContext, StructureTracker, laneOfPosition } from './structures';
import { ReminderSubject, campSubject, killEventSubject, subjectCamp } from './reminders';

const kClockRewindTolerance = 5;
const kPastEventTolerance = 10;
export const kLateJoinSeconds = 15;
export const kSyncGraceSeconds = 5;
export const kCampBaselineSeconds = 3;
const kMaxQueuedEvents = 50;

interface DetailedAlert {
  alert: AlertKey;
  params?: Readonly<Record<string, string | number>>;
}

export class MatchTracker {
  private clock = 0;
  private clockSeen = false;
  private firstClock = 0;
  private ready = false;
  private lateJoin = false;
  private campBaselineUntil = -1;
  private queuedCamps: Record<string, unknown> = {};
  private queuedEvents: unknown[] = [];
  private activePlayerId: string | null = null;
  private level: number | null = null;
  private players: PlayerInfo[] = [];
  private teamValue: Team | null = null;
  private gone: ReminderSubject[] = [];
  private roleOverrideValue: Role | null = null;

  private readonly cannon = new CannonWaveTracker();
  private readonly jungle = new JungleTracker();
  private readonly liveEvents = new LiveEventDeduper();
  private readonly dragon = new DragonTracker();
  private readonly baron = new RespawnTimer(kBaronFirstSpawn);
  private readonly goldTracker = new GoldTracker();
  private readonly deaths = new DeathTracker();
  private readonly structures = new StructureTracker();
  private readonly gank = new GankWarning();
  private readonly cs = new CsTracker();
  private readonly ultimate = new UltimateTracker();
  private details: CalloutDetails = {};

  constructor(private readonly getSettings: () => SparkSettings) {}

  public get team(): Team | null {
    return this.teamValue;
  }

  public get currentClock(): number {
    return this.clock;
  }

  public get synced(): boolean {
    return this.ready;
  }

  public get joinedLate(): boolean {
    return this.lateJoin;
  }

  public reset(): void {
    this.clock = 0;
    this.clockSeen = false;
    this.firstClock = 0;
    this.ready = false;
    this.lateJoin = false;
    this.campBaselineUntil = -1;
    this.queuedCamps = {};
    this.queuedEvents = [];
    this.activePlayerId = null;
    this.level = null;
    this.players = [];
    this.teamValue = null;
    this.gone = [];
    this.roleOverrideValue = null;
    this.cannon.reset();
    this.jungle.reset();
    this.liveEvents.reset();
    this.dragon.reset();
    this.baron.reset();
    this.goldTracker.reset();
    this.deaths.reset();
    this.structures.reset();
    this.gank.reset();
    this.cs.reset();
    this.ultimate.reset();
    this.details = {};
  }

  public takeDetails(): CalloutDetails {
    const details = this.details;
    this.details = {};
    return details;
  }

  private collect(items: DetailedAlert[]): AlertKey[] {
    for (const item of items) {
      if (item.params) {
        this.details[item.alert] = item.params;
      }
    }
    return items.map(item => item.alert);
  }

  private get me(): PlayerInfo | null {
    return findPlayer(this.activePlayerId, this.players);
  }

  public get detectedRole(): Role | null {
    return roleOf(this.me);
  }

  public get role(): Role | null {
    return this.roleOverrideValue ?? this.detectedRole;
  }

  public setRoleOverride(role: Role | null): void {
    this.roleOverrideValue = role;
  }

  private structureContext(): StructureContext {
    return {
      team: this.teamValue,
      myLane: laneOfPosition(laneOfRole(this.role)),
      players: this.players,
      settings: this.getSettings(),
    };
  }

  public onClock(clock: number): AlertKey[] {
    if (!Number.isFinite(clock)) {
      return [];
    }
    if (clock < this.clock - kClockRewindTolerance) {
      this.reset();
    }
    if (!this.clockSeen) {
      this.firstClock = clock;
      this.lateJoin = clock > kLateJoinSeconds;
    }
    this.clock = clock;
    this.clockSeen = true;

    const settings = this.getSettings();
    const alerts: AlertKey[] = [...this.catchUp()];
    if (this.cannon.tick(clock, settings.cannonStopMinute * 60) && settings.cannonWave) {
      alerts.push('cannonWave');
    }
    if (this.dragon.timer.tickOneMinuteWarning(clock) && settings.dragon) {
      alerts.push('dragonOneMinute');
    }
    if (this.baron.tickOneMinuteWarning(clock) && settings.baron) {
      alerts.push('baronOneMinute');
    }
    if (this.gank.tick(clock, settings, this.role === 'JUNGLE')) {
      alerts.push('gankWindow');
    }
    alerts.push(...this.collect(this.deaths.tick(clock, settings)));
    alerts.push(...this.collect(this.cs.tick(clock, settings)));
    return alerts;
  }

  private catchUp(): AlertKey[] {
    if (this.ready || (this.players.length === 0 && this.clock - this.firstClock < kSyncGraceSeconds)) {
      return [];
    }
    this.ready = true;
    this.campBaselineUntil = this.lateJoin ? this.clock + kCampBaselineSeconds : -1;
    const events = this.queuedEvents;
    const camps = this.queuedCamps;
    this.queuedEvents = [];
    this.queuedCamps = {};
    const alerts: AlertKey[] = [];
    for (const raw of events) {
      alerts.push(...this.onLiveEvents(raw));
    }
    if (Object.keys(camps).length > 0) {
      alerts.push(...this.onJungleCamps(camps));
    }
    if (this.players.length > 0) {
      const context = { me: this.activePlayerId, team: this.teamValue, role: this.role };
      alerts.push(...this.collect(this.deaths.onPlayers(this.players, this.clock, context)));
    }
    return alerts;
  }

  public onActivePlayer(raw: unknown): void {
    this.activePlayerId = parseActivePlayerId(raw) ?? this.activePlayerId;
    this.level = parseActivePlayerLevel(raw) ?? this.level;
    this.refreshTeam();
  }

  public onAllPlayers(raw: unknown): AlertKey[] {
    const players = parsePlayers(raw);
    if (players.length === 0) {
      return [];
    }
    this.players = players;
    this.refreshTeam();
    if (!this.clockSeen) {
      return this.collect(this.deaths.onPlayers(players, this.clock));
    }
    const alerts = this.catchUp();
    const context = { me: this.activePlayerId, team: this.teamValue, role: this.role };
    return [...alerts, ...this.collect(this.deaths.onPlayers(players, this.clock, context))];
  }

  public onMinions(key: string, raw: unknown): void {
    if (key === 'minionKills') {
      this.cs.setMinions(raw);
    } else if (key === 'neutralMinionKills') {
      this.cs.setNeutral(raw);
    }
  }

  public onAbilityUsed(raw: unknown): void {
    this.ultimate.onUsed(raw, this.clock);
  }

  public onAbilityReady(raw: unknown): AlertKey[] {
    return this.ultimate.onReady(raw, this.clock, this.getSettings()) ? ['ultimateReady'] : [];
  }

  private refreshTeam(): void {
    this.teamValue = findTeam(this.activePlayerId, this.players) ?? this.teamValue;
  }

  public isQuietPhase(): boolean {
    const settings = this.getSettings();
    if (!settings.lateGameQuiet) {
      return false;
    }
    return this.clock >= settings.lateGameMinute * 60 || (this.level !== null && this.level >= settings.lateGameLevel);
  }

  public isGone(subject: ReminderSubject): boolean {
    if (subject === 'gold') {
      const gold = this.goldTracker.gold;
      return gold !== null && gold < this.getSettings().goldThreshold;
    }
    const camp = subjectCamp(subject, this.teamValue);
    return camp !== null && this.jungle.isKnownDead(camp);
  }

  public takeGone(): ReminderSubject[] {
    const gone = this.gone;
    this.gone = [];
    return gone;
  }

  private markGone(subject: ReminderSubject | null): void {
    if (subject && !this.gone.includes(subject)) {
      this.gone.push(subject);
    }
  }

  public onJungleCamps(campsRaw: Record<string, unknown>): AlertKey[] {
    if (!this.ready) {
      Object.assign(this.queuedCamps, campsRaw);
      return [];
    }
    const settings = this.getSettings();
    const alerts: AlertKey[] = [];
    for (const spawn of this.jungle.update(campsRaw, this.clock, this.clock <= this.campBaselineUntil)) {
      if (spawn.name === 'Rift Herald') {
        this.markGone('voidgrubs');
      }
      if (isFirstBuffSpawn(spawn.name, this.clock)) {
        continue;
      }
      const alert = campSpawnAlert(spawn.name, this.teamValue, settings);
      if (alert) {
        alerts.push(alert);
      }
    }
    for (const name of this.jungle.takeDeaths()) {
      this.markGone(campSubject(name, this.teamValue));
    }
    return alerts;
  }

  public onLiveEvents(raw: unknown): AlertKey[] {
    if (!this.ready) {
      this.queuedEvents = [...this.queuedEvents, raw].slice(-kMaxQueuedEvents);
      return [];
    }
    const alerts: AlertKey[] = [];
    for (const event of this.liveEvents.takeNew(parseLiveEvents(raw))) {
      const isPast = !Number.isFinite(event.EventTime) || this.clock - event.EventTime > kPastEventTolerance;
      const found = this.handleLiveEvent(event, isPast);
      if (!isPast) {
        alerts.push(...this.collect(found));
      }
    }
    return alerts;
  }

  private handleLiveEvent(event: LiveEvent, isPast: boolean): DetailedAlert[] {
    const settings = this.getSettings();
    this.markGone(killEventSubject(event.EventName));
    switch (event.EventName) {
      case 'DragonKill':
        this.dragon.onKill(event.EventTime, event.DragonType, findTeam(event.KillerName, this.players));
        return settings.dragon ? [{ alert: 'dragonSlain' }] : [];
      case 'BaronKill':
        this.baron.killedAt(event.EventTime, kBaronRespawn);
        return settings.baron ? [{ alert: 'baronSlain' }] : [];
      case 'ChampionKill':
        return this.deaths.onKill(event.VictimName, this.clock, this.activePlayerId, this.teamValue, this.role, settings, isPast);
      case 'TurretKilled':
        return this.structures.onDestroyed(event.TurretKilled, event.KillerName, this.structureContext());
      case 'InhibKilled':
        return this.structures.onDestroyed(event.InhibKilled, event.KillerName, this.structureContext());
      case 'InhibRespawningSoon':
        return this.structures.onRespawningSoon(event.InhibRespawningSoon, this.structureContext());
      default:
        return [];
    }
  }

  public onGold(raw: unknown): AlertKey[] {
    const gold = parseGold(raw);
    if (gold === null) {
      return [];
    }
    const settings = this.getSettings();
    const reached = this.goldTracker.update(gold, settings.goldThreshold);
    if (gold < settings.goldThreshold) {
      this.markGone('gold');
    }
    return reached && settings.gold ? ['gold'] : [];
  }

  private nextSpawn(timer: RespawnTimer, camp: string): number | null {
    const unknown = this.lateJoin && !timer.fromKill && !this.jungle.isKnown(camp) && timer.next <= this.clock;
    return unknown ? null : timer.next;
  }

  public snapshot(muted: boolean, eventsAvailable = true): TimersSnapshot {
    const settings = this.getSettings();
    const dragonAlive = this.jungle.isAlive('Dragon');
    const baronAlive = this.jungle.isAlive('Baron');
    return {
      clock: this.clock,
      team: this.teamValue,
      nextDragon: dragonAlive ? null : this.nextSpawn(this.dragon.timer, 'Dragon'),
      nextDragonIsElder: this.dragon.nextIsElder,
      dragonAlive,
      nextBaron: baronAlive ? null : this.nextSpawn(this.baron, 'Baron'),
      baronAlive,
      nextCannon: settings.cannonWave ? this.cannon.next(this.clock, settings.cannonStopMinute * 60) : null,
      gold: this.goldTracker.gold,
      muted,
      eventsAvailable,
      synced: this.ready,
      detectedRole: this.detectedRole,
      roleOverride: this.roleOverrideValue,
    };
  }
}
