import { useSyncExternalStore } from 'react';
import type { GameController, GameControllerSnapshot } from './types';

export const useGameController = (controller: GameController): GameControllerSnapshot =>
  useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
