export interface AlertSound {
  filename?: string;
  text: string;
}

export const kAlerts = {
  appReady: { filename: 'window-loaded.mp3', text: 'Spark ready' },
  cannonWave: { filename: 'cannon-wave.mp3', text: 'Cannon wave' },
  redSpawn: { filename: 'red-spawn.mp3', text: 'Red buff spawned' },
  enemyRedSpawn: { filename: 'enemy-red-spawn.mp3', text: 'Enemy red buff spawned' },
  blueSpawn: { filename: 'blue-spawn.mp3', text: 'Blue buff spawned' },
  enemyBlueSpawn: { filename: 'enemy-blue-spawn.mp3', text: 'Enemy blue buff spawned' },
  scuttleBotSpawn: { filename: 'scuttle-bot-spawn.mp3', text: 'Bot scuttle spawned' },
  scuttleTopSpawn: { filename: 'scuttle-top-spawn.mp3', text: 'Top scuttle spawned' },
  scuttleBothSpawn: { text: 'Both scuttles spawned' },
  buffsSpawn: { text: 'Your buffs spawned' },
  enemyBuffsSpawn: { text: 'Enemy buffs spawned' },
  campsSpawn: { text: 'Several camps spawned' },
  dragonSpawn: { filename: 'dragon.mp3', text: 'Dragon spawned' },
  dragonSlain: { filename: 'dragon-slain.mp3', text: 'Dragon slain' },
  dragonOneMinute: { filename: 'one-min-drake.mp3', text: 'Dragon in one minute' },
  baronSpawn: { filename: 'baron-spawn.mp3', text: 'Baron spawned' },
  baronSlain: { filename: 'nashor-slain.mp3', text: 'Baron slain' },
  baronOneMinute: { filename: 'one-min-nashor.mp3', text: 'Baron in one minute' },
  voidgrubsSpawn: { filename: 'voidgrubs-spawn.mp3', text: 'Voidgrubs spawned' },
  riftHeraldSpawn: { filename: 'rift-herald-spawn.mp3', text: 'Rift Herald spawned' },
  gold: { filename: 'gold.mp3', text: 'Gold ready' },
  enemyJunglerDead: { text: 'Enemy jungler dead' },
  laneOpponentDead: { text: 'Lane opponent dead' },
  allyJunglerDead: { text: 'Our jungler dead' },
  enemyJunglerRespawnSoon: { text: 'Enemy jungler respawns soon' },
  allyTopTurret: { text: 'Our top turret fell' },
  allyMidTurret: { text: 'Our mid turret fell' },
  allyBotTurret: { text: 'Our bot turret fell' },
  allyNexusTurret: { text: 'Our nexus turret fell' },
  enemyTopTurret: { text: 'Enemy top turret fell' },
  enemyMidTurret: { text: 'Enemy mid turret fell' },
  enemyBotTurret: { text: 'Enemy bot turret fell' },
  enemyNexusTurret: { text: 'Enemy nexus turret fell' },
  allyTopInhibitor: { text: 'Our top inhibitor down' },
  allyMidInhibitor: { text: 'Our mid inhibitor down' },
  allyBotInhibitor: { text: 'Our bot inhibitor down' },
  enemyTopInhibitor: { text: 'Enemy top inhibitor down' },
  enemyMidInhibitor: { text: 'Enemy mid inhibitor down' },
  enemyBotInhibitor: { text: 'Enemy bot inhibitor down' },
  allyTopInhibitorSoon: { text: 'Our top inhibitor respawns soon' },
  allyMidInhibitorSoon: { text: 'Our mid inhibitor respawns soon' },
  allyBotInhibitorSoon: { text: 'Our bot inhibitor respawns soon' },
  enemyTopInhibitorSoon: { text: 'Enemy top inhibitor respawns soon' },
  enemyMidInhibitorSoon: { text: 'Enemy mid inhibitor respawns soon' },
  enemyBotInhibitorSoon: { text: 'Enemy bot inhibitor respawns soon' },
  gankWindow: { text: 'Watch for ganks' },
  csOnTarget: { text: 'CS on target' },
  csBelowTarget: { text: 'CS below target' },
  ultimateReady: { text: 'Ultimate ready' },
  redStillUp: { text: 'Red buff still up' },
  blueStillUp: { text: 'Blue buff still up' },
  scuttleBotStillUp: { text: 'Bot scuttle still up' },
  scuttleTopStillUp: { text: 'Top scuttle still up' },
  scuttleBothStillUp: { text: 'Both scuttles still up' },
  buffsStillUp: { text: 'Your buffs still up' },
  dragonStillUp: { text: 'Dragon still up' },
  baronStillUp: { text: 'Baron still up' },
  riftHeraldStillUp: { text: 'Rift Herald still up' },
  voidgrubsStillUp: { text: 'Voidgrubs still up' },
  goldStillUp: { text: 'Gold still unspent' },
  banTurn: { text: 'Your turn to ban' },
  pickTurn: { text: 'Your turn to pick' },
  muted: { text: 'Spark muted' },
  unmuted: { text: 'Spark unmuted' },
} satisfies Record<string, AlertSound>;

export type AlertKey = keyof typeof kAlerts;

export interface MergedAlert {
  parts: readonly [AlertKey, AlertKey];
  merged: AlertKey;
}

export const kMergedAlerts: readonly MergedAlert[] = [
  { parts: ['scuttleTopSpawn', 'scuttleBotSpawn'], merged: 'scuttleBothSpawn' },
  { parts: ['redSpawn', 'blueSpawn'], merged: 'buffsSpawn' },
  { parts: ['enemyRedSpawn', 'enemyBlueSpawn'], merged: 'enemyBuffsSpawn' },
  { parts: ['scuttleTopStillUp', 'scuttleBotStillUp'], merged: 'scuttleBothStillUp' },
  { parts: ['redStillUp', 'blueStillUp'], merged: 'buffsStillUp' },
];

export function mergedAlertFor(alert: AlertKey): MergedAlert | undefined {
  return kMergedAlerts.find(entry => entry.parts.includes(alert));
}

export function mergedParts(alert: AlertKey): readonly AlertKey[] | undefined {
  return kMergedAlerts.find(entry => entry.merged === alert)?.parts;
}

export const kCampSpawnAlerts: readonly AlertKey[] = ['redSpawn', 'blueSpawn', 'enemyRedSpawn', 'enemyBlueSpawn', 'scuttleTopSpawn', 'scuttleBotSpawn'];

export const kCampSummaryMinimum = 3;
