function formatTime(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const secs = Math.floor(totalSeconds % 60)
    .toString()
    .padStart(2, "0");
  return `${mins}:${secs}`;
}

export default function TopBar({ teamA, teamB, matchSeconds }) {
  return (
    <header className="panel shrink-0 flex items-center justify-between px-4 py-3">
      <div>
        <h1 className="font-heading text-2xl font-bold tracking-wide">Live Football Broadcast</h1>
        <p className="text-sm text-slate-400">
          {teamA} vs {teamB}
        </p>
      </div>

      <div className="flex items-center gap-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-live/45 bg-live/15 px-3 py-1.5 text-sm font-medium text-rose-100">
          <span className="h-2.5 w-2.5 rounded-full bg-live live-pulse" />
          LIVE
        </span>
        <span className="font-heading text-2xl font-bold">{formatTime(matchSeconds)}</span>
      </div>

      <button
        type="button"
        aria-label="Settings"
        className="rounded-lg border border-slate-600 bg-slate-900 p-2.5 text-slate-100 hover:border-slate-300"
      >
        <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M19.14 12.94a8.74 8.74 0 0 0 .06-.94a8.74 8.74 0 0 0-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.67 7.67 0 0 0-1.63-.94l-.36-2.54a.5.5 0 0 0-.5-.42h-3.84a.5.5 0 0 0-.5.42l-.36 2.54a7.67 7.67 0 0 0-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.7 8.84a.5.5 0 0 0 .12.64l2.03 1.58a8.74 8.74 0 0 0-.06.94c0 .32.02.63.06.94L2.82 14.5a.5.5 0 0 0-.12.64l1.92 3.32a.5.5 0 0 0 .6.22l2.39-.96c.5.39 1.05.7 1.63.94l.36 2.54a.5.5 0 0 0 .5.42h3.84a.5.5 0 0 0 .5-.42l.36-2.54a7.67 7.67 0 0 0 1.63-.94l2.39.96a.5.5 0 0 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.64zM12 15.5a3.5 3.5 0 1 1 0-7a3.5 3.5 0 0 1 0 7" />
        </svg>
      </button>
    </header>
  );
}
