import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CameraConnectModal from "./components/CameraConnectModal";
import MultiviewTile from "./components/MultiviewTile";
import ToastStack from "./components/ToastStack";
import { resolveSignalUrl } from "./services/signalConfig";
import { createDashboardWebRTCClient } from "./services/webrtc";

const SIGNAL_URL = resolveSignalUrl();

function isTypingTarget(target) {
  if (!target) {
    return false;
  }
  const tag = target.tagName?.toUpperCase();
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable === true
  );
}

function formatMatchTime(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const secs = Math.floor(totalSeconds % 60)
    .toString()
    .padStart(2, "0");
  return `${mins}:${secs}`;
}

function formatWallClock(dateObj) {
  return dateObj.toLocaleTimeString("en-GB", { hour12: false });
}

export default function App() {
  const [cameraList, setCameraList] = useState([]);
  const [selectedCamera, setSelectedCamera] = useState("");
  const [previewCamera, setPreviewCamera] = useState("");
  const [streamStatus, setStreamStatus] = useState({});
  const [streamMap, setStreamMap] = useState({});
  const [signalState, setSignalState] = useState("connecting");
  const [toasts, setToasts] = useState([]);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);

  const [autoSwitch, setAutoSwitch] = useState(false);
  const [isAutoTransitioning, setIsAutoTransitioning] = useState(false);
  const [autoTargetCameraId, setAutoTargetCameraId] = useState("");
  const [transitionDurationMs, setTransitionDurationMs] = useState(700);
  const [quality, setQuality] = useState("1080p");
  const [latencyMs, setLatencyMs] = useState(0);
  const [isBroadcasting, setIsBroadcasting] = useState(false);

  const [teamA, setTeamA] = useState("TEAM A");
  const [teamB, setTeamB] = useState("TEAM B");
  const [scoreA, setScoreA] = useState(0);
  const [scoreB, setScoreB] = useState(0);
  const [matchSeconds, setMatchSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [overlayText, setOverlayText] = useState("MULTIVIEW");
  const [wallClock, setWallClock] = useState(() => new Date());

  const playerHostRef = useRef(null);
  const webrtcClientRef = useRef(null);
  const previousSignalRef = useRef("connecting");
  const statusByCameraRef = useRef({});
  const toastTimeoutsRef = useRef(new Map());
  const autoTimerRef = useRef(null);

  const joinUrl = useMemo(() => `${window.location.origin}/camera.html`, []);

  const dismissToast = useCallback((toastId) => {
    const timeout = toastTimeoutsRef.current.get(toastId);
    if (timeout) {
      clearTimeout(timeout);
      toastTimeoutsRef.current.delete(toastId);
    }
    setToasts((prev) => prev.filter((toast) => toast.id !== toastId));
  }, []);

  const pushToast = useCallback(
    ({ type = "info", title, message, durationMs = 3200 }) => {
      const id =
        window.crypto?.randomUUID?.() || `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
      setToasts((prev) => [...prev, { id, type, title, message }].slice(-4));
      const timeout = setTimeout(() => dismissToast(id), durationMs);
      toastTimeoutsRef.current.set(id, timeout);
    },
    [dismissToast]
  );

  const selectedCameraObj = useMemo(
    () => cameraList.find((camera) => camera.cameraId === selectedCamera) ?? null,
    [cameraList, selectedCamera]
  );
  const previewCameraObj = useMemo(
    () => cameraList.find((camera) => camera.cameraId === previewCamera) ?? null,
    [cameraList, previewCamera]
  );
  const fallbackPreviewObj = useMemo(
    () => cameraList.find((camera) => camera.cameraId !== selectedCamera) ?? selectedCameraObj,
    [cameraList, selectedCamera, selectedCameraObj]
  );
  const topPreviewObj = previewCameraObj || fallbackPreviewObj || selectedCameraObj;

  const selectedStatus = streamStatus[selectedCamera] || "offline";
  const selectedStream = streamMap[selectedCamera] || null;
  const previewStatus = streamStatus[topPreviewObj?.cameraId] || "offline";
  const previewStream = streamMap[topPreviewObj?.cameraId] || null;
  const canTakeLive =
    Boolean(previewCamera) &&
    previewCamera !== selectedCamera &&
    streamStatus[previewCamera] === "online";

  const firstRowCameras = cameraList.slice(0, 6);
  const secondRowCameras = cameraList.slice(6, 12);
  const hotkeyCameras = cameraList.slice(0, 9);
  const onlineCameraIds = useMemo(
    () =>
      cameraList
        .filter((camera) => streamStatus[camera.cameraId] === "online")
        .map((camera) => camera.cameraId),
    [cameraList, streamStatus]
  );

  useEffect(() => {
    const timer = setInterval(() => setWallClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!timerRunning) {
      return undefined;
    }
    const timer = setInterval(() => setMatchSeconds((prev) => prev + 1), 1000);
    return () => clearInterval(timer);
  }, [timerRunning]);

  useEffect(() => {
    if (!autoSwitch || onlineCameraIds.length < 2) {
      return undefined;
    }
    const timer = setInterval(() => {
      setSelectedCamera((current) => {
        const currentIdx = onlineCameraIds.indexOf(current);
        const nextId = onlineCameraIds[(currentIdx + 1) % onlineCameraIds.length];
        setPreviewCamera(nextId ?? current);
        return nextId ?? current;
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [autoSwitch, onlineCameraIds]);

  useEffect(() => {
    if (!cameraList.length) {
      setSelectedCamera("");
      setPreviewCamera("");
      return;
    }
    if (!cameraList.some((camera) => camera.cameraId === selectedCamera)) {
      setSelectedCamera(cameraList[0].cameraId);
    }
    if (!cameraList.some((camera) => camera.cameraId === previewCamera)) {
      setPreviewCamera(selectedCamera || cameraList[0].cameraId);
    }
  }, [cameraList, previewCamera, selectedCamera]);

  useEffect(() => {
    return () => {
      toastTimeoutsRef.current.forEach((timeout) => clearTimeout(timeout));
      toastTimeoutsRef.current.clear();
      if (autoTimerRef.current) {
        clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const previous = previousSignalRef.current;
    if (signalState === previous) {
      return;
    }
    if (signalState === "connected") {
      pushToast({
        type: "success",
        title: "Signal Connected",
        message: "Camera discovery is active."
      });
    } else if (signalState === "disconnected") {
      pushToast({
        type: "warning",
        title: "Signal Lost",
        message: "Reconnecting automatically."
      });
    } else if (signalState === "error") {
      pushToast({
        type: "error",
        title: "Signal Error",
        message: "Network issue detected."
      });
    }
    previousSignalRef.current = signalState;
  }, [pushToast, signalState]);

  useEffect(() => {
    const client = createDashboardWebRTCClient({
      signalUrl: SIGNAL_URL,
      onSignalState: setSignalState,
      onCamerasChanged: (cameras) => {
        statusByCameraRef.current = Object.fromEntries(
          Object.entries(statusByCameraRef.current).filter(([cameraId]) =>
            cameras.some((camera) => camera.cameraId === cameraId)
          )
        );
        setCameraList(cameras);
        setStreamStatus((prev) => {
          const next = { ...prev };
          const activeIds = new Set(cameras.map((camera) => camera.cameraId));
          cameras.forEach((camera) => {
            if (!next[camera.cameraId] || next[camera.cameraId] === "offline") {
              next[camera.cameraId] = "connecting";
            }
          });
          Object.keys(next).forEach((cameraId) => {
            if (!activeIds.has(cameraId)) {
              delete next[cameraId];
            }
          });
          return next;
        });
      },
      onStream: (cameraId, stream) => {
        setStreamMap((prev) => {
          const next = { ...prev };
          if (stream) {
            next[cameraId] = stream;
          } else {
            delete next[cameraId];
          }
          return next;
        });
      },
      onStatus: (cameraId, status) => {
        const previous = statusByCameraRef.current[cameraId];
        statusByCameraRef.current[cameraId] = status;
        if (previous && previous !== status) {
          if (status === "offline") {
            pushToast({
              type: "warning",
              title: `${cameraId} Offline`,
              message: "Camera disconnected."
            });
          } else if (status === "online" && (previous === "connecting" || previous === "offline")) {
            pushToast({
              type: "success",
              title: `${cameraId} Online`,
              message: "Feed restored."
            });
          }
        }
        setStreamStatus((prev) => ({ ...prev, [cameraId]: status }));
      },
      onWatchError: (payload) => {
        pushToast({
          type: "error",
          title: "Watch Error",
          message: payload?.reason ? `Reason: ${payload.reason}` : "Unexpected WebRTC error."
        });
      }
    });

    webrtcClientRef.current = client;
    client.connect();

    return () => {
      client.disconnect();
      webrtcClientRef.current = null;
    };
  }, [pushToast]);

  useEffect(() => {
    if (!selectedCamera) {
      setLatencyMs(0);
      return undefined;
    }
    const timer = setInterval(async () => {
      const estimate = await webrtcClientRef.current?.estimateLatencyMs(selectedCamera);
      setLatencyMs(estimate ?? 0);
    }, 1200);
    return () => clearInterval(timer);
  }, [selectedCamera]);

  useEffect(() => {
    if (!selectedCamera) {
      return;
    }
    webrtcClientRef.current?.switchProgramOutput(selectedCamera);
  }, [selectedCamera]);

  const handleOpenCameraClient = () => {
    window.open(joinUrl, "_blank", "noopener,noreferrer");
  };

  const runCutToCamera = useCallback(
    (cameraId, mode = "cut") => {
      if (!cameraId || cameraId === selectedCamera) {
        return;
      }
      if (autoTimerRef.current) {
        clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
      setIsAutoTransitioning(false);
      setAutoTargetCameraId("");
      setSelectedCamera(cameraId);
      pushToast({
        type: "info",
        title: mode === "auto" ? "AUTO Complete" : "CUT",
        message: `${cameraList.find((camera) => camera.cameraId === cameraId)?.cameraName ?? "Camera"} is now on Program.`
      });
    },
    [cameraList, pushToast, selectedCamera]
  );

  const handleCut = useCallback(() => {
    if (!canTakeLive) {
      return;
    }
    runCutToCamera(previewCamera, "cut");
  }, [canTakeLive, previewCamera, runCutToCamera]);

  const handleAutoTransition = useCallback(() => {
    if (!canTakeLive || isAutoTransitioning) {
      return;
    }
    const targetCameraId = previewCamera;
    setIsAutoTransitioning(true);
    setAutoTargetCameraId(targetCameraId);
    pushToast({
      type: "info",
      title: "AUTO Started",
      message: `Transitioning in ${transitionDurationMs} ms`
    });

    autoTimerRef.current = setTimeout(() => {
      runCutToCamera(targetCameraId, "auto");
    }, transitionDurationMs);
  }, [canTakeLive, isAutoTransitioning, previewCamera, pushToast, runCutToCamera, transitionDurationMs]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target)) {
        return;
      }

      if (isConnectModalOpen && event.key === "Escape") {
        setIsConnectModalOpen(false);
        return;
      }
      if (isConnectModalOpen) {
        return;
      }

      if (/^[1-9]$/.test(event.key)) {
        const index = Number(event.key) - 1;
        const targetCamera = hotkeyCameras[index];
        if (!targetCamera) {
          return;
        }
        event.preventDefault();
        if (targetCamera.cameraId !== previewCamera) {
          setPreviewCamera(targetCamera.cameraId);
          pushToast({
            type: "info",
            title: `Preview #${event.key}`,
            message: targetCamera.cameraName
          });
        }
        return;
      }

      if (event.key === "Enter" && !event.repeat) {
        event.preventDefault();
        handleCut();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleCut, hotkeyCameras, isConnectModalOpen, previewCamera, pushToast]);

  const signalTone =
    signalState === "connected"
      ? "text-emerald-300"
      : signalState === "connecting"
        ? "text-amber-300"
        : "text-rose-300";

  return (
    <div className="broadcast-bg min-h-screen p-2 md:p-3 xl:h-screen xl:overflow-hidden">
      <div className="mx-auto flex h-full min-h-0 max-w-[1900px] flex-col gap-2">
        <div className="flex items-center justify-between rounded border border-zinc-700 bg-black/80 px-3 py-1.5">
          <div>
            <h1 className="font-heading text-lg font-bold tracking-widest text-zinc-100">LIVE FOOTBALL MULTIVIEW</h1>
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Hotkeys 1-9 preview · Enter cut
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className={`rounded border px-2 py-1 uppercase tracking-wider ${signalTone}`}>{signalState}</span>
            <span className="rounded border border-zinc-600 px-2 py-1 text-zinc-200">{quality}</span>
            <span className="rounded border border-zinc-600 px-2 py-1 text-zinc-200">{latencyMs} ms</span>
          </div>
        </div>

        <section ref={playerHostRef} className="flex-1 min-h-0 overflow-hidden rounded border border-zinc-700 bg-black shadow-panel">
          <div className="grid grid-cols-1 gap-[3px] bg-zinc-800 p-[3px] md:grid-cols-2">
            <MultiviewTile
              stream={selectedStream}
              status={selectedStatus}
              title={selectedCameraObj?.cameraName ?? "Program"}
              subtitle="PROGRAM"
              mode="large"
              isProgram
              onClick={() => {}}
              extraOverlay={
                <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center">
                  <div className="rounded bg-black/70 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-100">
                    {teamA} {scoreA} - {scoreB} {teamB} · {formatMatchTime(matchSeconds)}
                  </div>
                </div>
              }
            />
            <MultiviewTile
              stream={previewStream}
              status={previewStatus}
              title={topPreviewObj?.cameraName ?? "Preview"}
              subtitle="PREVIEW"
              mode="large"
              isPreview
              onClick={() => {}}
              extraOverlay={
                overlayText ? (
                  <div className="pointer-events-none absolute left-2 top-2 rounded bg-black/70 px-2 py-1 text-[10px] uppercase tracking-wide text-zinc-100">
                    {overlayText}
                  </div>
                ) : null
              }
            />
          </div>

          <div className="relative flex h-10 items-center justify-center border-y border-zinc-700 bg-zinc-900">
            <div className="absolute left-2 inline-flex items-center gap-2 text-[11px] uppercase tracking-wider text-zinc-300">
              <span className={`h-2.5 w-2.5 rounded-full ${isBroadcasting ? "bg-red-500 animate-pulse" : "bg-zinc-600"}`} />
              {isBroadcasting ? "LIVE" : "OFF AIR"}
              <span className="hidden md:inline">{teamA} vs {teamB}</span>
            </div>

            <div className="font-heading text-xl font-bold tracking-[0.12em] text-zinc-100">
              {formatWallClock(wallClock)}
            </div>

            <div className="absolute right-2 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsConnectModalOpen(true)}
                className="rounded border border-zinc-500 bg-zinc-800 px-2 py-1 text-[11px] uppercase tracking-wide text-zinc-100"
              >
                Add Camera
              </button>
              <select
                value={transitionDurationMs}
                onChange={(event) => setTransitionDurationMs(Number(event.target.value))}
                className="rounded border border-zinc-500 bg-zinc-800 px-2 py-1 text-[11px] uppercase tracking-wide text-zinc-100"
              >
                <option value={300}>300ms</option>
                <option value={500}>500ms</option>
                <option value={700}>700ms</option>
                <option value={1000}>1s</option>
                <option value={1500}>1.5s</option>
              </select>
              <button
                type="button"
                onClick={() => setAutoSwitch((prev) => !prev)}
                className={`rounded border px-2 py-1 text-[11px] uppercase tracking-wide ${
                  autoSwitch ? "border-amber-400 bg-amber-500/20 text-amber-100" : "border-zinc-500 bg-zinc-800 text-zinc-100"
                }`}
              >
                Cycle
              </button>
              <button
                type="button"
                onClick={handleCut}
                disabled={!canTakeLive}
                className="rounded border border-red-500/70 bg-red-500/20 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-red-100 disabled:opacity-40"
              >
                Cut
              </button>
              <button
                type="button"
                onClick={handleAutoTransition}
                disabled={!canTakeLive || isAutoTransitioning}
                className="rounded border border-sky-500/70 bg-sky-500/20 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-sky-100 disabled:opacity-40"
              >
                Auto
              </button>
            </div>
          </div>

          {isAutoTransitioning ? (
            <div className="border-y border-sky-500/50 bg-sky-500/10 px-3 py-1 text-center text-[11px] uppercase tracking-[0.18em] text-sky-100">
              Auto Transition In Progress · Target {cameraList.find((camera) => camera.cameraId === autoTargetCameraId)?.cameraName ?? autoTargetCameraId}
            </div>
          ) : null}

          <div className="grid grid-cols-3 gap-[3px] bg-zinc-800 p-[3px] md:grid-cols-6">
            {firstRowCameras.map((camera, idx) => (
              <MultiviewTile
                key={camera.cameraId}
                stream={streamMap[camera.cameraId]}
                status={streamStatus[camera.cameraId]}
                title={camera.cameraName}
                hotkey={idx < 9 ? String(idx + 1) : undefined}
                mode="small"
                isProgram={camera.cameraId === selectedCamera}
                isPreview={camera.cameraId === previewCamera}
                onClick={() => setPreviewCamera(camera.cameraId)}
              />
            ))}
            {Array.from({ length: Math.max(0, 6 - firstRowCameras.length) }).map((_, idx) => (
              <div key={`empty-top-${idx}`} className="h-[10vh] border border-zinc-700 bg-zinc-900 md:h-[12vh]" />
            ))}
          </div>

          <div className="grid grid-cols-3 gap-[3px] border-t border-zinc-700 bg-zinc-900 p-[3px] md:grid-cols-6">
            {secondRowCameras.map((camera, idx) => (
              <MultiviewTile
                key={camera.cameraId}
                stream={streamMap[camera.cameraId]}
                status={streamStatus[camera.cameraId]}
                title={camera.cameraName}
                hotkey={idx + 6 < 9 ? String(idx + 7) : undefined}
                mode="tiny"
                isProgram={camera.cameraId === selectedCamera}
                isPreview={camera.cameraId === previewCamera}
                onClick={() => setPreviewCamera(camera.cameraId)}
              />
            ))}
            {Array.from({ length: Math.max(0, 6 - secondRowCameras.length) }).map((_, idx) => (
              <div key={`empty-bottom-${idx}`} className="h-[8.5vh] border border-zinc-700 bg-zinc-900 md:h-[10vh]" />
            ))}
          </div>
        </section>

        <div className="grid gap-2 rounded border border-zinc-700 bg-black/70 px-3 py-2 md:grid-cols-[1fr_auto_auto_auto_auto]">
          <input
            value={overlayText}
            onChange={(event) => setOverlayText(event.target.value.toUpperCase())}
            placeholder="Overlay text"
            className="rounded border border-zinc-600 bg-zinc-900 px-2 py-1 text-xs uppercase tracking-wide text-zinc-100"
          />
          <button
            type="button"
            onClick={() => setScoreA((prev) => Math.max(0, prev + 1))}
            className="rounded border border-zinc-500 bg-zinc-800 px-2 py-1 text-xs text-zinc-100"
          >
            {teamA} +1
          </button>
          <button
            type="button"
            onClick={() => setScoreB((prev) => Math.max(0, prev + 1))}
            className="rounded border border-zinc-500 bg-zinc-800 px-2 py-1 text-xs text-zinc-100"
          >
            {teamB} +1
          </button>
          <button
            type="button"
            onClick={() => setTimerRunning((prev) => !prev)}
            className="rounded border border-zinc-500 bg-zinc-800 px-2 py-1 text-xs text-zinc-100"
          >
            {timerRunning ? "Stop Timer" : "Start Timer"}
          </button>
          <button
            type="button"
            onClick={() => setIsBroadcasting((prev) => !prev)}
            className={`rounded border px-2 py-1 text-xs ${
              isBroadcasting
                ? "border-red-500/60 bg-red-500/20 text-red-100"
                : "border-emerald-500/60 bg-emerald-500/20 text-emerald-100"
            }`}
          >
            {isBroadcasting ? "Stop Live" : "Start Live"}
          </button>
        </div>
      </div>

      <CameraConnectModal
        open={isConnectModalOpen}
        joinUrl={joinUrl}
        onClose={() => setIsConnectModalOpen(false)}
        onOpenClient={handleOpenCameraClient}
        onNotify={pushToast}
      />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
