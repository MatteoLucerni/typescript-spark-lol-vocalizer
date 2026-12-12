export const sampleKeys = ['dragonOneMinute', 'baronSpawn', 'voidgrubsSpawn', 'cannonWave', 'redSpawn', 'pickTurn'];

export const phrases = {
  en: {
    dragonOneMinute: 'Dragon spawns in one minute.',
    baronSpawn: 'Baron is up.',
    voidgrubsSpawn: 'Grubs are up.',
    cannonWave: 'Cannon wave incoming.',
    redSpawn: 'Your red buff is up.',
    pickTurn: 'Your turn to pick.',
  },
  it: {
    dragonOneMinute: 'Il drago spawna tra un minuto.',
    baronSpawn: 'Il Baron è spawnato.',
    voidgrubsSpawn: 'I Voidgrubs sono spawnati.',
    cannonWave: 'Arriva la wave col cannone.',
    redSpawn: 'Il nostro red è spawnato.',
    pickTurn: 'Tocca a te pickare.',
  },
  es: {
    dragonOneMinute: 'El dragón spawnea en un minuto.',
    baronSpawn: 'El Barón ha spawneado.',
    voidgrubsSpawn: 'Las larvas han spawneado.',
    cannonWave: 'Llega la oleada de cañón.',
    redSpawn: 'Tu rojo ha spawneado.',
    pickTurn: 'Te toca pickear.',
  },
  fr: {
    dragonOneMinute: 'Le drake pop dans une minute.',
    baronSpawn: 'Le Nashor est pop.',
    voidgrubsSpawn: 'Les larves sont pop.',
    cannonWave: 'La vague canon arrive.',
    redSpawn: 'Ton buff rouge est pop.',
    pickTurn: "C'est à toi de pick.",
  },
  de: {
    dragonOneMinute: 'Der Drache spawnt in einer Minute.',
    baronSpawn: 'Der Baron ist gespawnt.',
    voidgrubsSpawn: 'Die Grubs sind gespawnt.',
    cannonWave: 'Die Kanonenwelle kommt.',
    redSpawn: 'Dein Red Buff ist gespawnt.',
    pickTurn: 'Dein Pick ist dran.',
  },
  'pt-br': {
    dragonOneMinute: 'O drag nasce em um minuto.',
    baronSpawn: 'O Barão nasceu.',
    voidgrubsSpawn: 'As larvas nasceram.',
    cannonWave: 'A tropa de canhão está chegando.',
    redSpawn: 'Seu red nasceu.',
    pickTurn: 'Sua vez de pickar.',
  },
};

export const allCalloutsEn = [
  { group: 'Objectives', text: 'Dragon spawns in one minute.', when: '60 seconds before Dragon or Elder' },
  { group: 'Objectives', text: 'Dragon is up.', when: 'Dragon spawns' },
  { group: 'Objectives', text: 'Dragon has been taken.', when: 'Either team takes Dragon' },
  { group: 'Objectives', text: 'Grubs are up.', when: 'Voidgrubs spawn' },
  { group: 'Objectives', text: 'Herald is up.', when: 'Rift Herald spawns' },
  { group: 'Objectives', text: 'Baron spawns in one minute.', when: '60 seconds before Baron Nashor' },
  { group: 'Objectives', text: 'Baron is up.', when: 'Baron Nashor spawns' },
  { group: 'Objectives', text: 'Baron has been taken.', when: 'Either team takes Baron' },
  { group: 'Jungle camps', text: 'Your red buff is up.', when: 'Your Red Brambleback respawns' },
  { group: 'Jungle camps', text: 'Your blue buff is up.', when: 'Your Blue Sentinel respawns' },
  { group: 'Jungle camps', text: 'Your red and blue buffs are up.', when: 'Both your buffs respawn together' },
  { group: 'Jungle camps', text: 'Several camps are up, check the map.', when: 'Three or more camps spawn together' },
  { group: 'Scuttle', text: 'Bot scuttle is up.', when: 'Bottom river Scuttle Crab spawns' },
  { group: 'Scuttle', text: 'Top scuttle is up.', when: 'Top river Scuttle Crab spawns' },
  { group: 'Scuttle', text: 'Both scuttles are up.', when: 'Both Scuttle Crabs spawn together' },
  { group: 'Waves', text: 'Cannon wave incoming.', when: 'A wave with a cannon minion spawns' },
  { group: 'Economy', text: 'You have gold to spend.', when: 'You reach your gold threshold' },
  { group: 'Key deaths', text: 'Enemy jungler is dead.', when: 'The enemy jungler dies. The notice shows the respawn time' },
  { group: 'Key deaths', text: 'Your lane opponent is dead.', when: 'The enemy in your role dies' },
  { group: 'Key deaths', text: 'Our jungler is dead.', when: 'Your jungler dies, unless you are the jungler' },
  { group: 'Key deaths', text: 'Enemy jungler respawns soon.', when: '10 seconds (configurable) before the enemy jungler is back' },
  { group: 'Turrets and inhibitors', text: 'Enemy mid turret is down.', when: 'A turret falls in your lane, or in any lane if you choose so' },
  { group: 'Turrets and inhibitors', text: 'Our mid inhibitor is down.', when: 'An inhibitor falls' },
  { group: 'Turrets and inhibitors', text: 'Our mid inhibitor respawns soon.', when: 'Shortly before an inhibitor is back' },
  { group: 'Laning', text: 'Gank window.', when: 'Once at 2:45 (configurable), when first jungle clears usually end. Not for junglers' },
  { group: 'Laning', text: 'CS on target.', when: 'At 10, 15 and 20 minutes (configurable), if your CS meets your target per minute' },
  { group: 'Laning', text: 'CS below target.', when: 'At the same checks, if your CS is under your target' },
  { group: 'Laning', text: 'Ultimate ready.', when: 'Your own ultimate is back after a cooldown of at least 60 seconds (configurable)' },
  { group: 'Champ select', text: 'Your turn to ban.', when: 'Your ban starts' },
  { group: 'Champ select', text: 'Your turn to pick.', when: 'Your pick starts' },
  { group: 'App', text: 'Callouts muted.', when: 'You press the mute hotkey' },
  { group: 'App', text: 'Callouts on.', when: 'You press it again' },
];

export const objectives = [
  { name: 'Dragon (elemental drake)', first: '5:00', respawn: '5:00 after it is taken', spark: 'One minute warning, spawn, taken' },
  { name: 'Elder Dragon', first: 'After a team takes its 4th drake (Dragon Soul)', respawn: '6:00 after it is taken', spark: 'One minute warning, spawn, taken' },
  { name: 'Voidgrubs', first: '8:00', respawn: 'Once per game', spark: 'Spawn' },
  { name: 'Rift Herald', first: '15:00', respawn: 'Once per game', spark: 'Spawn' },
  { name: 'Baron Nashor', first: '20:00', respawn: '6:00 after it is taken', spark: 'One minute warning, spawn, taken' },
];

function range(start, end, step) {
  const values = [];
  for (let t = start; t <= end; t += step) {
    values.push(t);
  }
  return values;
}

export const cannonWaveTimes = [
  ...range(90, 810, 90),
  ...range(865, 1465, 50),
  ...range(1515, 1790, 25),
  ...range(1810, 2400, 20),
];

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}
