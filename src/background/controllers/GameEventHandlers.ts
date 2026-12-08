// background/GameEventHandlers.ts

import { playAudio } from '../utils/speech';
import { formatTime, getTeamByRiotId } from '../utils/utils';
import { BackgroundController } from './BackgroundController';

const SIEGE_ALERT_WINDOW_SECONDS = 5;
const CAMP_INITIAL_SPAWN_WINDOW_SECONDS = 180;
const DRAKE_RESPAWN_SECONDS = 300;
const ELDER_RESPAWN_SECONDS = 360;
const DRAKES_FOR_SOUL = 4;
const PAST_EVENT_TOLERANCE_SECONDS = 10;

function buildSiegeWaveTimes(): number[] {
  const times: number[] = [];
  for (let t = 90; t <= 810; t += 90) {
    times.push(t);
  }
  for (let t = 865; t <= 1200; t += 50) {
    times.push(t);
  }
  return times;
}

const SIEGE_WAVE_TIMES = buildSiegeWaveTimes();

export class GameEventHandlers {
  private controller: BackgroundController; // Riferimento a BackgroundController

  private announcedSiegeWaves = new Set<number>();
  private campAlive = new Map<string, boolean>();
  private processedEventIds = new Set<number>();
  private drakesByTeam = new Map<string, number>();

  constructor(controller: BackgroundController) {
    this.controller = controller;
  }

  public reset() {
    this.announcedSiegeWaves.clear();
    this.campAlive.clear();
    this.processedEventIds.clear();
    this.drakesByTeam.clear();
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
      if (elapsed <= SIEGE_ALERT_WINDOW_SECONDS && this.controller.alertsEnabled.cannonWave) {
        playAudio('cannon-wave.mp3');
        console.log(`Siege minion spawn al minuto ${formatTime(waveTime)}`);
      }
    }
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
        if (alive && !this.controller.isDragonSpawned) {
          console.log("Il Drago è spawnato!");
          playAudio('dragon.mp3');
          this.controller.isDragonSpawned = true;
        } else if (!alive && this.controller.isDragonSpawned) {
          console.log("Il Drago è stato ucciso!");
          this.controller.isDragonSpawned = false;
        }
        continue;
      }

      const wasDead = previousAlive === false ||
        (previousAlive === undefined && this.controller.lastMatchClockTime <= CAMP_INITIAL_SPAWN_WINDOW_SECONDS);
      if (!alive || !wasDead) {
        continue;
      }

      this.handleCampSpawn(campName);
    }
  }

  private isAllySide(campName: string): boolean {
    return (this.controller.team === "ORDER" && campName.includes("West")) ||
      (this.controller.team === "CHAOS" && campName.includes("East"));
  }

  private handleCampSpawn(campName: string) {
    const alerts = this.controller.alertsEnabled;

    if (campName.startsWith("Red")) {
      console.log(`Il campo ${campName} è spawnato!`);
      if (alerts.redBuff) {
        playAudio(this.isAllySide(campName) ? 'red-spawn.mp3' : 'enemy-red-spawn.mp3');
      }
    } else if (campName.startsWith("Blue")) {
      console.log(`Il campo ${campName} è spawnato!`);
      if (alerts.blueBuff) {
        playAudio(this.isAllySide(campName) ? 'blue-spawn.mp3' : 'enemy-blue-spawn.mp3');
      }
    } else if (campName === "Scuttle Crab River Bot side") {
      console.log(`Il campo ${campName} è spawnato!`);
      if (alerts.scuttleBot) {
        playAudio('scuttle-bot-spawn.mp3');
      }
    } else if (campName === "Scuttle Crab River Top side") {
      console.log(`Il campo ${campName} è spawnato!`);
      if (alerts.scuttleTop) {
        playAudio('scuttle-top-spawn.mp3');
      }
    }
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
        if (gameEvent.EventName === "DragonKill") {
          this.handleDragonKill(gameEvent, isPastEvent);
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

    this.controller.lastDragonKillTime = killTime;
    this.controller.nextDragonSpawnTime = killTime + respawnDelay;
    this.controller.alertSentForNextDragon = false;
    console.log(`Drago (${gameEvent.DragonType}) ucciso al minuto ${formatTime(killTime)}. Prossimo respawn al minuto ${formatTime(this.controller.nextDragonSpawnTime)}.`);
    if (!silent) {
      playAudio('dragon-slain.mp3');
    }
  }

  public checkDragonRespawnTimer(currentGameTime: number) {
    const timeUntilNextDragonSpawn = this.controller.nextDragonSpawnTime - currentGameTime;

    if (timeUntilNextDragonSpawn <= 60 && timeUntilNextDragonSpawn > 0 && !this.controller.alertSentForNextDragon) {
      this.controller.alertSentForNextDragon = true;
      this.sendDragonSpawnAlert();
    }

    if (timeUntilNextDragonSpawn <= 0) {
      this.controller.alertSentForNextDragon = false;
    }
  }

  public sendDragonSpawnAlert() {
    console.log("Il Drago respawnerà tra un minuto!");
    playAudio('one-min-drake.mp3');
  }
}
