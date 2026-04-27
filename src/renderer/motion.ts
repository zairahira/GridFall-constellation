export interface MotionProfile {
  reducedMotion: boolean;
  clearDurationMs: number;
  fallDurationMs: number;
  endDurationMs: number;
  invalidTapDurationMs: number;
  unlockDelayMs: number;
  audioStepMs: number;
}

export const createMotionProfile = (reducedMotion: boolean): MotionProfile =>
  reducedMotion
    ? {
        reducedMotion: true,
        clearDurationMs: 80,
        fallDurationMs: 130,
        endDurationMs: 100,
        invalidTapDurationMs: 140,
        unlockDelayMs: 380,
        audioStepMs: 55,
      }
    : {
        reducedMotion: false,
        clearDurationMs: 210,
        fallDurationMs: 320,
        endDurationMs: 260,
        invalidTapDurationMs: 280,
        unlockDelayMs: 900,
        audioStepMs: 110,
      };
