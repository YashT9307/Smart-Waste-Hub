import { io } from "socket.io-client";

// One shared live connection. It reconnects automatically and re-authenticates
// with the current JWT each time (so it keeps working after a refresh/login).
let socket = null;

export function connectSocket(token) {
  disconnectSocket();
  socket = io(import.meta.env.VITE_API_URL || "/", {
    auth: { token },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionDelayMax: 8000,
  });
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
}

export const getSocket = () => socket;
