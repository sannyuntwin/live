import { useMemo } from "react";

export default function CameraConnectModal({ open, joinUrl, onClose, onOpenClient, onNotify }) {
  const qrImageUrl = useMemo(() => {
    if (!joinUrl) {
      return "";
    }
    return `https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=8&data=${encodeURIComponent(joinUrl)}`;
  }, [joinUrl]);

  if (!open) {
    return null;
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      onNotify?.({
        type: "success",
        title: "Join link copied",
        message: "Send it to a phone and open in mobile browser."
      });
    } catch (_error) {
      onNotify?.({
        type: "error",
        title: "Copy failed",
        message: "Browser blocked clipboard access."
      });
    }
  };

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="panel w-full max-w-xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-heading text-2xl font-bold tracking-wide">Add Camera Device</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-600 px-2 py-1 text-xs text-slate-200 hover:border-slate-400"
          >
            Close
          </button>
        </div>

        <p className="mb-3 text-sm text-slate-300">
          Scan this QR code on phone, then tap <strong>Connect Camera</strong>.
        </p>

        <div className="grid gap-3 md:grid-cols-[270px_1fr]">
          <div className="grid place-items-center rounded-xl border border-slate-700/60 bg-slate-950/70 p-2">
            {qrImageUrl ? (
              <img src={qrImageUrl} alt="Camera join QR code" className="h-[250px] w-[250px]" />
            ) : (
              <div className="grid h-[250px] w-[250px] place-items-center text-xs text-slate-400">
                Generating QR...
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="rounded-xl border border-slate-700/60 bg-slate-950/60 p-3">
              <p className="text-xs uppercase tracking-wider text-slate-400">Join URL</p>
              <p className="mt-1 break-all text-sm text-slate-100">{joinUrl}</p>
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className="w-full rounded-lg border border-sky-400/60 bg-sky-500/20 px-3 py-2 text-sm text-sky-100"
            >
              Copy Join Link
            </button>

            <button
              type="button"
              onClick={onOpenClient}
              className="w-full rounded-lg border border-accent/60 bg-gradient-to-r from-accentBlue/25 to-accent/25 px-3 py-2 text-sm text-emerald-100"
            >
              Open Camera Page On This Device
            </button>

            <p className="text-xs text-slate-400">
              Tip: keep phone and dashboard on same network for best latency.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
