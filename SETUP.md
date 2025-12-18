# AlgoBoard - Setup & Installation Guide

## Prerequisites

- [Node.js](https://nodejs.org/) (v16 or higher)
- npm (comes with Node.js)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (for Piston code execution)

## Project Structure

```
AlgoBoard/
├── client/                 # React frontend (Vite)
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── socket.js      # Socket.IO client config
│   ├── package.json
│   └── .env               # Frontend environment variables
├── server/                # Node.js backend (Express + Socket.IO)
│   ├── server.js
│   ├── package.json
│   └── .env               # Backend environment variables
├── docker-compose.yml     # Piston service configuration
├── .env.example           # Example environment variables
└── README.md
```

## Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd AlgoBoard
```

### 2. Setup Environment Variables

Copy `.env.example` to `.env` in the root directory:

```bash
cp .env.example .env
```

For local development, the defaults should work. For port forwarding, update `VITE_BACKEND_URL`.

### 3. Start Piston (Code Execution Engine)

```bash
docker-compose up -d
```

Verify Piston is running:

```bash
docker ps
```

You should see the Piston container running on port 2000.

### 4. Install Backend Dependencies

```bash
cd server
npm install
npm start
```

Server will run on `http://localhost:5000`

### 5. Install Frontend Dependencies (in a new terminal)

```bash
cd client
npm install
npm run dev
```

Frontend will run on `http://localhost:3000`

### 6. Open in Browser

Navigate to `http://localhost:3000` and create a new room to start collaborating!

## Environment Variables

### Root `.env`

```env
PORT=5000
PISTON_URL=http://localhost:2000
VITE_BACKEND_URL=http://localhost:5000
NODE_ENV=development
```

### Server `.env` (optional, overrides root)

```env
PORT=5000
PISTON_URL=http://localhost:2000
NODE_ENV=development
```

### Client `.env` (optional, for port forwarding)

```env
VITE_BACKEND_URL=https://your-forwarded-url.com
```

## Port Forwarding Setup (VS Code)

1. Open VS Code's **Ports** panel: `View > Open View... > Ports`
2. Forward port **5000** (backend)
3. Forward port **3000** (frontend)
4. Right-click each port → **"Make Public"**
5. Update `client/.env`:
   ```env
   VITE_BACKEND_URL=https://your-forwarded-5000-url
   ```
6. Restart frontend: `npm run dev`

## Supported Languages

- Python
- JavaScript
- Java
- C++
- C
- C#
- Go
- Rust
- Ruby
- TypeScript

## Troubleshooting

### Piston not responding

```bash
# Check if Docker is running
docker ps

# Check Piston logs
docker logs piston

# Restart Piston
docker-compose restart
```

### Port already in use

```bash
# Find process using port 5000
netstat -ano | findstr :5000

# Kill process (replace PID)
taskkill /PID <PID> /F
```

### WebSocket connection issues

- Check browser console for errors
- Verify backend URL in `.env`
- Ensure CORS is enabled (should be by default)

## Development

### File Structure

- **Frontend**: React + Vite + Socket.IO client
- **Backend**: Express + Socket.IO server
- **Real-time**: WebSocket + polling fallback
- **Code Execution**: Piston API

### Key Features

- Real-time collaborative drawing
- Code editor with syntax highlighting
- Multi-language code compilation
- DSA visualization tools
- Room-based sessions

## Deployment

For production deployment:

1. Build frontend: `cd client && npm run build`
2. Set `NODE_ENV=production`
3. Use environment variables for URLs
4. Enable HTTPS for port forwarding
5. Configure proper CORS origins

## License

MIT

## Support

For issues or questions, check the README.md or PORT_FORWARDING_GUIDE.md
