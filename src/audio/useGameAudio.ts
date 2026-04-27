import { useEffect, useRef } from 'react';
import type { GameControllerSnapshot } from '../controller';
import type { MotionProfile } from '../renderer/motion';
import { createAudioCuePlan, shouldPlayRejectCue, type AudioCue } from './model';

interface GameAudioOptions {
  enabled: boolean;
  snapshot: GameControllerSnapshot;
  motionProfile: MotionProfile;
}

const playTone = (
  context: AudioContext,
  {
    type,
    frequency,
    startTime,
    durationMs,
    gain = 0.04,
    endFrequency,
  }: {
    type: OscillatorType;
    frequency: number;
    startTime: number;
    durationMs: number;
    gain?: number;
    endFrequency?: number;
  },
) => {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  const endTime = startTime + durationMs / 1000;

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startTime);

  if (endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, endTime);
  }

  envelope.gain.setValueAtTime(0.0001, startTime);
  envelope.gain.exponentialRampToValueAtTime(gain, startTime + 0.02);
  envelope.gain.exponentialRampToValueAtTime(0.0001, endTime);

  oscillator.connect(envelope);
  envelope.connect(context.destination);
  oscillator.start(startTime);
  oscillator.stop(endTime + 0.02);
};

const scheduleCue = (context: AudioContext, cue: AudioCue, delayMs: number) => {
  const startTime = context.currentTime + delayMs / 1000;

  switch (cue) {
    case 'reject':
      playTone(context, {
        type: 'square',
        frequency: 180,
        startTime,
        durationMs: 70,
        gain: 0.02,
      });
      break;
    case 'clear':
      playTone(context, {
        type: 'triangle',
        frequency: 420,
        startTime,
        durationMs: 90,
        gain: 0.04,
      });
      playTone(context, {
        type: 'triangle',
        frequency: 560,
        startTime: startTime + 0.05,
        durationMs: 90,
        gain: 0.032,
      });
      break;
    case 'crack':
      playTone(context, {
        type: 'square',
        frequency: 260,
        startTime,
        durationMs: 60,
        gain: 0.02,
      });
      playTone(context, {
        type: 'square',
        frequency: 220,
        startTime: startTime + 0.04,
        durationMs: 65,
        gain: 0.018,
      });
      break;
    case 'fall':
      playTone(context, {
        type: 'sine',
        frequency: 520,
        endFrequency: 240,
        startTime,
        durationMs: 150,
        gain: 0.025,
      });
      break;
    case 'win':
      playTone(context, {
        type: 'triangle',
        frequency: 520,
        startTime,
        durationMs: 120,
        gain: 0.035,
      });
      playTone(context, {
        type: 'triangle',
        frequency: 660,
        startTime: startTime + 0.09,
        durationMs: 150,
        gain: 0.03,
      });
      playTone(context, {
        type: 'sine',
        frequency: 880,
        startTime: startTime + 0.2,
        durationMs: 220,
        gain: 0.028,
      });
      break;
    case 'lose':
      playTone(context, {
        type: 'sawtooth',
        frequency: 260,
        endFrequency: 170,
        startTime,
        durationMs: 180,
        gain: 0.018,
      });
      playTone(context, {
        type: 'sine',
        frequency: 180,
        endFrequency: 120,
        startTime: startTime + 0.08,
        durationMs: 220,
        gain: 0.014,
      });
      break;
  }
};

export const useGameAudio = ({ enabled, snapshot, motionProfile }: GameAudioOptions) => {
  const contextRef = useRef<AudioContext | null>(null);
  const lastRejectInteractionIdRef = useRef(0);
  const lastTurnIdRef = useRef(0);

  useEffect(() => {
    return () => {
      const context = contextRef.current;

      if (context) {
        void context.close();
        contextRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const unlockAudio = () => {
      if (!enabled) {
        return;
      }

      const AudioContextCtor = window.AudioContext;

      if (!AudioContextCtor) {
        return;
      }

      const context = contextRef.current ?? new AudioContextCtor();
      contextRef.current = context;

      if (context.state !== 'running') {
        void context.resume();
      }
    };

    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio);

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, [enabled]);

  useEffect(() => {
    const context = contextRef.current;

    if (!context) {
      return;
    }

    if (enabled && context.state === 'suspended') {
      void context.resume();
    }

    if (!enabled && context.state === 'running') {
      void context.suspend();
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const context = contextRef.current;

    if (!context || context.state !== 'running') {
      return;
    }

    if (shouldPlayRejectCue(snapshot) && snapshot.interactionId > lastRejectInteractionIdRef.current) {
      lastRejectInteractionIdRef.current = snapshot.interactionId;
      scheduleCue(context, 'reject', 0);
      return;
    }

    if (snapshot.pendingEvents.length === 0 || snapshot.turnId <= lastTurnIdRef.current) {
      return;
    }

    lastTurnIdRef.current = snapshot.turnId;

    createAudioCuePlan(snapshot.pendingEvents, motionProfile).forEach((item) => {
      scheduleCue(context, item.cue, item.delayMs);
    });
  }, [enabled, motionProfile, snapshot]);
};
