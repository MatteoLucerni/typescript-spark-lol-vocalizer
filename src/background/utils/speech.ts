// src/speech.ts

export interface AlertSound {
  filename?: string;
  text: string;
}

export const kAlerts = {
  windowLoaded: { filename: 'window-loaded.mp3', text: 'Spark ready' },
  cannonWave: { filename: 'cannon-wave.mp3', text: 'Cannon wave' },
  redSpawn: { filename: 'red-spawn.mp3', text: 'Red buff spawned' },
  enemyRedSpawn: { filename: 'enemy-red-spawn.mp3', text: 'Enemy red buff spawned' },
  blueSpawn: { filename: 'blue-spawn.mp3', text: 'Blue buff spawned' },
  enemyBlueSpawn: { filename: 'enemy-blue-spawn.mp3', text: 'Enemy blue buff spawned' },
  scuttleBotSpawn: { filename: 'scuttle-bot-spawn.mp3', text: 'Bot scuttle spawned' },
  scuttleTopSpawn: { filename: 'scuttle-top-spawn.mp3', text: 'Top scuttle spawned' },
  dragonSpawn: { filename: 'dragon.mp3', text: 'Dragon spawned' },
  dragonSlain: { filename: 'dragon-slain.mp3', text: 'Dragon slain' },
  dragonOneMinute: { filename: 'one-min-drake.mp3', text: 'Dragon in one minute' },
  baronSpawn: { filename: 'baron-spawn.mp3', text: 'Baron spawned' },
  baronSlain: { filename: 'nashor-slain.mp3', text: 'Baron slain' },
  baronOneMinute: { filename: 'one-min-nashor.mp3', text: 'Baron in one minute' },
  voidgrubsSpawn: { filename: 'voidgrubs-spawn.mp3', text: 'Voidgrubs spawned' },
  riftHeraldSpawn: { filename: 'rift-herald-spawn.mp3', text: 'Rift Herald spawned' },
  gold: { filename: 'gold.mp3', text: 'Gold ready' },
};

let muted = false;

export function setMuted(value: boolean) {
  muted = value;
}

export function isMuted(): boolean {
  return muted;
}

function sendAudio(sound: AlertSound) {
  overwolf.windows.sendMessage(
    "in_game",
    "play_audio",
    sound,
    (result) => {
      if (!result.success) {
        console.error(`Errore nell'invio del messaggio per riprodurre ${sound.filename ?? sound.text}:`, result.error);
      }
    }
  );
}

function playAudio(sound: AlertSound, force: boolean = false) {
  if (muted && !force) {
    console.log(`Avviso silenziato: ${sound.text}`);
    return;
  }
  sendAudio(sound);
}

export { playAudio };
