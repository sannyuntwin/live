import { useEffect, useRef } from "react";

const statusStyles = {
  online: "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,.9)]",
  loading: "bg-orange-400 shadow-[0_0_10px_rgba(251,146,60,.9)]",
  offline: "bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,.8)]",
  connecting: "bg-amber-300 shadow-[0_0_10px_rgba(252,211,77,.8)]"
};

export default function VideoCard({
  camera,
  stream,
  status = "offline",
  isProgram,
  isPreview,
  onSelect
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

  const showVideo = status === "online" && stream;
  const isLoading = status === "loading" || status === "connecting";

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group relative min-h-28 md:min-h-32 xl:min-h-24 overflow-hidden rounded-xl border bg-slate-900 text-left transition ${
        isProgram
          ? "border-accent shadow-glow"
          : isPreview
            ? "border-sky-400/70 shadow-[0_0_0_1px_rgba(56,189,248,.45),0_0_16px_rgba(56,189,248,.25)]"
            : "border-slate-700/50 hover:-translate-y-0.5 hover:border-slate-500"
      }`}
    >
      {showVideo ? (
        <video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-cover" />
      ) : (
        <div
          className={`absolute inset-0 grid place-items-center bg-gradient-to-br from-slate-800 to-slate-950 font-heading text-sm tracking-widest text-slate-300 ${
            isLoading ? "shimmer" : ""
          }`}
        >
          {isLoading ? "LOADING STREAM..." : "NO SIGNAL"}
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/90 to-transparent p-2.5 text-xs">
        <span className="font-medium tracking-wide">{camera.name}</span>
        <div className="inline-flex items-center gap-1.5 text-slate-200">
          {isProgram ? (
            <span className="rounded border border-accent/70 bg-accent/20 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-100">
              PGM
            </span>
          ) : null}
          {isPreview ? (
            <span className="rounded border border-sky-400/70 bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-sky-100">
              PVW
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1.5">
            <span className={`status-dot ${statusStyles[status] || statusStyles.offline}`} />
            {status}
          </span>
        </div>
      </div>
    </button>
  );
}
