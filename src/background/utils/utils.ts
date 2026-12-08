// background/utils.ts

function matchesPlayer(name: string, player: any): boolean {
  return player.riotId === name || player.summonerName === name || player.riotIdGameName === name;
}

export function getTeamByRiotId(riotId: string, players: any[]): string | null {
  const player = players.find(p => matchesPlayer(riotId, p));
  return player ? player.team : null;
}

  export function delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  export function formatTime(timeInSeconds: number): string {
    const minutes = Math.floor(timeInSeconds / 60);
    const seconds = Math.floor(timeInSeconds % 60);
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  }
  