export default function ControlPanel({
  layout,
  onLayoutChange,
  autoSwitch,
  onAutoSwitchChange,
  quality,
  onQualityChange,
  latencyMs,
  isBroadcasting,
  onToggleBroadcast,
  teamA,
  teamB,
  scoreA,
  scoreB,
  onTeamChange,
  onScoreChange,
  timerRunning,
  onToggleTimer,
  onResetTimer,
  overlayText,
  onOverlayChange
}) {
  return (
    <aside className="panel min-h-0 space-y-3 overflow-auto p-3">
      <section className="rounded-xl border border-slate-700/50 bg-slate-900/55 p-3">
        <h3 className="mb-2 font-heading text-lg tracking-wide">Control Panel</h3>

        <p className="mb-1 text-xs uppercase tracking-wider text-slate-400">Switch Layout</p>
        <div className="mb-3 grid grid-cols-2 gap-2">
          {["2x2", "3x3"].map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onLayoutChange(option)}
              className={`rounded-lg border px-3 py-1.5 text-sm ${
                layout === option
                  ? "border-accentBlue/70 bg-accentBlue/20 text-sky-100"
                  : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500"
              }`}
            >
              {option}
            </button>
          ))}
        </div>

        <label className="mb-3 flex items-center justify-between rounded-lg border border-slate-700/60 bg-slate-950/60 px-3 py-2">
          <span className="text-sm text-slate-200">Auto-Switch</span>
          <input
            type="checkbox"
            checked={autoSwitch}
            onChange={(event) => onAutoSwitchChange(event.target.checked)}
            className="h-4 w-4 accent-accent"
          />
        </label>

        <label className="mb-3 block text-sm text-slate-300">
          Stream Quality
          <select
            value={quality}
            onChange={(event) => onQualityChange(event.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
          >
            <option value="720p">720p</option>
            <option value="1080p">1080p</option>
          </select>
        </label>

        <div className="mb-3 flex items-center justify-between text-sm">
          <span className="text-slate-300">Latency</span>
          <strong className="text-accentBlue">{latencyMs} ms</strong>
        </div>

        <button
          type="button"
          onClick={onToggleBroadcast}
          className={`w-full rounded-lg border px-3 py-2 text-sm font-medium ${
            isBroadcasting
              ? "border-rose-400/60 bg-rose-500/20 text-rose-100"
              : "border-accent/60 bg-gradient-to-r from-accentBlue/25 to-accent/25 text-emerald-100"
          }`}
        >
          {isBroadcasting ? "Stop Broadcast" : "Start Broadcast"}
        </button>
      </section>

      <section className="rounded-xl border border-slate-700/50 bg-slate-900/55 p-3">
        <h3 className="mb-2 font-heading text-lg tracking-wide">Overlay Controls</h3>

        <p className="mb-1 text-xs uppercase tracking-wider text-slate-400">Team Names</p>
        <div className="mb-3 grid grid-cols-2 gap-2">
          <input
            value={teamA}
            onChange={(event) => onTeamChange("A", event.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <input
            value={teamB}
            onChange={(event) => onTeamChange("B", event.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
        </div>

        <p className="mb-1 text-xs uppercase tracking-wider text-slate-400">Scoreboard</p>
        <div className="mb-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <input
            type="number"
            min="0"
            value={scoreA}
            onChange={(event) => onScoreChange("A", event.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-center text-sm"
          />
          <span className="text-slate-400">-</span>
          <input
            type="number"
            min="0"
            value={scoreB}
            onChange={(event) => onScoreChange("B", event.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-center text-sm"
          />
        </div>

        <div className="mb-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleTimer}
            className="rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-slate-200"
          >
            {timerRunning ? "Stop Match Timer" : "Start Match Timer"}
          </button>
          <button
            type="button"
            onClick={onResetTimer}
            className="rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-slate-200"
          >
            Reset Timer
          </button>
        </div>

        <label className="block text-sm text-slate-300">
          Text Overlay
          <input
            value={overlayText}
            onChange={(event) => onOverlayChange(event.target.value)}
            placeholder="Final Match"
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
        </label>
      </section>
    </aside>
  );
}
