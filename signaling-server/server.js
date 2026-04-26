import { randomUUID } from "node:crypto";
import { WebSocketServer } from "ws";

const SIGNAL_PORT = Number(process.env.SIGNAL_PORT || 8080);
const HEARTBEAT_MS = 25_000;

const peers = new Map();
const cameras = new Map();
const sessions = new Map();

const wss = new WebSocketServer({
  port: SIGNAL_PORT,
  perMessageDeflate: false
});

function toCameraDto(camera) {
  return {
    cameraId: camera.cameraId,
    cameraName: camera.cameraName,
    deviceId: camera.deviceId
  };
}

function send(socket, payload) {
  if (!socket || socket.readyState !== 1) {
    return;
  }
  socket.send(JSON.stringify(payload));
}

function sendToPeer(socketId, payload) {
  const peer = peers.get(socketId);
  if (!peer) {
    return;
  }
  send(peer.socket, payload);
}

function broadcastToDashboards(payload) {
  peers.forEach((peer) => {
    if (peer.role === "dashboard") {
      send(peer.socket, payload);
    }
  });
}

function endSession(sessionId, reason = "stopped") {
  const session = sessions.get(sessionId);
  if (!session) {
    return;
  }
  sessions.delete(sessionId);

  sendToPeer(session.dashboardSocketId, {
    type: "watch-stopped",
    sessionId,
    cameraId: session.cameraId,
    reason
  });
  sendToPeer(session.cameraSocketId, {
    type: "watch-stopped",
    sessionId,
    cameraId: session.cameraId,
    reason
  });
}

function removePeerAndCleanup(socketId) {
  const peer = peers.get(socketId);
  if (!peer) {
    return;
  }

  const relatedSessionIds = [...sessions.values()]
    .filter(
      (session) =>
        session.cameraSocketId === socketId || session.dashboardSocketId === socketId
    )
    .map((session) => session.sessionId);
  relatedSessionIds.forEach((sessionId) => endSession(sessionId, "peer-disconnected"));

  if (peer.role === "camera" && peer.cameraId) {
    cameras.delete(peer.cameraId);
    broadcastToDashboards({
      type: "camera-removed",
      cameraId: peer.cameraId
    });
  }

  peers.delete(socketId);
}

function handleRegisterDashboard(socketId) {
  const peer = peers.get(socketId);
  if (!peer) {
    return;
  }
  peer.role = "dashboard";
  send(peer.socket, {
    type: "camera-list",
    cameras: [...cameras.values()].map(toCameraDto)
  });
}

function handleRegisterCamera(socketId, payload) {
  const peer = peers.get(socketId);
  if (!peer) {
    return;
  }
  if (peer.cameraId) {
    return;
  }

  const cameraId = `cam-${randomUUID().slice(0, 8)}`;
  const cameraName =
    typeof payload.cameraName === "string" && payload.cameraName.trim()
      ? payload.cameraName.trim().slice(0, 60)
      : "Mobile Cam";
  const deviceId = `dev-${socketId.slice(0, 8)}`;

  peer.role = "camera";
  peer.cameraId = cameraId;

  const camera = {
    cameraId,
    cameraName,
    deviceId,
    socketId
  };
  cameras.set(cameraId, camera);

  send(peer.socket, {
    type: "camera-registered",
    cameraId,
    deviceId
  });

  broadcastToDashboards({
    type: "camera-added",
    camera: toCameraDto(camera)
  });
}

function handleWatchCamera(socketId, payload) {
  const peer = peers.get(socketId);
  if (!peer || peer.role !== "dashboard") {
    return;
  }

  const { cameraId, sessionId, sdp } = payload;
  if (!cameraId || !sessionId || !sdp) {
    send(peer.socket, {
      type: "watch-error",
      cameraId,
      reason: "invalid-watch-payload"
    });
    return;
  }

  const camera = cameras.get(cameraId);
  if (!camera) {
    send(peer.socket, {
      type: "watch-error",
      cameraId,
      reason: "camera-not-found"
    });
    return;
  }

  [...sessions.values()]
    .filter(
      (session) =>
        session.dashboardSocketId === socketId && session.cameraId === cameraId
    )
    .forEach((session) => endSession(session.sessionId, "replaced"));

  const session = {
    sessionId,
    cameraId,
    dashboardSocketId: socketId,
    cameraSocketId: camera.socketId
  };
  sessions.set(sessionId, session);

  sendToPeer(camera.socketId, {
    type: "watch-offer",
    sessionId,
    cameraId,
    dashboardId: socketId,
    sdp
  });
}

function forwardToSessionPeer(socketId, payload, sourceRole, targetType) {
  const session = sessions.get(payload.sessionId);
  if (!session) {
    return;
  }

  const sourceAllowed =
    sourceRole === "camera"
      ? session.cameraSocketId === socketId
      : session.dashboardSocketId === socketId;
  if (!sourceAllowed) {
    return;
  }

  const targetSocketId =
    sourceRole === "camera" ? session.dashboardSocketId : session.cameraSocketId;
  sendToPeer(targetSocketId, {
    type: targetType,
    sessionId: payload.sessionId,
    cameraId: session.cameraId,
    sdp: payload.sdp,
    candidate: payload.candidate
  });
}

function handleStopWatch(socketId, payload) {
  const session = sessions.get(payload.sessionId);
  if (!session) {
    return;
  }
  if (session.dashboardSocketId !== socketId && session.cameraSocketId !== socketId) {
    return;
  }
  endSession(payload.sessionId, payload.reason || "stopped");
}

function handleSignalMessage(socketId, rawMessage) {
  let payload = null;
  try {
    payload = JSON.parse(rawMessage.toString());
  } catch (_error) {
    return;
  }

  switch (payload.type) {
    case "register-dashboard":
      handleRegisterDashboard(socketId);
      break;
    case "register-camera":
      handleRegisterCamera(socketId, payload);
      break;
    case "watch-camera":
      handleWatchCamera(socketId, payload);
      break;
    case "camera-answer":
      forwardToSessionPeer(socketId, payload, "camera", "camera-answer");
      break;
    case "watcher-ice":
      forwardToSessionPeer(socketId, payload, "dashboard", "watcher-ice");
      break;
    case "camera-ice":
      forwardToSessionPeer(socketId, payload, "camera", "camera-ice");
      break;
    case "stop-watch":
      handleStopWatch(socketId, payload);
      break;
    case "switch-program":
      // Reserved for routers/SFUs if output switching needs backend orchestration.
      break;
    default:
      break;
  }
}

wss.on("connection", (socket) => {
  const socketId = randomUUID();
  socket.isAlive = true;
  peers.set(socketId, {
    socket,
    role: "unknown",
    cameraId: null
  });

  send(socket, {
    type: "welcome",
    socketId
  });

  socket.on("pong", () => {
    socket.isAlive = true;
  });

  socket.on("message", (message) => {
    handleSignalMessage(socketId, message);
  });

  socket.on("close", () => {
    removePeerAndCleanup(socketId);
  });

  socket.on("error", () => {
    removePeerAndCleanup(socketId);
  });
});

setInterval(() => {
  wss.clients.forEach((socket) => {
    if (!socket.isAlive) {
      socket.terminate();
      return;
    }
    socket.isAlive = false;
    socket.ping();
  });
}, HEARTBEAT_MS);

console.log(`[signal] WebSocket signaling server running on ws://localhost:${SIGNAL_PORT}`);
