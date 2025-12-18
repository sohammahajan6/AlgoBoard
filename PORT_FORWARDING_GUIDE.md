# 🌐 Port Forwarding & Multi-User Setup Guide

This guide helps you set up AlgoBoard for multiple users using VS Code port forwarding or other port forwarding solutions.

## 📋 Common Issues & Fixes

### Issue: "Unexpected token '<', "<!DOCTYPE "... is not valid JSON"

This error occurs when the server returns HTML (error page) instead of JSON. This typically happens with port forwarding when:
- The backend URL is misconfigured
- CORS headers are missing
- The response is being intercepted by a proxy

**Solution:** The latest version includes:
- ✅ Proper CORS headers for all origins
- ✅ Content-Type validation before JSON parsing
- ✅ WebSocket + polling fallback for port forwarding
- ✅ Better error messages in the browser console

### Issue: Multiple Users Can't Connect Simultaneously

**Solution:** The server now supports:
- ✅ Concurrent WebSocket connections
- ✅ Polling transport as fallback
- ✅ Proper room isolation for multiple users
- ✅ Increased payload limits (50MB)

## 🚀 Setup Instructions

### Step 1: Configure Environment Variables

Create a `.env` file in the `client/` directory:

```env
# For local development
VITE_BACKEND_URL=http://localhost:5000

# For VS Code port forwarding (replace with your actual forwarded URL)
# VITE_BACKEND_URL=https://user-abc123.vscode-webview.net

# For other port forwarding solutions
# VITE_BACKEND_URL=https://your-forwarded-domain.com
```

### Step 2: Start the Backend Server

```bash
cd server
npm install
npm start
```

The server will output:
```
🚀 Server running on port 5000
📡 WebSocket ready for connections
🔗 Create room: http://localhost:5000/api/create-room
```

### Step 3: Start the Frontend

```bash
cd client
npm install
npm run dev
```

### Step 4: Test Locally

1. Open `http://localhost:3000` in your browser
2. Create a new room
3. Open the same room in another browser tab/window
4. Test drawing and code compilation

## 🔗 VS Code Port Forwarding Setup

### For Single Machine (Local Testing)

1. Open VS Code Terminal
2. Run both servers:
   ```bash
   # Terminal 1
   cd server && npm start
   
   # Terminal 2
   cd client && npm run dev
   ```
3. Access at `http://localhost:3000`

### For Remote Collaboration (Multiple Machines)

1. **On the host machine (running the servers):**
   - Open VS Code's **Ports** panel: `View > Open View... > Ports`
   - Forward port **5000** (backend)
   - Forward port **3000** (frontend)
   - Right-click each port → **"Make Public"**
   - Copy the forwarded URLs

2. **Create `.env` file in `client/` folder:**
   ```env
   VITE_BACKEND_URL=https://your-forwarded-5000-url
   ```

3. **Restart the frontend:**
   ```bash
   cd client
   npm run dev
   ```

4. **Share the frontend URL** (port 3000) with collaborators

### Example Port Forwarding URLs

VS Code typically generates URLs like:
- Frontend: `https://user-abc123.vscode-webview.net:3000`
- Backend: `https://user-abc123.vscode-webview.net:5000`

Set `VITE_BACKEND_URL` to the backend URL.

## 🔍 Debugging

### Check Backend Connection

Open browser DevTools (F12) and run:
```javascript
// Check if backend is reachable
fetch('http://localhost:5000/api/health')
  .then(r => r.json())
  .then(d => console.log('Backend OK:', d))
  .catch(e => console.error('Backend Error:', e));
```

### Check WebSocket Connection

In browser console:
```javascript
// Should show connection status
console.log(socket.connected);
console.log(socket.id);
```

### View Server Logs

The server logs all requests:
```
GET /api/health
POST /api/execute
```

If you see errors, check:
1. Is Piston running? (for code compilation)
2. Are CORS headers present?
3. Is the backend URL correct?

## 🐳 Docker Setup (Optional)

For production-like setup with Docker:

```bash
# Start all services
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f server
docker-compose logs -f client
```

## 📊 Multi-User Testing

### Test with 3+ Users

1. Create a room: `http://localhost:3000`
2. Copy the room URL
3. Open in multiple browser windows/tabs
4. Test:
   - Drawing synchronization
   - Code changes
   - Code compilation
   - DSA visualizations

### Expected Behavior

- ✅ All users see real-time updates
- ✅ Code execution results appear for all users
- ✅ No "JSON" errors in console
- ✅ Smooth collaboration without lag

## 🆘 Troubleshooting Checklist

- [ ] Backend server is running on port 5000
- [ ] Frontend is running on port 3000
- [ ] `.env` file has correct `VITE_BACKEND_URL`
- [ ] Browser console shows no CORS errors
- [ ] WebSocket connection is established (check DevTools Network tab)
- [ ] Piston is running (if using code compiler)
- [ ] Firewall allows ports 3000 and 5000
- [ ] No proxy/VPN interfering with connections

## 📞 Support

If issues persist:
1. Check browser console for error messages
2. Check server terminal for logs
3. Verify all services are running
4. Try clearing browser cache and reloading
5. Restart both frontend and backend servers

---

**Happy Collaborating! 🎉**
