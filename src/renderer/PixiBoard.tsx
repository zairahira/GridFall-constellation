import { useEffect, useEffectEvent, useRef } from 'react';
import type { GameControllerSnapshot } from '../controller';
import type { Position } from '../engine';
import { PixiBoardRenderer } from './boardRenderer';
import type { MotionProfile } from './motion';

interface PixiBoardProps {
  snapshot: GameControllerSnapshot;
  onCellTap: (position: Position) => void;
  onTurnAnimationComplete: () => void;
  motionProfile: MotionProfile;
}

export const PixiBoard = ({
  snapshot,
  onCellTap,
  onTurnAnimationComplete,
  motionProfile,
}: PixiBoardProps) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<PixiBoardRenderer | null>(null);
  const handleCellTap = useEffectEvent((position: Position) => {
    onCellTap(position);
  });
  const handleTurnAnimationComplete = useEffectEvent(() => {
    onTurnAnimationComplete();
  });

  useEffect(() => {
    const host = hostRef.current;

    if (!host) {
      return;
    }

    const renderer = new PixiBoardRenderer({
      onCellTap: handleCellTap,
      onTurnAnimationComplete: handleTurnAnimationComplete,
      motionProfile,
    });
    let disposed = false;
    let mounted = false;

    void renderer
      .mount(host)
      .then(() => {
        mounted = true;

        if (disposed) {
          renderer.destroy();
          return;
        }

        rendererRef.current = renderer;
        renderer.update(snapshot);
      })
      .catch((error) => {
        if (!disposed) {
          console.error('Failed to initialize Pixi board renderer.', error);
        }
      });

    return () => {
      disposed = true;
      rendererRef.current = null;

      if (mounted) {
        renderer.destroy();
      }
    };
  }, []);

  useEffect(() => {
    rendererRef.current?.update(snapshot);
  }, [snapshot]);

  useEffect(() => {
    rendererRef.current?.setMotionProfile(motionProfile);
  }, [motionProfile]);

  return <div ref={hostRef} className="board-stage" />;
};
