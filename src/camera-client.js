import { getIceServers, resolveSignalUrl } from "./services/signalConfig";

const ui = {
  cameraNameInput: document.getElementById("cameraNameInput"),
  connectBtn: document.getElementById("connectBtn"),
  previewVideo: document.getElementById("previewVideo"),
  signalUrlText: document.getElementById("signalUrlText"),
  statusText: document.getElementById("statusText"),
  cameraIdText: document.getElementById("cameraIdText"),
  deviceIdText: document.getElementById("deviceIdText"),
  watchersText: document.getElementById("watchersText")
};

const signalUrl = resolveSignalUrl();
ui.signalUrlText.textContent = signalUrl;

let socket = null;
let localStream = null;
let manuallyClosed = false;
let reconnectTimer = null;
let reconnectAttempts = 0;
let cameraId = "";
let deviceId = "";

const peers = new Map();

function setStatus(text, cssClass = "status-warn") {
  ui.statusText.textContent = text;
  ui.statusText.className = cssClass;
}

function send(payload) {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}

function closePeer(sessionId) {
  const pc = peers.get(sessionId);
  if (!pc) {
    return;
  }
  pc.onicecandidate = null;
  pc.onconnectionstatechange = null;
  pc.close();
  peers.delete(sessionId);
  ui.watchersText.textContent = String(peers.size);
}

async function ensureLocalStream() {
  if (localStream) {
    return localStream;
  }

  localStream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 30, max: 30 },
      facingMode: "environment"
    }
  });

  localStream.getVideoTracks().forEach((track) => {
    track.contentHint = "motion";
  });

  ui.previewVideo.srcObject = localStream;
  await ui.previewVideo.play().catch(() => {});
  return localStream;
}

function applyLowLatencyEncoding(sender) {
  const params = sender.getParameters();
  if (!params.encodings || params.encodings.length === 0) {
    params.encodings = [{}];
  }

  params.degradationPreference = "maintain-framerate";
  params.encodings[0].maxBitrate = 2_500_000;
  params.encodings[0].maxFramerate = 30;

  sender.setParameters(params).catch(() => {});
}

async function handleWatchOffer(payload) {
  const { sessionId, sdp } = payload;
  const stream = await ensureLocalStream();

  closePeer(sessionId);
  const pc = new RTCPeerConnection({
    iceServers: getIceServers(),
    bundlePolicy: "max-bundle",
    rtcpMuxPolicy: "require",
    iceCandidatePoolSize: 4
  });
  peers.set(sessionId, pc);
  ui.watchersText.textContent = String(peers.size);

  pc.onicecandidate = (event) => {
    if (!event.candidate) {
      return;
    }
    send({
      type: "camera-ice",
      sessionId,
      candidate: event.candidate
    });
  };

  pc.onconnectionstatechange = () => {
    if (pc.connectionState === "failed" || pc.connectionState === "closed") {
      closePeer(sessionId);
    }
  };

  stream.getTracks().forEach((track) => {
    const sender = pc.addTrack(track, stream);
    applyLowLatencyEncoding(sender);
  });

  await pc.setRemoteDescription({ type: "offer", sdp });
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);

  send({
    type: "camera-answer",
    sessionId,
    sdp: answer.sdp
  });
}

function handleSocketMessage(event) {
  let payload = null;
  try {
    payload = JSON.parse(event.data);
  } catch (_error) {
    return;
  }

  switch (payload.type) {
    case "camera-registered":
      cameraId = payload.cameraId;
      deviceId = payload.deviceId;
      ui.cameraIdText.textContent = cameraId;
      ui.deviceIdText.textContent = deviceId;
      setStatus("ready", "status-online");
      break;
    case "watch-offer":
      handleWatchOffer(payload).catch(() => {
        setStatus("stream setup failed", "status-offline");
      });
      break;
    case "watcher-ice": {
      const pc = peers.get(payload.sessionId);
      if (!pc || !payload.candidate) {
        return;
      }
      pc.addIceCandidate(payload.candidate).catch(() => {});
      break;
    }
    case "watch-stopped":
      closePeer(payload.sessionId);
      break;
    default:
      break;
  }
}

function connectSocket() {
  if (socket?.readyState === WebSocket.OPEN || socket?.readyState === WebSocket.CONNECTING) {
    return;
  }

  setStatus("connecting signaling...", "status-warn");
  socket = new WebSocket(signalUrl);

  socket.onopen = async () => {
    reconnectAttempts = 0;
    setStatus("connected", "status-online");
    await ensureLocalStream().catch(() => {
      setStatus("camera permission denied", "status-offline");
    });

    send({
      type: "register-camera",
      cameraName: ui.cameraNameInput.value.trim() || "Mobile Cam"
    });
  };

  socket.onmessage = handleSocketMessage;

  socket.onerror = () => {
    setStatus("signaling error", "status-offline");
  };

  socket.onclose = () => {
    peers.forEach((_pc, sessionId) => closePeer(sessionId));
    ui.watchersText.textContent = "0";

    if (manuallyClosed) {
      setStatus("offline", "status-offline");
      return;
    }

    reconnectAttempts += 1;
    setStatus(`reconnecting (${reconnectAttempts})`, "status-warn");
    reconnectTimer = setTimeout(connectSocket, 1200);
  };
}

ui.connectBtn.addEventListener("click", () => {
  manuallyClosed = false;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  connectSocket();
});

window.addEventListener("beforeunload", () => {
  manuallyClosed = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
  }
  peers.forEach((_pc, sessionId) => closePeer(sessionId));
  socket?.close();
  localStream?.getTracks().forEach((track) => track.stop());
});

connectSocket();
