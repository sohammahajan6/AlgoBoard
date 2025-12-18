# 🧮 AlgoBoard - Real-Time Collaborative DSA Visualization

A powerful real-time collaborative whiteboard designed specifically for **Data Structures and Algorithms** visualization, problem solving, and dry runs. Draw diagrams, visualize data structures, and code together with teammates using WebSocket-based synchronization.

![AlgoBoard](https://img.shields.io/badge/AlgoBoard-DSA%20Visualization-06b6d4?style=for-the-badge)
![Real-time](https://img.shields.io/badge/Real--time-Socket.IO-green?style=flat-square)
![React](https://img.shields.io/badge/React-18.2-blue?style=flat-square)

## ✨ Features

### 🎨 Core Whiteboard
- **Collaborative Drawing** - Draw sketches, diagrams, and visualizations together
- **Tools Included** - Pen, Eraser, Rectangle, Arrow, Text Box, Laser Pointer
- **Canvas Control** - Pan & Zoom for infinite workspace
- **Undo/Redo** - Robust history management for drawing actions
- **Dark Mode** - Optimized for long coding sessions

### 📊 DSA Visualization Tools
- **resizeable Components** - Drag corner handles to resize any data structure (50% - 200%)
- **📦 Arrays** - Visual array with index labels and resizable cells
- **📚 Stacks** - Full Stack visualization with top pointer, push/pop animations
- **🚶 Queues (Linear)** - Linear queue visualization (Rear at end = Full) with front/rear pointers and reset
- **🔗 Linked Lists** - Node-based visualization with arrows, add/delete nodes
- **🌳 Binary Trees** - Hierarchical tree structure with automatic edge connection
- **🕸️ Graphs** - Free-form graph with nodes and directed edges
- **👆 Pointer Variables** - Individual pointers (i, j, mid) to track algorithms

### 💻 Code Collaboration
- **Shared Code Editor** - Real-time collaborative coding environment
- **Algorithm Templates** - Built-in snippets for BFS, DFS, Binary Search, Two Pointers
- **Line Numbers** - Easy reference for pair programming

### ⚡ Code Compiler (NEW!)
- **Multi-Language Support** - Run code in 11 languages: Python, JavaScript, Java, C++, C, C#, Go, Rust, Ruby, TypeScript
- **Piston Integration** - Containerized code execution engine with Docker
- **Real-time Execution** - All users see compilation and output instantly
- **Input/Output** - Custom stdin, execution time, memory usage stats
- **Professional UI** - Syntax highlighting, line numbers, error messages
- **Side-by-Side View** - Toggle between Whiteboard and Compiler seamlessly

### 🔗 Room-Based Sessions
- **Unique Room Links** - Create or join rooms via shareable URLs
- **Real-time Sync** - All state synced instantly via Socket.IO
- **No Database** - In-memory ephemeral sessions

## 🚀 Quick Start

### Prerequisites
- [Node.js](https://nodejs.org/) (v16 or higher)
- npm (comes with Node.js)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (for code compiler)

### 1. Start Piston Code Execution Engine (Optional but Recommended)

If you want to use the code compiler feature, you'll need to install and run **Piston**, a containerized code execution engine that supports 11+ programming languages.

**Important:** You must install Piston on your system before running the code compiler. Piston is a separate service that handles code compilation and execution.

```bash
# From the root directory, start Piston using Docker Compose
docker-compose up -d

# Verify Piston is running
docker ps

# You should see a container named 'piston' running on port 2000
```

**Note:** The application expects Piston to be running at `http://localhost:2000` by default. If you're running Piston on a different host/port, set the `PISTON_URL` environment variable in your `.env` file:

```env
PISTON_URL=http://your-piston-host:2000
```

If Piston is not running, the code compiler feature will be unavailable, but the whiteboard and other features will still work normally.

### 2. Start the Backend Server

```bash
cd server
npm install
npm run dev
```

Server will run at: `http://localhost:5000`

### 3. Start the Frontend (in a new terminal)

```bash
cd client
npm install
npm run dev
```

Frontend will run at: `http://localhost:3000`

### 3. Open in Browser

Navigate to `http://localhost:3000` and click **"Create New Room"** to start collaborating!

## 🌐 Sharing with Others

### Using VS Code Port Forwarding (Multi-User Support)

1. Open VS Code's **Ports** panel (`View > Open View... > Ports`)
2. Forward both ports **3000** and **5000**
3. Right-click each port and select **"Make Public"**
4. Create a `.env` file in the `client/` folder:
   ```env
   VITE_BACKEND_URL=https://your-forwarded-port-5000-url
   ```
5. Restart the frontend and share the link!

**Note:** The application now supports multiple concurrent users with proper CORS handling, WebSocket + polling fallback, and robust JSON response validation for port forwarding scenarios.

## 🎯 Use Cases

- **DSA Interview Prep** - Practice with friends, visualize algorithms
- **Teaching & Tutoring** - Explain data structures visually
- **Dry Runs** - Step through algorithms together
- **Code Reviews** - Annotate and discuss code with diagrams
- **Whiteboard Interviews** - Mock interview practice

## 🐛 Troubleshooting

**Connection fails:**
- Ensure both server (5000) and client (3000) are running
- Check browser console for WebSocket errors

**Made with ❤️ for DSA enthusiasts**
