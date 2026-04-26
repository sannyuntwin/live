import { getIceServers } from "./signalConfig";

function uuid() {
  if (window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
}

export function createDashboardWebRTCClient({
  signalUrl,
  onSignalState,
  onCamerasChanged,
  onStream,
  onStatus,
  onWatchError
}) {
  const knownCameras = new Map();
  const peerByCameraId = new Map();
  const sessionToCameraId = new Map();

  let socket = null;
  let intentionallyClosed = false;
  let reconnectTimer = null;

  function emitSignalState(state) {
    onSignalState?.(state);
  }

  function emitCameraList() {
    onCamerasChanged?.([...knownCameras.values()]);
  }

  function send(payload) {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(payload));
    }
  }

  function closePeer(cameraId, reason = "stopped", notifyServer = true) {
    const active = peerByCameraId.get(cameraId);
    if (!active) {
      return;
    }

    if (notifyServer) {
      send({ type: "stop-watch", sessionId: active.sessionId, reason });
    }

    active.pc.ontrack = null;
    active.pc.onicecandidate = null;
    active.pc.onconnectionstatechange = null;
    active.pc.close();

    sessionToCameraId.delete(active.sessionId);
    peerByCameraId.delete(cameraId);
    onStream?.(cameraId, null);
    onStatus?.(cameraId, "offline");
  }

  async function createReceiver(cameraId) {
    if (peerByCameraId.has(cameraId) || socket?.readyState !== WebSocket.OPEN) {
      return;
    }

    const sessionId = uuid();
    const pc = new RTCPeerConnection({
      iceServers: getIceServers(),
      bundlePolicy: "max-bundle",
      rtcpMuxPolicy: "require",
      iceCandidatePoolSize: 4
    });

    const transceiver = pc.addTransceiver("video", { direction: "recvonly" });
    const caps = RTCRtpReceiver.getCapabilities?.("video");
    const preferredCodecs = caps?.codecs?.filter(
      (codec) => codec.mimeType === "video/VP8" || codec.mimeType === "video/H264"
    );
    if (transceiver.setCodecPreferences && preferredCodecs?.length) {
      transceiver.setCodecPreferences(preferredCodecs);
    }

    pc.ontrack = (event) => {
      const incoming = event.streams?.[0];
      if (incoming) {
        onStream?.(cameraId, incoming);
        onStatus?.(cameraId, "online");
      }
    };

    pc.onicecandidate = (event) => {
      if (!event.candidate) {
        return;
      }
      send({
        type: "watcher-ice",
        sessionId,
        candidate: event.candidate
      });
    };

    pc.onconnectionstatechange = () => {
      const { connectionState } = pc;
      if (connectionState === "connected") {
        onStatus?.(cameraId, "online");
      } else if (connectionState === "connecting") {
        onStatus?.(cameraId, "connecting");
      } else if (connectionState === "failed" || connectionState === "disconnected") {
        closePeer(cameraId, "reconnect", false);
        if (knownCameras.has(cameraId)) {
          setTimeout(() => {
            createReceiver(cameraId).catch(() => {});
          }, 550);
        }
      } else if (connectionState === "closed") {
        onStatus?.(cameraId, "offline");
      }
    };

    peerByCameraId.set(cameraId, { sessionId, pc });
    sessionToCameraId.set(sessionId, cameraId);
    onStatus?.(cameraId, "connecting");

    try {
      const offer = await pc.createOffer({
        offerToReceiveVideo: true
      });
      await pc.setLocalDescription(offer);
      send({
        type: "watch-camera",
        cameraId,
        sessionId,
        sdp: offer.sdp
      });
    } catch (_error) {
      closePeer(cameraId, "offer-error", false);
    }
  }

  function reconcileReceivers() {
    const targetIds = new Set(knownCameras.keys());

    [...peerByCameraId.keys()].forEach((cameraId) => {
      if (!targetIds.has(cameraId)) {
        closePeer(cameraId, "camera-removed", false);
      }
    });

    targetIds.forEach((cameraId) => {
      if (!peerByCameraId.has(cameraId)) {
        createReceiver(cameraId).catch(() => {});
      }
    });
  }

  function handleSignalPayload(payload) {
    switch (payload.type) {
      case "camera-list": {
        knownCameras.clear();
        payload.cameras.forEach((camera) => {
          knownCameras.set(camera.cameraId, camera);
          onStatus?.(camera.cameraId, "connecting");
        });
        emitCameraList();
        reconcileReceivers();
        break;
      }
      case "camera-added": {
        knownCameras.set(payload.camera.cameraId, payload.camera);
        onStatus?.(payload.camera.cameraId, "connecting");
        emitCameraList();
        createReceiver(payload.camera.cameraId).catch(() => {});
        break;
      }
      case "camera-removed": {
        const cameraId = payload.cameraId;
        knownCameras.delete(cameraId);
        closePeer(cameraId, "camera-removed", false);
        emitCameraList();
        break;
      }
      case "camera-answer": {
        const cameraId = sessionToCameraId.get(payload.sessionId);
        if (!cameraId) {
          return;
        }
        const receiver = peerByCameraId.get(cameraId);
        if (!receiver) {
          return;
        }
        receiver.pc
          .setRemoteDescription({ type: "answer", sdp: payload.sdp })
          .catch(() => {
            closePeer(cameraId, "answer-failed", false);
          });
        break;
      }
      case "camera-ice": {
        const cameraId = sessionToCameraId.get(payload.sessionId);
        const receiver = cameraId ? peerByCameraId.get(cameraId) : null;
        if (!receiver || !payload.candidate) {
          return;
        }
        receiver.pc.addIceCandidate(payload.candidate).catch(() => {});
        break;
      }
      case "watch-stopped": {
        const cameraId =
          payload.cameraId || sessionToCameraId.get(payload.sessionId) || null;
        if (!cameraId) {
          return;
        }
        closePeer(cameraId, payload.reason || "stopped", false);
        if (knownCameras.has(cameraId)) {
          setTimeout(() => {
            createReceiver(cameraId).catch(() => {});
          }, 700);
        }
        break;
      }
      case "watch-error": {
        onWatchError?.(payload);
        break;
      }
      default:
        break;
    }
  }

  function connect() {
    intentionallyClosed = false;
    emitSignalState("connecting");
    socket = new WebSocket(signalUrl);

    socket.onopen = () => {
      emitSignalState("connected");
      send({ type: "register-dashboard" });
    };

    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        handleSignalPayload(payload);
      } catch (_error) {
        // Ignore malformed packets.
      }
    };

    socket.onerror = () => {
      emitSignalState("error");
    };

    socket.onclose = () => {
      emitSignalState("disconnected");
      [...peerByCameraId.keys()].forEach((cameraId) => closePeer(cameraId, "socket-closed", false));
      knownCameras.clear();
      emitCameraList();

      if (!intentionallyClosed) {
        reconnectTimer = setTimeout(connect, 1200);
      }
    };
  }

  function disconnect() {
    intentionallyClosed = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    [...peerByCameraId.keys()].forEach((cameraId) => closePeer(cameraId, "dashboard-disconnect", true));
    socket?.close();
    socket = null;
    knownCameras.clear();
  }

  function switchProgramOutput(cameraId) {
    send({
      type: "switch-program",
      cameraId
    });
  }

  async function estimateLatencyMs(cameraId) {
    const entry = peerByCameraId.get(cameraId);
    if (!entry) {
      return null;
    }
    const report = await entry.pc.getStats();
    let rttMs = null;
    report.forEach((stat) => {
      if (stat.type === "candidate-pair" && stat.state === "succeeded" && stat.currentRoundTripTime) {
        rttMs = Math.round(stat.currentRoundTripTime * 1000);
      }
    });
    return rttMs !== null ? rttMs + 30 : null;
  }

  return {
    connect,
    disconnect,
    switchProgramOutput,
    estimateLatencyMs
  };
}
