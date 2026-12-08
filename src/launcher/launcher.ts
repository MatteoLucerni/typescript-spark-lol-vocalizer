import { acceptReadyCheck } from './autoaccept';

  const kLauncherClassId = 10902;

  export function delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  export class LauncherController {
    private static _instance: LauncherController;

    private autoAcceptEnabled = true;
    private autoAcceptDelaySeconds = 5;
    private currentPhase: string | null = null;
    private running = false;
  
    private constructor() {
      console.trace('lc constructor called');
    }
  
    public static instance(): LauncherController {
      if (!LauncherController._instance) {
        LauncherController._instance = new LauncherController();
      }
  
      return LauncherController._instance;
    }

    public setAutoAccept(status: boolean, delaySeconds: number) {
      this.autoAcceptEnabled = status;
      this.autoAcceptDelaySeconds = delaySeconds;
    }

    private async setRequiredFeaturesWithRetry(requiredFeatures: string[], delayMs: number = 5000): Promise<void> {
        while (true) {
          try {
            await this.setRequiredFeatures(requiredFeatures);
            console.log('Features richieste impostate con successo:', requiredFeatures);
            return;
          } catch (error) {
            await delay(delayMs);
          }
        }
      }
    
      private setRequiredFeatures(requiredFeatures: string[]): Promise<void> {
        return new Promise((resolve, reject) => {
        overwolf.games.launchers.events.setRequiredFeatures(kLauncherClassId, requiredFeatures, (result) => {
            if (result.success) {
                resolve();
              } else {
                reject(result.error);
              }
            });
        });
      }
    
  
    public async run() {
        if (this.running) {
          return;
        }
        this.running = true;

        overwolf.games.launchers.events.onInfoUpdates.addListener((info) => {
            if (info && info.info && info.info.game_flow) {
                const gameFlowPhase = info.info.game_flow.phase;
                this.currentPhase = gameFlowPhase;

                if (gameFlowPhase === "ReadyCheck" && this.autoAcceptEnabled) {
                  console.log("Game is in ReadyCheck phase!");
                  acceptReadyCheck(this.autoAcceptDelaySeconds, () => this.autoAcceptEnabled && this.currentPhase === "ReadyCheck");
               }
            }
        });

        overwolf.games.launchers.onTerminated.addListener(() => {
            this.currentPhase = null;
        });

        overwolf.games.launchers.onLaunched.addListener(() => {
            this.setRequiredFeaturesWithRetry(['game_info', 'game_flow', 'lobby_info']);
        });

        await this.setRequiredFeaturesWithRetry(['game_info', 'game_flow', 'lobby_info']);
    }

  }
