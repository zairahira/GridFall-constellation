import type { GameControllerEvent, GameControllerSnapshot } from '../controller';
import type { MotionProfile } from '../renderer/motion';

export type AudioCue = 'clear' | 'crack' | 'fall' | 'win' | 'lose' | 'reject';

export interface AudioCuePlanItem {
  cue: AudioCue;
  delayMs: number;
}

export const shouldPlayRejectCue = (snapshot: GameControllerSnapshot): boolean =>
  Boolean(snapshot.lastResolution && !snapshot.lastResolution.changed);

export const createAudioCuePlan = (
  events: GameControllerEvent[],
  motionProfile: MotionProfile,
): AudioCuePlanItem[] => {
  if (events.length === 0) {
    return [];
  }

  const plan: AudioCuePlanItem[] = [];
  let delayMs = 0;

  events.forEach((event) => {
    switch (event.type) {
      case 'clear':
        plan.push({ cue: 'clear', delayMs });
        delayMs += motionProfile.audioStepMs;
        break;
      case 'crack':
        plan.push({ cue: 'crack', delayMs });
        delayMs += motionProfile.audioStepMs;
        break;
      case 'fall':
        plan.push({ cue: 'fall', delayMs });
        delayMs += motionProfile.audioStepMs;
        break;
      case 'win':
        plan.push({ cue: 'win', delayMs });
        delayMs += motionProfile.audioStepMs;
        break;
      case 'lose':
        plan.push({ cue: 'lose', delayMs });
        delayMs += motionProfile.audioStepMs;
        break;
    }
  });

  return plan;
};
