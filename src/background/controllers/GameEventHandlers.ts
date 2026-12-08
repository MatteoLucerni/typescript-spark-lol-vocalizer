// background/GameEventHandlers.ts

import { playAudio, kAlerts } from '../utils/speech';
import { formatTime, getTeamByRiotId } from '../utils/utils';
import { BackgroundController } from './BackgroundController';

const SIEGE_ALERT_WINDOW_SECONDS = 5;
const CAMP_INITIAL_SPAWN_WINDOW_SECONDS = 180;
const DRAGON_FIRST_SPAWN_SECONDS = 300;
const DRAKE_RESPAWN_SECONDS = 300;
const ELDER_RESPAWN_SECONDS = 360;
const DRAKES_FOR_SOUL = 4;
const BARON_FIRST_SPAWN_SECONDS = 1200;
const BARON_RESPAWN_SECONDS = 360;
const ONE_MINUTE_SECONDS = 60;
const PAST_EVENT_TOLERANCE_SECONDS = 10;
const MAX_GAME_SECONDS = 3600;

function buildSiegeWaveTimes(): number[] {
  const times: number[] = [];
  for (let t = 90; t <= 810; t += 90) {
    times.push(t);
  }
  for (let t = 865; t <= 1465; t += 50) {
    times.push(t);
  }
  for (let t = 1515; t <= 1790; t += 25) {
    times.push(t);
  }
  for (let t = 1810; t <= MAX_GAME_SECONDS; t += 20) {
    times.push(t);
  }
  return times;
}

const SIEGE_WAVE_TIMES = buildSiegeWaveTimes();

export interface ObjectiveTimers {
  clock: number;
  team: string | null;
  nextDragon: number | null;
  nextDragonIsElder: boolean;
  dragonAlive: boolean;
  nextBaron: number | null;
  baronAlive: boolean;
  nextCannon: number | null;
  gold: number | null;
  muted: boolean;
}

export class GameEventHandlers {
  private controller: BackgroundController; // Riferimento a BackgroundController

  private announcedSiegeWaves = new Set<number>();
  private campAlive = new Map<string, boolean>();
  private processedEventIds = new Set<number>();
  private drakesByTeam = new Map<string, number>();

  private dragonAlive = false;
  private nextDragonSpawnTime = DRAGON_FIRST_SPAWN_SECONDS;
  private nextDragonIsElder = false;
  private dragonOneMinuteAlertSent = false;

  private baronAlive = false;
  private nextBaronSpawnTime = BARON_FIRST_SPAWN_SECONDS;
  private baronOneMinuteAlertSent = false;

  private currentGold: number | null = null;
  private goldAlertSent = false;

  constructor(controller: BackgroundController) {
    this.controller = controller;
  }

  public reset() {
    this.announcedSiegeWaves.clear();
    this.campAlive.clear();
    this.processedEventIds.clear();
    this.drakesByTeam.clear();
    this.dragonAlive = false;
    this.nextDragonSpawnTime = DRAGON_FIRST_SPAWN_SECONDS;
    this.nextDragonIsElder = false;
    this.dragonOneMinuteAlertSent = false;
    this.baronAlive = false;
    this.nextBaronSpawnTime = BARON_FIRST_SPAWN_SECONDS;
    this.baronOneMinuteAlertSent = false;
    this.currentGold = null;
    this.goldAlertSent = false;
  }

  public handleGameEvent(event: overwolf.games.events.GameEvent) {
    console.log('Evento ricevuto:', event);

    try {
      switch (event.name) {
        case "kill":
          // Gestione dell'evento kill
          break;
        case "death":
          // Gestione dell'evento death
          break;
        case "respawn":
          // Gestione dell'evento respawn
          break;
        default:
          console.log(`Evento non gestito: ${event.name}`);
      }
    } catch (error) {
      console.error(`Errore nella gestione dell'evento ${event.name}:`, error);
    }

    // Invia l'evento alla finestra in-game
    overwolf.windows.sendMessage("in_game", "game_event", event, (result) => {
      if (result.success) {
        console.log("Evento inviato alla finestra in-game con successo");
      } else {
        console.error("Errore nell'inviare l'evento alla finestra in-game:", result.error);
      }
    });
  }

  public onClockTick(currentGameTime: number) {
    this.handleCannonWaveTimings(currentGameTime);
    this.checkDragonRespawnTimer(currentGameTime);
    this.checkBaronRespawnTimer(currentGameTime);
  }

  private cannonStopSeconds(): number {
    return this.controller.settings.cannonStopMinute * 60;
  }

  public handleCannonWaveTimings(currentGameTime: number) {
    for (const waveTime of SIEGE_WAVE_TIMES) {
      if (this.announcedSiegeWaves.has(waveTime)) {
        continue;
      }
      const elapsed = currentGameTime - waveTime;
      if (elapsed < 0) {
        break;
      }
      this.announcedSiegeWaves.add(waveTime);
      const settings = this.controller.settings;
      if (elapsed <= SIEGE_ALERT_WINDOW_SECONDS && settings.cannonWave && waveTime <= this.cannonStopSeconds()) {
        playAudio(kAlerts.cannonWave);
        console.log(`Siege minion spawn al minuto ${formatTime(waveTime)}`);
      }
    }
  }

  private nextCannonTime(currentGameTime: number): number | null {
    const stop = this.cannonStopSeconds();
    const next = SIEGE_WAVE_TIMES.find(t => t > currentGameTime);
    return next !== undefined && next <= stop ? next : null;
  }

  public handleJungleCampsInfoUpdate(jungleCampsData: any) {
    console.log('Aggiornamento jungle_camps:', jungleCampsData);
    for (const campKey in jungleCampsData) {
      const campInfo = JSON.parse(jungleCampsData[campKey]);
      const campName: string = campInfo.name;
      const alive: boolean = campInfo.alive === true || campInfo.alive === 'true';

      const previousAlive = this.campAlive.get(campName);
      this.campAlive.set(campName, alive);

      if (campName === "Dragon") {
        this.handleDragonCamp(alive);
        continue;
      }

      if (campName === "Baron") {
        this.handleBaronCamp(alive);
        continue;
      }

      const isEpicCamp = campName === "VoidGrubs" || campName === "Rift Herald";
      const wasDead = previousAlive === false ||
        (previousAlive === undefined && (isEpicCamp || this.controller.lastMatchClockTime <= CAMP_INITIAL_SPAWN_WINDOW_SECONDS));
      if (!alive || !wasDead) {
        continue;
      }

      this.handleCampSpawn(campName);
    }
  }

  private handleDragonCamp(alive: boolean) {
    if (alive && !this.dragonAlive) {
      console.log("Il Drago è spawnato!");
      if (this.controller.settings.dragon) {
        playAudio(kAlerts.dragonSpawn);
      }
    } else if (!alive && this.dragonAlive) {
      console.log("Il Drago è stato ucciso!");
    }
    this.dragonAlive = alive;
  }

  private handleBaronCamp(alive: boolean) {
    if (alive && !this.baronAlive) {
      console.log("Il Baron è spawnato!");
      if (this.controller.settings.baron) {
        playAudio(kAlerts.baronSpawn);
      }
    }
    this.baronAlive = alive;
  }

  private isAllySide(campName: string): boolean {
    return (this.controller.team === "ORDER" && campName.includes("West")) ||
      (this.controller.team === "CHAOS" && campName.includes("East"));
  }

  private handleCampSpawn(campName: string) {
    const settings = this.controller.settings;

    if (campName.startsWith("Red") || campName.startsWith("Blue")) {
      const isRed = campName.startsWith("Red");
      if (!(isRed ? settings.redBuff : settings.blueBuff)) {
        return;
      }
      const ally = this.isAllySide(campName);
      if (!ally && !settings.enemyBuffs) {
        return;
      }
      console.log(`Il campo ${campName} è spawnato!`);
      if (isRed) {
        playAudio(ally ? kAlerts.redSpawn : kAlerts.enemyRedSpawn);
      } else {
        playAudio(ally ? kAlerts.blueSpawn : kAlerts.enemyBlueSpawn);
      }
      return;
    }

    switch (campName) {
      case "Scuttle Crab River Bot side":
        if (settings.scuttleBot) {
          playAudio(kAlerts.scuttleBotSpawn);
        }
        break;
      case "Scuttle Crab River Top side":
        if (settings.scuttleTop) {
          playAudio(kAlerts.scuttleTopSpawn);
        }
        break;
      case "VoidGrubs":
        if (settings.voidgrubs) {
          playAudio(kAlerts.voidgrubsSpawn);
        }
        break;
      case "Rift Herald":
        if (settings.riftHerald) {
          playAudio(kAlerts.riftHeraldSpawn);
        }
        break;
      default:
        return;
    }
    console.log(`Il campo ${campName} è spawnato!`);
  }

  public handleGoldInfoUpdate(rawGold: unknown) {
    const gold = this.parseGold(rawGold);
    if (gold === null) {
      return;
    }
    this.currentGold = gold;

    const settings = this.controller.settings;
    if (gold >= settings.goldThreshold && !this.goldAlertSent) {
      this.goldAlertSent = true;
      if (settings.gold) {
        playAudio(kAlerts.gold);
      }
    } else if (gold < settings.goldThreshold) {
      this.goldAlertSent = false;
    }
  }

  private parseGold(rawGold: unknown): number | null {
    if (typeof rawGold === 'number') {
      return rawGold;
    }
    if (typeof rawGold !== 'string' || rawGold === '') {
      return null;
    }
    try {
      const parsed = JSON.parse(rawGold);
      if (typeof parsed === 'number') {
        return parsed;
      }
      if (parsed && parsed.gold !== undefined && !isNaN(Number(parsed.gold))) {
        return Number(parsed.gold);
      }
    } catch (error) {
      console.error('Errore nel parsing del gold:', error);
    }
    return null;
  }

  private parseLiveEvents(eventsData: unknown): any[] {
    const parsed = typeof eventsData === 'string' ? JSON.parse(eventsData) : eventsData;
    if (Array.isArray(parsed)) {
      return parsed;
    }
    if (parsed && Array.isArray((parsed as any).Events)) {
      return (parsed as any).Events;
    }
    return [];
  }

  public handleLiveClientData(eventsData: unknown) {
    try {
      const events = this.parseLiveEvents(eventsData);
      events.forEach((gameEvent: any) => {
        if (this.processedEventIds.has(gameEvent.EventID)) {
          return;
        }
        this.processedEventIds.add(gameEvent.EventID);
        console.log('Evento ricevuto da live_client_data:', gameEvent);

        const isPastEvent = this.controller.lastMatchClockTime - gameEvent.EventTime > PAST_EVENT_TOLERANCE_SECONDS;
        switch (gameEvent.EventName) {
          case "DragonKill":
            this.handleDragonKill(gameEvent, isPastEvent);
            break;
          case "BaronKill":
            this.handleBaronKill(gameEvent, isPastEvent);
            break;
        }
      });
    } catch (error) {
      console.error('Errore nella gestione di live_client_data events:', error);
    }
  }

  public handleDragonKill(gameEvent: any, silent: boolean = false) {
    const killTime: number = gameEvent.EventTime;
    let respawnDelay = DRAKE_RESPAWN_SECONDS;

    if (gameEvent.DragonType === "Elder") {
      respawnDelay = ELDER_RESPAWN_SECONDS;
    } else {
      const killerTeam = getTeamByRiotId(gameEvent.KillerName, this.controller.players);
      if (killerTeam) {
        const count = (this.drakesByTeam.get(killerTeam) ?? 0) + 1;
        this.drakesByTeam.set(killerTeam, count);
        if (count >= DRAKES_FOR_SOUL) {
          respawnDelay = ELDER_RESPAWN_SECONDS;
        }
      } else {
        console.warn(`Team non trovato per il killer del drago: ${gameEvent.KillerName}`);
      }
    }

    this.dragonAlive = false;
    this.nextDragonSpawnTime = killTime + respawnDelay;
    this.nextDragonIsElder = respawnDelay === ELDER_RESPAWN_SECONDS;
    this.dragonOneMinuteAlertSent = false;
    console.log(`Drago (${gameEvent.DragonType}) ucciso al minuto ${formatTime(killTime)}. Prossimo respawn al minuto ${formatTime(this.nextDragonSpawnTime)}.`);
    if (!silent && this.controller.settings.dragon) {
      playAudio(kAlerts.dragonSlain);
    }
  }

  public handleBaronKill(gameEvent: any, silent: boolean = false) {
    const killTime: number = gameEvent.EventTime;
    this.baronAlive = false;
    this.nextBaronSpawnTime = killTime + BARON_RESPAWN_SECONDS;
    this.baronOneMinuteAlertSent = false;
    console.log(`Baron ucciso al minuto ${formatTime(killTime)}. Prossimo respawn al minuto ${formatTime(this.nextBaronSpawnTime)}.`);
    if (!silent && this.controller.settings.baron) {
      playAudio(kAlerts.baronSlain);
    }
  }

  public checkDragonRespawnTimer(currentGameTime: number) {
    const timeUntilNextDragonSpawn = this.nextDragonSpawnTime - currentGameTime;

    if (timeUntilNextDragonSpawn <= ONE_MINUTE_SECONDS && timeUntilNextDragonSpawn > 0 && !this.dragonOneMinuteAlertSent) {
      this.dragonOneMinuteAlertSent = true;
      if (this.controller.settings.dragon) {
        console.log("Il Drago respawnerà tra un minuto!");
        playAudio(kAlerts.dragonOneMinute);
      }
    }
  }

  public checkBaronRespawnTimer(currentGameTime: number) {
    const timeUntilNextBaronSpawn = this.nextBaronSpawnTime - currentGameTime;

    if (timeUntilNextBaronSpawn <= ONE_MINUTE_SECONDS && timeUntilNextBaronSpawn > 0 && !this.baronOneMinuteAlertSent) {
      this.baronOneMinuteAlertSent = true;
      if (this.controller.settings.baron) {
        console.log("Il Baron respawnerà tra un minuto!");
        playAudio(kAlerts.baronOneMinute);
      }
    }
  }

  public getTimers(muted: boolean): ObjectiveTimers {
    const clock = this.controller.lastMatchClockTime;
    return {
      clock,
      team: this.controller.team,
      nextDragon: this.dragonAlive ? null : this.nextDragonSpawnTime,
      nextDragonIsElder: this.nextDragonIsElder,
      dragonAlive: this.dragonAlive,
      nextBaron: this.baronAlive ? null : this.nextBaronSpawnTime,
      baronAlive: this.baronAlive,
      nextCannon: this.controller.settings.cannonWave ? this.nextCannonTime(clock) : null,
      gold: this.currentGold,
      muted,
    };
  }
}
