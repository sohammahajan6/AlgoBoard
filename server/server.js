/**
 * Real-Time Collaborative Whiteboard Server
 * 
 * This server handles WebSocket connections for real-time collaboration
 * using Socket.IO. It supports room-based sessions for drawing, code editing,
 * and DSA visualization tools.
 */

// Load environment variables
require('dotenv').config();

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

// Initialize Express app
const app = express();
const server = http.createServer(app);

// Configure Socket.IO with CORS for React frontend
const io = new Server(server, {
  cors: {
    origin: '*', // Allow all origins for VS Code port forwarding
    methods: ['GET', 'POST'],
    credentials: false
  },
  transports: ['websocket', 'polling'] // Support both websocket and polling for port forwarding
});

// Enable CORS for Express routes with proper headers
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type'],
  credentials: false
}));

// Handle preflight requests
app.options('*', cors());

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Request logging middleware for debugging
app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});

// Piston configuration
const PISTON_URL = process.env.PISTON_URL || 'http://localhost:2000';

// In-memory storage for room states (no database)
const roomStates = new Map();

/**
 * Initialize or get room state
 * Each room stores its code content, drawing history, and DSA tools state
 */
function getRoomState(roomId) {
  if (!roomStates.has(roomId)) {
    roomStates.set(roomId, {
      code: '// Start coding here...\n// Share this room with your friend to collaborate!',
      drawings: [], // Array of draw commands for replay
      strokes: [],
      arrays: [],
      images: [],
      graphs: [],
      trees: [],
      textBoxes: [],
      pointers: [],
      linkedLists: [],
      stacks: [],
      queues: [],
      users: new Set(),
      // DSA Tools state
      variables: [{ name: 'i', value: '0' }, { name: 'j', value: '0' }],
      stepCount: 0,
      // Compiler state
      compilerCode: '# Write your code here\nprint("Hello, World!")',
      compilerLanguage: 'python', // Python
      compilerInput: '',
      compilerOutput: null
    });
  }
  return roomStates.get(roomId);
}

// REST endpoint to generate a new room ID
app.get('/api/create-room', (req, res) => {
  const roomId = uuidv4();
  getRoomState(roomId); // Initialize room state
  res.json({ roomId });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', rooms: roomStates.size });
});

/**
 * Piston API Endpoints
 * Handles code compilation and execution using Piston
 */

// Map frontend language names to Piston runtime names
const PISTON_LANGUAGE_MAP = {
  'python': 'python',
  'javascript': 'javascript',
  'java': 'java',
  'c++': 'c++',  // Piston uses 'c++' not 'cpp'
  'c': 'c',
  'csharp': 'csharp',
  'go': 'go',
  'rust': 'rust',
  'ruby': 'ruby',
  'typescript': 'typescript'
};

// Get available runtimes from Piston first
let availableRuntimes = {};

async function initializeRuntimes() {
  try {
    const response = await fetch(`${PISTON_URL}/api/v2/runtimes`);
    const runtimes = await response.json();
    runtimes.forEach(runtime => {
      availableRuntimes[runtime.language] = runtime.version;
    });
    console.log('Available Piston runtimes:', Object.keys(availableRuntimes));
  } catch (error) {
    console.error('Failed to fetch Piston runtimes:', error.message);
  }
}

// Initialize runtimes on startup
initializeRuntimes();

// Submit code for execution
app.post('/api/execute', async (req, res) => {
  try {
    const { source_code, language, stdin } = req.body;
    
    if (!source_code || !language) {
      return res.status(400).json({ error: 'Missing source_code or language' });
    }

    const pistonLanguage = PISTON_LANGUAGE_MAP[language] || language;
    
    // Get the latest available version for this language
    const version = availableRuntimes[pistonLanguage];
    
    if (!version) {
      return res.status(400).json({ 
        error: `Language '${pistonLanguage}' not available in Piston`,
        available: Object.keys(availableRuntimes)
      });
    }

    // Determine file name/extension based on language
    let fileName = 'code.py';
    if (language === 'c++') fileName = 'code.cpp';
    else if (language === 'c') fileName = 'code.c';
    else if (language === 'java') fileName = 'Main.java';
    else if (language === 'rust') fileName = 'main.rs';
    else if (language === 'go') fileName = 'main.go';
    else if (language === 'csharp') fileName = 'code.cs';
    else if (language === 'ruby') fileName = 'code.rb';
    else if (language === 'typescript') fileName = 'code.ts';
    else if (language === 'javascript') fileName = 'code.js';

    console.log(`Executing ${pistonLanguage} v${version} with file: ${fileName}`);

    const response = await fetch(`${PISTON_URL}/api/v2/execute`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        language: pistonLanguage,
        version: version,
        files: [{
          name: fileName,
          content: source_code
        }],
        stdin: stdin || '',
        compile_timeout: 10000,
        run_timeout: 3000,
        compile_memory_limit: -1,
        run_memory_limit: -1
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Piston API error: ${response.status} ${response.statusText}`, errorText);
      return res.status(response.status).json({ 
        error: 'Piston execution failed', 
        details: `${response.status}: ${response.statusText}`,
        piston_response: errorText.substring(0, 500)
      });
    }

    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error('Piston execution error:', error);
    res.status(500).json({ 
      error: 'Failed to execute code', 
      details: error.message,
      piston_url: PISTON_URL
    });
  }
});

// Get supported languages (runtimes)
app.get('/api/languages', async (req, res) => {
  try {
    const response = await fetch(`${PISTON_URL}/api/v2/runtimes`);
    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error('Piston languages error:', error);
    res.status(500).json({ error: 'Failed to fetch languages', details: error.message });
  }
});



// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  let currentRoom = null;

  /**
   * Handle user joining a room
   * Sends existing room state (code + drawings + DSA state) to the new user
   */
  socket.on('join-room', (roomId) => {
    // Leave previous room if any
    if (currentRoom) {
      socket.leave(currentRoom);
      const prevState = roomStates.get(currentRoom);
      if (prevState) {
        prevState.users.delete(socket.id);
      }
    }

    // Join the new room
    currentRoom = roomId;
    socket.join(roomId);

    const roomState = getRoomState(roomId);
    roomState.users.add(socket.id);

    console.log(`User ${socket.id} joined room: ${roomId}`);

    // Send current room state to the joining user
    socket.emit('room-state', {
      code: roomState.code,
      drawings: roomState.drawings,
      strokes: roomState.strokes,
      arrays: roomState.arrays,
      images: roomState.images,
      graphs: roomState.graphs,
      trees: roomState.trees,
      textBoxes: roomState.textBoxes,
      pointers: roomState.pointers,
      linkedLists: roomState.linkedLists,
      stacks: roomState.stacks,
      queues: roomState.queues,
      userCount: roomState.users.size,
      variables: roomState.variables,
      stepCount: roomState.stepCount,
      compilerCode: roomState.compilerCode,
      compilerLanguage: roomState.compilerLanguage,
      compilerInput: roomState.compilerInput,
      compilerOutput: roomState.compilerOutput
    });

    // Notify others in the room
    socket.to(roomId).emit('user-joined', {
      userId: socket.id,
      userCount: roomState.users.size
    });
  });

  /**
   * Handle drawing events
   * Broadcasts draw data to all other users in the room
   */
  socket.on('draw', (data) => {
    if (!currentRoom) return;

    const roomState = getRoomState(currentRoom);

    // Store draw command for replay to new users
    roomState.drawings.push(data);

    // Limit stored drawings to prevent memory issues
    if (roomState.drawings.length > 10000) {
      roomState.drawings = roomState.drawings.slice(-5000);
    }

    // Broadcast to all other users in the room
    socket.to(currentRoom).emit('draw', data);
  });

  // Handle strokes update (full strokes array)
  socket.on('strokes-update', (data) => {
    if (!currentRoom) return;
    const roomState = getRoomState(currentRoom);
    roomState.strokes = data.strokes || [];
    socket.to(currentRoom).emit('strokes-update', { strokes: roomState.strokes });
  });

  // Handle arrays update
  socket.on('arrays-update', (data) => {
    if (!currentRoom) return;
    const roomState = getRoomState(currentRoom);
    roomState.arrays = data.arrays || [];
    socket.to(currentRoom).emit('arrays-update', { arrays: roomState.arrays });
  });

  // Handle text boxes update
  socket.on('textboxes-update', (data) => {
    if (!currentRoom) return;
    const roomState = getRoomState(currentRoom);
    roomState.textBoxes = data.textBoxes || [];
    socket.to(currentRoom).emit('textboxes-update', { textBoxes: roomState.textBoxes });
  });

  // Handle pointers update
  socket.on('pointers-update', (data) => {
    if (!currentRoom) return;
    const roomState = getRoomState(currentRoom);
    roomState.pointers = data.pointers || [];
    socket.to(currentRoom).emit('pointers-update', { pointers: roomState.pointers });
  });

  // Handle linked lists update
  socket.on('linkedlists-update', (data) => {
    if (!currentRoom) return;
    const roomState = getRoomState(currentRoom);
    roomState.linkedLists = data.linkedLists || [];
    socket.to(currentRoom).emit('linkedlists-update', { linkedLists: roomState.linkedLists });
  });

  // Handle stacks update
  socket.on('stacks-update', (data) => {
    if (!currentRoom) return;
    const roomState = getRoomState(currentRoom);
    roomState.stacks = data.stacks || [];
    socket.to(currentRoom).emit('stacks-update', { stacks: roomState.stacks });
  });

  // Handle queues update
  socket.on('queues-update', (data) => {
    if (!currentRoom) return;
    const roomState = getRoomState(currentRoom);
    roomState.queues = data.queues || [];
    socket.to(currentRoom).emit('queues-update', { queues: roomState.queues });
  });

  /**
   * Handle cursor position updates
   * Shows where other users are drawing
   */
  socket.on('cursor', (data) => {
    if (!currentRoom) return;

    socket.to(currentRoom).emit('cursor', {
      ...data,
      userId: socket.id
    });
  });

  /**
   * Handle code changes
   * Syncs code editor content across all users in the room
   */
  socket.on('code-change', (data) => {
    if (!currentRoom) return;

    const roomState = getRoomState(currentRoom);
    roomState.code = data.code;

    // Broadcast to all other users in the room
    socket.to(currentRoom).emit('code-change', data);
  });

  /**
   * Handle canvas clear
   * Clears the whiteboard for all users in the room
   */
  socket.on('clear-canvas', () => {
    if (!currentRoom) return;

    const roomState = getRoomState(currentRoom);
    roomState.drawings = [];
    roomState.strokes = [];
    roomState.arrays = [];
    roomState.images = [];
    roomState.graphs = [];
    roomState.trees = [];
    roomState.textBoxes = [];
    roomState.pointers = [];
    roomState.linkedLists = [];
    roomState.stacks = [];
    roomState.queues = [];

    // Broadcast to all users in the room
    socket.to(currentRoom).emit('clear-canvas');
    socket.to(currentRoom).emit('strokes-update', { strokes: [] });
    socket.to(currentRoom).emit('arrays-update', { arrays: [] });
    socket.to(currentRoom).emit('images-update', { images: [] });
    socket.to(currentRoom).emit('graphs-update', { graphs: [] });
    socket.to(currentRoom).emit('trees-update', { trees: [] });
    socket.to(currentRoom).emit('textboxes-update', { textBoxes: [] });
    socket.to(currentRoom).emit('pointers-update', { pointers: [] });
    socket.to(currentRoom).emit('linkedlists-update', { linkedLists: [] });
    socket.to(currentRoom).emit('stacks-update', { stacks: [] });
    socket.to(currentRoom).emit('queues-update', { queues: [] });
  });

  /**
   * Handle variables update (DSA Tools)
   * Syncs variable tracker across all users in the room
   */
  socket.on('variables-update', (data) => {
    if (!currentRoom) return;

    const roomState = getRoomState(currentRoom);
    roomState.variables = data.variables;

    // Broadcast to all other users in the room
    socket.to(currentRoom).emit('variables-update', data);
  });

  /**
   * Handle step counter update (DSA Tools)
   * Syncs step counter across all users in the room
   */
  socket.on('step-update', (data) => {
    if (!currentRoom) return;

    const roomState = getRoomState(currentRoom);
    roomState.stepCount = data.stepCount;

    // Broadcast to all other users in the room
    socket.to(currentRoom).emit('step-update', data);
  });

  /**
   * Handle laser pointer movement
   * Broadcasts laser position to all other users in the room (ephemeral, not stored)
   */
  socket.on('laser-move', (data) => {
    if (!currentRoom) return;

    // Broadcast to all other users in the room (include sender's socket id)
    socket.to(currentRoom).emit('laser-move', {
      ...data,
      oderId: socket.id
    });
  });

  /**
   * Handle laser pointer end
   * Notifies other users when a laser pointer is deactivated
   */
  socket.on('laser-end', (data) => {
    if (!currentRoom) return;

    socket.to(currentRoom).emit('laser-end', {
      oderId: socket.id
    });
  });

  /**
   * Handle images update
   * Syncs uploaded images across all users in the room
   */
  socket.on('images-update', (data) => {
    if (!currentRoom) return;
    const roomState = getRoomState(currentRoom);
    roomState.images = data.images || [];
    socket.to(currentRoom).emit('images-update', { images: roomState.images });
  });

  /**
   * Handle graphs update
   * Syncs graph structures across all users in the room
   */
  socket.on('graphs-update', (data) => {
    if (!currentRoom) return;
    const roomState = getRoomState(currentRoom);
    roomState.graphs = data.graphs || [];
    socket.to(currentRoom).emit('graphs-update', { graphs: roomState.graphs });
  });

  /**
   * Handle trees update
   * Syncs binary tree structures across all users in the room
   */
  socket.on('trees-update', (data) => {
    if (!currentRoom) return;
    const roomState = getRoomState(currentRoom);
    roomState.trees = data.trees || [];
    socket.to(currentRoom).emit('trees-update', { trees: roomState.trees });
  });

  /**
   * Handle compiler code changes
   * Syncs compiler code across all users in the room
   */
  socket.on('compiler-code-change', (data) => {
    if (!currentRoom) return;
    const roomState = getRoomState(currentRoom);
    roomState.compilerCode = data.code;
    socket.to(currentRoom).emit('compiler-code-change', data);
  });

  /**
   * Handle compiler language change
   * Syncs selected language across all users
   */
  socket.on('compiler-language-change', (data) => {
    if (!currentRoom) return;
    const roomState = getRoomState(currentRoom);
    roomState.compilerLanguage = data.languageId;
    socket.to(currentRoom).emit('compiler-language-change', data);
  });

  /**
   * Handle compiler input change
   * Syncs input data across all users
   */
  socket.on('compiler-input-change', (data) => {
    if (!currentRoom) return;
    const roomState = getRoomState(currentRoom);
    roomState.compilerInput = data.input;
    socket.to(currentRoom).emit('compiler-input-change', data);
  });

  /**
   * Handle code execution results
   * Syncs execution output across all users
   */
  socket.on('compiler-output-update', (data) => {
    if (!currentRoom) return;
    const roomState = getRoomState(currentRoom);
    roomState.compilerOutput = data.output;
    socket.to(currentRoom).emit('compiler-output-update', data);
  });

  /**
   * Handle user disconnect
   * Cleans up room state and notifies remaining users
   */
  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);

    if (currentRoom) {
      const roomState = roomStates.get(currentRoom);
      if (roomState) {
        roomState.users.delete(socket.id);

        // Notify remaining users
        io.to(currentRoom).emit('user-left', {
          userId: socket.id,
          userCount: roomState.users.size
        });

        // Clean up empty rooms after a delay (keep for potential rejoin)
        if (roomState.users.size === 0) {
          setTimeout(() => {
            const state = roomStates.get(currentRoom);
            if (state && state.users.size === 0) {
              roomStates.delete(currentRoom);
              console.log(`Room ${currentRoom} cleaned up`);
            }
          }, 60000); // Clean up after 1 minute of inactivity
        }
      }
    }
  });
});

// Start the server
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 WebSocket ready for connections`);
  console.log(`🔗 Create room: http://localhost:${PORT}/api/create-room`);
});
