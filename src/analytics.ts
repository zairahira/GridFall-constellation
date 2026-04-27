export type AnalyticsEvent =
  | { type: 'level_start'; levelId: string; levelName: string | undefined }
  | {
      type: 'level_complete';
      levelId: string;
      movesUsed: number;
      tilesCleared: number;
    }
  | {
      type: 'level_fail';
      levelId: string;
      reason: string;
      movesUsed: number;
      tilesCleared: number;
    }
  | { type: 'level_restart'; levelId: string };

export type AnalyticsHandler = (event: AnalyticsEvent) => void;

let _handler: AnalyticsHandler = (event) => {
  if (import.meta.env.DEV) {
    console.log('[analytics]', event.type, event);
  }
};

export const setAnalyticsHandler = (handler: AnalyticsHandler): void => {
  _handler = handler;
};

export const trackEvent = (event: AnalyticsEvent): void => {
  try {
    _handler(event);
  } catch {
    // analytics must never break gameplay
  }
};
