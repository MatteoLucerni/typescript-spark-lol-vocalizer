export function campPayload(name: string, alive: boolean, iconStatus = '0', vision = true): string {
  return JSON.stringify({ name, alive, vision, icon_status: iconStatus });
}

export const kActivePlayerRaw = JSON.stringify({
  level: 4,
  riotId: 'TeoHcs#EUW',
  riotIdGameName: 'TeoHcs',
  riotIdTagLine: 'EUW',
  summonerName: 'TeoHcs#EUW',
  teamRelativeColors: true,
});

export const kAllPlayersRaw = JSON.stringify([
  { championName: 'Xerath', isBot: true, riotId: 'Xerath#BOT', riotIdGameName: 'Xerath', summonerName: 'Xerath Bot', team: 'ORDER' },
  { championName: 'Kindred', isBot: false, riotId: 'TeoHcs#EUW', riotIdGameName: 'TeoHcs', summonerName: 'TeoHcs#EUW', team: 'ORDER' },
  { championName: 'Akali', isBot: true, riotId: 'Akali#BOT', riotIdGameName: 'Akali', summonerName: 'Akali Bot', team: 'CHAOS' },
]);

export function eventsPayload(events: object[]): string {
  return JSON.stringify({ Events: [{ EventID: 0, EventName: 'GameStart', EventTime: 0.02 }, ...events] });
}
