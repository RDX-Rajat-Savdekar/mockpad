export const WS_SERVER = import.meta.env.VITE_WS_SERVER ?? 'ws://localhost:1234'
export const API_BASE = WS_SERVER.replace('wss://', 'https://').replace('ws://', 'http://')
