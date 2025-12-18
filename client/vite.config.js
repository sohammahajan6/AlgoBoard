import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    server: {
        port: 3000,
        host: true, // Allow external connections for VS Code port forwarding
        allowedHosts: ['localhost', '.ngrok-free.app', '.ngrok.io', 'all'] // Allow ngrok and other tunnel hosts
    }
})
