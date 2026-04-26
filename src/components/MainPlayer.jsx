import { useEffect, useMemo, useRef } from "react";

function formatTime(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const secs = Math.floor(totalSeconds % 60)
    .toString()
    .padStart(2, "0");
  return `${mins}:${secs}`;
}

export default function MainPlayer({
  camera,
  previewCamera,
  stream,
  status,
  teamA,
  teamB,
  scoreA,
  scoreB,
  matchSeconds,
  overlayText,
  quality,
  isBroadcasting,
  canTakeLive,
  onTakeLive,
  onFullscreen
}) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (!videoRef.current) {
      return;
    }

    if (stream && videoRef.current.srcObject !== stream) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }

    if (!stream) {
      videoRef.current.srcObject = null;
    }
  }, [stream]);

  const statusBadge = useMemo(() => {
    if (status === "online") {
      return "ONLINE";
    }
    if (status === "loading" || status === "connecting") {
      return "BUFFERING";
    }
    return "NO SIGNAL";
  }, [status]);

  return (
    <section className="panel flex h-full min-h-0 flex-col p-3">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <h2 className="font-heading text-xl font-bold tracking-wide">Program Output</h2>
          <p className="text-xs text-slate-400">
            {camera?.cameraName ?? camera?.name ?? "No camera selected"} · {statusBadge}
          </p>
          <p className="mt-0.5 text-[11px] uppercase tracking-wide text-sky-300/90">
            Preview: {previewCamera?.cameraName ?? previewCamera?.name ?? "none"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTakeLive}
            disabled={!canTakeLive}
            className="rounded-lg border border-sky-400/60 bg-sky-500/20 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-sky-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Take Live
          </button>
          <span
            className={`rounded-full border px-2.5 py-1 text-xs ${
              isBroadcasting
                ? "border-accent/70 bg-accent/20 text-emerald-100"
                : "border-rose-500/50 bg-rose-500/10 text-rose-200"
            }`}
          >
            {isBroadcasting ? "ON AIR" : "OFF AIR"}
          </span>
          <span className="rounded-full border border-sky-400/50 px-2.5 py-1 text-xs text-sky-200">
            {quality}
          </span>
        </div>
      </div>

      <div className="relative mt-2 flex-1 min-h-[220px] overflow-hidden rounded-xl border border-slate-700/60 bg-black">
        {stream && status === "online" ? (
          <video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 grid place-items-center bg-slate-950 font-heading text-3xl tracking-widest text-slate-500">
            NO SIGNAL
          </div>
        )}

        <div className="pointer-events-none absolute inset-4 flex items-start justify-between">
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-heading text-base ${
              isBroadcasting
                ? "border-live/60 bg-live/20 text-rose-100"
                : "border-slate-500/50 bg-black/40 text-slate-300"
            }`}
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isBroadcasting ? "bg-live live-pulse" : "bg-slate-500"
              }`}
            />
            REC
          </div>

          <button
            type="button"
            onClick={onFullscreen}
            className="pointer-events-auto rounded-lg border border-slate-600 bg-black/55 p-2 text-slate-100 hover:border-slate-300"
            aria-label="Fullscreen"
          >
            <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 14H5v5h5v-2H7zm0-4h2V7h3V5H5v5zm10 7h-3v2h5v-5h-2zm0-12V5h-5v2h3v3h2z" />
            </svg>
          </button>
        </div>

        <div className="pointer-events-none absolute inset-x-0 top-4 flex justify-center px-4">
          <div className="rounded-xl border border-accent/40 bg-slate-950/70 px-4 py-2 font-heading text-lg tracking-wide text-slate-100">
            {teamA} {scoreA} - {scoreB} {teamB}
          </div>
        </div>

        <div className="pointer-events-none absolute right-4 top-20 rounded-xl border border-sky-400/50 bg-slate-950/70 px-4 py-2 font-heading text-2xl text-sky-200">
          {formatTime(matchSeconds)}
        </div>

        {overlayText ? (
          <div className="pointer-events-none absolute bottom-4 left-4 rounded-xl border border-slate-400/40 bg-black/65 px-4 py-2 font-heading text-xl tracking-wide text-slate-100">
            {overlayText}
          </div>
        ) : null}
      </div>
    </section>
  );
}
