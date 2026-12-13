interface AlertSound {
  text: string;
}

export const kAlerts = {
  appReady: { text: 'Spark ready' },
  cannonWave: { text: 'Cannon wave' },
  redSpawn: { text: 'Red buff spawned' },
  enemyRedSpawn: { text: 'Enemy red buff spawned' },
  blueSpawn: { text: 'Blue buff spawned' },
  enemyBlueSpawn: { text: 'Enemy blue buff spawned' },
  scuttleBotSpawn: { text: 'Bot scuttle spawned' },
  scuttleTopSpawn: { text: 'Top scuttle spawned' },
  scuttleBothSpawn: { text: 'Both scuttles spawned' },
  buffsSpawn: { text: 'Your buffs spawned' },
  enemyBuffsSpawn: { text: 'Enemy buffs spawned' },
  campsSpawn: { text: 'Several camps spawned' },
  dragonSpawn: { text: 'Dragon spawned' },
  dragonSlain: { text: 'Dragon slain' },
  dragonOneMinute: { text: 'Dragon in one minute' },
  baronSpawn: { text: 'Baron spawned' },
  baronSlain: { text: 'Baron slain' },
  baronOneMinute: { text: 'Baron in one minute' },
  voidgrubsSpawn: { text: 'Voidgrubs spawned' },
  riftHeraldSpawn: { text: 'Rift Herald spawned' },
  gold: { text: 'Gold ready' },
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

export function isAlertKey(value: string): value is AlertKey {
  return Object.prototype.hasOwnProperty.call(kAlerts, value);
}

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
