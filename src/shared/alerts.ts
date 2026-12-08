export interface AlertSound {
  filename: string;
  text: string;
}

export const kAlerts = {
  appReady: { filename: 'appReady.mp3', text: 'Spark ready' },
  cannonWave: { filename: 'cannonWave.mp3', text: 'Cannon wave' },
  redSpawn: { filename: 'redSpawn.mp3', text: 'Red buff spawned' },
  enemyRedSpawn: { filename: 'enemyRedSpawn.mp3', text: 'Enemy red buff spawned' },
  blueSpawn: { filename: 'blueSpawn.mp3', text: 'Blue buff spawned' },
  enemyBlueSpawn: { filename: 'enemyBlueSpawn.mp3', text: 'Enemy blue buff spawned' },
  scuttleBotSpawn: { filename: 'scuttleBotSpawn.mp3', text: 'Bot scuttle spawned' },
  scuttleTopSpawn: { filename: 'scuttleTopSpawn.mp3', text: 'Top scuttle spawned' },
  dragonSpawn: { filename: 'dragonSpawn.mp3', text: 'Dragon spawned' },
  dragonSlain: { filename: 'dragonSlain.mp3', text: 'Dragon slain' },
  dragonOneMinute: { filename: 'dragonOneMinute.mp3', text: 'Dragon in one minute' },
  baronSpawn: { filename: 'baronSpawn.mp3', text: 'Baron spawned' },
  baronSlain: { filename: 'baronSlain.mp3', text: 'Baron slain' },
  baronOneMinute: { filename: 'baronOneMinute.mp3', text: 'Baron in one minute' },
  voidgrubsSpawn: { filename: 'voidgrubsSpawn.mp3', text: 'Voidgrubs spawned' },
  riftHeraldSpawn: { filename: 'riftHeraldSpawn.mp3', text: 'Rift Herald spawned' },
  gold: { filename: 'gold.mp3', text: 'Gold ready' },
  muted: { filename: 'muted.mp3', text: 'Spark muted' },
  unmuted: { filename: 'unmuted.mp3', text: 'Spark unmuted' },
} satisfies Record<string, AlertSound>;

export type AlertKey = keyof typeof kAlerts;
