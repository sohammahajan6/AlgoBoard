/**
 * Main Application Component
 * 
 * Handles routing between:
 * - Home page: Create or join rooms
 * - Room page: Whiteboard + Code Editor collaboration
 */

import { Routes, Route, useNavigate, useParams } from 'react-router-dom';
import { useState, useEffect, useCallback } from 'react';
import { socket } from './socket';
import Whiteboard from './components/Whiteboard';
import CodeEditor from './components/CodeEditor';
import CodeCompiler from './components/CodeCompiler';

// Get backend URL for API calls (strip trailing slashes to avoid double "//" in paths)
const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000').replace(/\/+$/, '');

/**
 * Home Page Component
 * Allows users to create a new room or join an existing one
 */
function HomePage() {
    const navigate = useNavigate();
    const [roomId, setRoomId] = useState('');
    const [isCreating, setIsCreating] = useState(false);

    // Create a new room via API
    const createRoom = async () => {
        setIsCreating(true);
        try {
            const response = await fetch(`${BACKEND_URL}/api/create-room`);
            const data = await response.json();
            navigate(`/room/${data.roomId}`);
        } catch (error) {
            console.error('Failed to create room:', error);
            alert('Failed to create room. Is the server running?');
        } finally {
            setIsCreating(false);
        }
    };

    // Join an existing room
    const joinRoom = (e) => {
        e.preventDefault();
        if (roomId.trim()) {
            navigate(`/room/${roomId.trim()}`);
        }
    };

    return (
        <div className="home-page">
            <div className="home-container">
                <div className="home-header">
                    <h1>AlgoBoard</h1>
                    <p>Collaborative DSA Visualization</p>
                </div>

                <div className="home-actions">
                    <button
                        className="btn btn-primary"
                        onClick={createRoom}
                        disabled={isCreating}
                    >
                        {isCreating ? 'Creating...' : 'Create Room'}
                    </button>

                    <div className="divider">
                        <span>or join existing</span>
                    </div>

                    <form onSubmit={joinRoom} className="join-form">
                        <input
                            type="text"
                            placeholder="Room ID"
                            value={roomId}
                            onChange={(e) => setRoomId(e.target.value)}
                            className="input"
                        />
                        <button type="submit" className="btn btn-secondary" disabled={!roomId.trim()}>
                            Join
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}

/**
 * Room Page Component
 * Main collaboration interface with whiteboard and code editor
 */
function RoomPage() {
    const { roomId } = useParams();
    const navigate = useNavigate();
    const [isConnected, setIsConnected] = useState(false);
    const [userCount, setUserCount] = useState(0);
    const [copied, setCopied] = useState(false);
    const [rightPanelView, setRightPanelView] = useState('textarea'); // 'textarea' or 'compiler'
    const [leftWidth, setLeftWidth] = useState(60); // Percentage width for left panel
    const [isDragging, setIsDragging] = useState(false);

    // Join room on mount
    useEffect(() => {
        if (roomId) {
            socket.emit('join-room', roomId);
        }

        // Handle connection status
        const handleConnect = () => setIsConnected(true);
        const handleDisconnect = () => setIsConnected(false);

        // Handle room state from server
        const handleRoomState = (state) => {
            setUserCount(state.userCount);
        };

        // Handle user join/leave events
        const handleUserJoined = (data) => setUserCount(data.userCount);
        const handleUserLeft = (data) => setUserCount(data.userCount);

        socket.on('connect', handleConnect);
        socket.on('disconnect', handleDisconnect);
        socket.on('room-state', handleRoomState);
        socket.on('user-joined', handleUserJoined);
        socket.on('user-left', handleUserLeft);

        // Set initial connection state
        setIsConnected(socket.connected);

        return () => {
            socket.off('connect', handleConnect);
            socket.off('disconnect', handleDisconnect);
            socket.off('room-state', handleRoomState);
            socket.off('user-joined', handleUserJoined);
            socket.off('user-left', handleUserLeft);
        };
    }, [roomId]);

    // Copy invite link to clipboard
    const copyInviteLink = useCallback(async () => {
        const link = window.location.href;
        try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (error) {
            // Fallback for older browsers
            const textArea = document.createElement('textarea');
            textArea.value = link;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    }, []);

    // Handle resizer drag
    const handleMouseDown = useCallback(() => {
        setIsDragging(true);
        document.body.classList.add('no-select');
    }, []);

    const handleMouseMove = useCallback((e) => {
        if (!isDragging) return;

        const container = document.querySelector('.room-content');
        if (!container) return;

        const containerRect = container.getBoundingClientRect();
        const newLeftWidth = ((e.clientX - containerRect.left) / containerRect.width) * 100;

        // Constrain between 20% and 80%
        if (newLeftWidth >= 20 && newLeftWidth <= 80) {
            setLeftWidth(newLeftWidth);
        }
    }, [isDragging]);

    const handleMouseUp = useCallback(() => {
        setIsDragging(false);
        document.body.classList.remove('no-select');
    }, []);

    useEffect(() => {
        if (isDragging) {
            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
            return () => {
                document.removeEventListener('mousemove', handleMouseMove);
                document.removeEventListener('mouseup', handleMouseUp);
            };
        }
    }, [isDragging, handleMouseMove, handleMouseUp]);

    return (
        <div className="room-page">
            {/* Minimal Header */}
            <header className="room-header">
                <div className="header-left">
                    <button className="btn-back" onClick={() => navigate('/')} title="Back to Home">
                        ←
                    </button>
                    <div className="header-info">
                        <span className={`status-dot ${isConnected ? 'connected' : ''}`} />
                        <span className="user-count">{userCount}</span>
                    </div>
                </div>

                <button className="btn-copy" onClick={copyInviteLink}>
                    {copied ? '✓ Copied' : 'Share'}
                </button>
            </header>

            {/* Main Content */}
            <main className="room-content">
                {/* Left Panel - Whiteboard */}
                <div className="panel whiteboard-panel" style={{ width: `${leftWidth}%` }}>
                    <Whiteboard roomId={roomId} />
                </div>

                {/* Resizer */}
                <div
                    className="resizer"
                    onMouseDown={handleMouseDown}
                    style={{ cursor: isDragging ? 'col-resize' : 'col-resize' }}
                />

                {/* Right Panel - Textarea/Compiler Toggle */}
                <div className="panel right-panel" style={{ width: `${100 - leftWidth}%` }}>
                    {/* Toggle Tabs for Right Panel */}
                    <div className="right-panel-tabs">
                        <button
                            className={`panel-tab ${rightPanelView === 'textarea' ? 'active' : ''}`}
                            onClick={() => setRightPanelView('textarea')}
                        >
                            📝 Code Notes
                        </button>
                        <button
                            className={`panel-tab ${rightPanelView === 'compiler' ? 'active' : ''}`}
                            onClick={() => setRightPanelView('compiler')}
                        >
                            ⚡ Compiler
                        </button>
                    </div>

                    {/* Right Panel Content */}
                    <div className="right-panel-content">
                        {rightPanelView === 'textarea' ? (
                            <CodeEditor roomId={roomId} />
                        ) : (
                            <CodeCompiler socket={socket} roomId={roomId} />
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}

/**
 * Main App Component with Routing
 */
function App() {
    return (
        <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/room/:roomId" element={<RoomPage />} />
        </Routes>
    );
}

export default App;
