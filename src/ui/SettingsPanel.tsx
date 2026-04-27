interface SettingsPanelProps {
  autoAdvance: boolean;
  soundEnabled: boolean;
  reducedMotion: boolean;
  showEventFeed: boolean;
  showDebugPanel: boolean;
  onAutoAdvanceChange: (value: boolean) => void;
  onSoundEnabledChange: (value: boolean) => void;
  onReducedMotionChange: (value: boolean) => void;
  onShowEventFeedChange: (value: boolean) => void;
  onShowDebugPanelChange: (value: boolean) => void;
}

export const SettingsPanel = ({
  autoAdvance,
  soundEnabled,
  reducedMotion,
  showEventFeed,
  showDebugPanel,
  onAutoAdvanceChange,
  onSoundEnabledChange,
  onReducedMotionChange,
  onShowEventFeedChange,
  onShowDebugPanelChange,
}: SettingsPanelProps) => (
  <section className="panel settings-panel">
    <div className="settings-heading">
      <p className="eyebrow">Settings</p>
      <h2>Session Controls</h2>
    </div>
    <label className="toggle-row">
      <span>
        <strong>Sound cues</strong>
        <small>
          Play small synth hits for clears, cracks, falls, and outcomes.
        </small>
      </span>
      <input
        checked={soundEnabled}
        onChange={(event) => onSoundEnabledChange(event.target.checked)}
        type="checkbox"
      />
    </label>
    <label className="toggle-row">
      <span>
        <strong>Reduced motion</strong>
        <small>Shorten board animation timings and feedback pulses.</small>
      </span>
      <input
        checked={reducedMotion}
        onChange={(event) => onReducedMotionChange(event.target.checked)}
        type="checkbox"
      />
    </label>
    <label className="toggle-row">
      <span>
        <strong>Auto-advance wins</strong>
        <small>Jump to the next level after a clear.</small>
      </span>
      <input
        checked={autoAdvance}
        onChange={(event) => onAutoAdvanceChange(event.target.checked)}
        type="checkbox"
      />
    </label>
    <label className="toggle-row">
      <span>
        <strong>Show event feed</strong>
        <small>Keep the controller event stream visible under the board.</small>
      </span>
      <input
        checked={showEventFeed}
        onChange={(event) => onShowEventFeedChange(event.target.checked)}
        type="checkbox"
      />
    </label>
    <label className="toggle-row">
      <span>
        <strong>Level inspector</strong>
        <small>Show cell codes and counts for the current level.</small>
      </span>
      <input
        checked={showDebugPanel}
        onChange={(event) => onShowDebugPanelChange(event.target.checked)}
        type="checkbox"
      />
    </label>
  </section>
);
