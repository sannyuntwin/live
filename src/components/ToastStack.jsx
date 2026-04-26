const toneStyles = {
  info: "border-sky-400/50 bg-sky-500/15 text-sky-100",
  success: "border-emerald-400/50 bg-emerald-500/15 text-emerald-100",
  warning: "border-amber-400/60 bg-amber-500/15 text-amber-100",
  error: "border-rose-400/60 bg-rose-500/15 text-rose-100"
};

export default function ToastStack({ toasts, onDismiss }) {
  return (
    <div className="pointer-events-none fixed right-4 top-4 z-50 flex w-[320px] max-w-[92vw] flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto rounded-xl border px-3 py-2 shadow-panel backdrop-blur-md ${toneStyles[toast.type] || toneStyles.info}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-heading text-base font-semibold tracking-wide">{toast.title}</p>
              {toast.message ? <p className="mt-0.5 text-xs opacity-90">{toast.message}</p> : null}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="rounded border border-white/30 px-1.5 py-0.5 text-xs hover:border-white/60"
            >
              x
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
