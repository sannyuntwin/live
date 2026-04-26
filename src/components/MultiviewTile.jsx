import { useEffect, useRef } from "react";

const statusColor = {
  online: "bg-emerald-400",
  connecting: "bg-amber-300",
  loading: "bg-amber-300",
  offline: "bg-rose-500"
};

export default function MultiviewTile({
  stream,
  status = "offline",
  title,
  subtitle,
  hotkey,
  mode = "small",
  isProgram = false,
  isPreview = false,
  onClick,
  extraOverlay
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

  const hasVideo = stream && status === "online";
  const heightClass =
    mode === "large" ? "h-[30vh] md:h-[34vh] xl:h-[42vh]" : mode === "tiny" ? "h-[8.5vh] md:h-[10vh]" : "h-[10vh] md:h-[12vh]";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative w-full overflow-hidden border bg-zinc-900 text-left ${heightClass} ${
        isProgram
          ? "border-red-500/70"
          : isPreview
            ? "border-sky-400/70"
            : "border-zinc-700/80 hover:border-zinc-500"
      }`}
    >
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 z-10 ${
          mode === "large" ? "h-2.5" : "h-1.5"
        } ${
          isProgram
            ? "bg-red-500"
            : isPreview
              ? "bg-sky-400"
              : "bg-transparent"
        }`}
      />

      {hasVideo ? (
        <video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-zinc-900 text-[10px] uppercase tracking-widest text-zinc-400">
          {status === "offline" ? "No Signal" : "Loading..."}
        </div>
      )}

      {extraOverlay}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/70 px-2 py-1 text-[10px] text-zinc-200">
        <span className="truncate font-semibold tracking-wide">{title}</span>
        <div className="inline-flex items-center gap-1.5">
          {hotkey ? (
            <span className="rounded border border-zinc-500 bg-zinc-800 px-1 text-[9px] text-zinc-100">{hotkey}</span>
          ) : null}
          {isProgram ? <span className="rounded bg-red-500/80 px-1 text-[9px] font-bold">PGM</span> : null}
          {isPreview ? <span className="rounded bg-sky-500/80 px-1 text-[9px] font-bold">PVW</span> : null}
          <span className={`h-2 w-2 rounded-full ${statusColor[status] || statusColor.offline}`} />
        </div>
      </div>

      {subtitle ? (
        <div className="pointer-events-none absolute left-2 top-2 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-zinc-100">
          {subtitle}
        </div>
      ) : null}
    </button>
  );
}
