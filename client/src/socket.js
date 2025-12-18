/**
 * Socket.IO Client Connection
 * Connects to the backend server for real-time collaboration
 * 
 * Uses VITE_BACKEND_URL environment variable for VS Code port forwarding
 * Defaults to localhost:5000 for local development
 */

import { io } from 'socket.io-client';

// Get backend URL from environment variable or use default
let BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';
// Remove trailing slash if present
BACKEND_URL = BACKEND_URL.replace(/\/$/, '');

console.log('Connecting to backend:', BACKEND_URL);

// Create and export the socket instance with enhanced configuration for port forwarding
export const socket = io(BACKEND_URL, {
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    transports: ['websocket', 'polling'], // Support both websocket and polling for port forwarding
    upgrade: true,
    rememberUpgrade: true,
    forceNew: false,
    multiplex: true,
    path: '/socket.io/',
    query: {},
    extraHeaders: {}
});

// Connection event handlers for debugging
socket.on('connect', () => {
    console.log('✅ Connected to server:', socket.id);
});

socket.on('disconnect', (reason) => {
    console.log('❌ Disconnected from server:', reason);
});

socket.on('connect_error', (error) => {
    console.error('Connection error:', error.message || error);
});

socket.on('error', (error) => {
    console.error('Socket error:', error);
});

export default socket;
