export function resolveSignalUrl() {
  const envUrl = import.meta.env.VITE_SIGNAL_URL;
  if (envUrl) {
    return envUrl;
  }

  const wsProtocol = window.location.protocol === "https:" ? "wss" : "ws";
  const host = window.location.hostname || "localhost";
  const port = import.meta.env.VITE_SIGNAL_PORT || "8080";
  return `${wsProtocol}://${host}:${port}`;
}

export function getIceServers() {
  return [{ urls: ["stun:stun.l.google.com:19302"] }];
}
