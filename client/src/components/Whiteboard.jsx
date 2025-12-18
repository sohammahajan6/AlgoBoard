/**
 * Whiteboard Component - Clean & Simple
 */

import { useRef, useEffect, useState, useCallback } from 'react';
import { socket } from '../socket';
import './Whiteboard.css';

const COLORS = [
    '#ffffff', '#000000', '#ef4444', '#ec4899',
    '#1a1a1a', '#eab308', '#f97316', '#fb923c',
    '#dc2626', '#be185d', '#7c3aed', '#8b5cf6',
    '#a855f7', '#06b6d4', '#3b82f6', '#22c55e',
    '#10b981', '#d1d5db', '#0ea5e9', '#84cc16'
];
const SIZES = [2, 4, 8, 16];
const ERASER_SIZE = 20;

const TOOLS = {
    SELECT: 'select',
    DRAW: 'draw',
    ERASER: 'eraser',
    ARROW: 'arrow',
    RECT: 'rect',
    TEXT: 'text',
    LASER: 'laser'
};

function Whiteboard({ roomId }) {
    const canvasRef = useRef(null);
    const contextRef = useRef(null);

    const [isDrawing, setIsDrawing] = useState(false);
    const [color, setColor] = useState('#ec4899');
    const [brushSize, setBrushSize] = useState(4);
    const [opacity, setOpacity] = useState(100);
    const [tool, setTool] = useState(TOOLS.SELECT); // Default to select mode
    const [showDrawPanel, setShowDrawPanel] = useState(false);
    const [showEraserPanel, setShowEraserPanel] = useState(false);
    const [eraserMode, setEraserMode] = useState('partial'); // 'partial' or 'stroke'
    const lastPosRef = useRef({ x: 0, y: 0 });
    const startPosRef = useRef({ x: 0, y: 0 });

    const [history, setHistory] = useState([]);
    const [historyIndex, setHistoryIndex] = useState(-1);
    const historyInitialized = useRef(false);

    // Strokes for stroke eraser
    const [strokes, setStrokes] = useState([]);
    const currentStrokeRef = useRef(null);

    // Text boxes - persistent and selectable
    const [textBoxes, setTextBoxes] = useState([]);
    const [selectedTextBoxId, setSelectedTextBoxId] = useState(null);

    // Selection rectangle
    const [selectionRect, setSelectionRect] = useState(null);
    const [isSelecting, setIsSelecting] = useState(false);
    const [selectedStrokeIndices, setSelectedStrokeIndices] = useState([]);

    // Array feature
    const [showArrayDialog, setShowArrayDialog] = useState(false);
    const [arraySize, setArraySize] = useState(5);
    const [arrays, setArrays] = useState([]);

    // Linked List feature
    const [linkedLists, setLinkedLists] = useState([]);

    // Stack feature
    const [stacks, setStacks] = useState([]);
    const [showStackDialog, setShowStackDialog] = useState(false);
    const [stackSize, setStackSize] = useState(5);

    // Queue feature
    const [queues, setQueues] = useState([]);
    const [showQueueDialog, setShowQueueDialog] = useState(false);
    const [queueSize, setQueueSize] = useState(5);

    // Pointer variables (for two-pointer, dry-runs)
    const [pointers, setPointers] = useState([]);

    // Laser pointer feature
    const [laserPosition, setLaserPosition] = useState(null);
    const [laserTrail, setLaserTrail] = useState([]);
    const [remoteLasers, setRemoteLasers] = useState({}); // { oderId: { x, y, trail: [] } }
    const laserTrailRef = useRef([]);

    // Image feature
    const [images, setImages] = useState([]);
    const [selectedImageId, setSelectedImageId] = useState(null);
    const fileInputRef = useRef(null);

    // Graph feature (free-form nodes and edges)
    const [graphs, setGraphs] = useState([]);
    const [selectedGraphId, setSelectedGraphId] = useState(null);
    const [connectingNode, setConnectingNode] = useState(null); // For edge creation
    const [showGraphDialog, setShowGraphDialog] = useState(false);

    // Binary Tree feature
    const [binaryTrees, setBinaryTrees] = useState([]);
    const [showTreeDialog, setShowTreeDialog] = useState(false);
    const [treeInput, setTreeInput] = useState('1,2,3,4,5,6,7');

    // Viewport transform state (Zoom/Pan)
    const [view, setView] = useState({ x: 0, y: 0, scale: 1 });
    const wrapperRef = useRef(null);

    // Canvas setup
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const resizeCanvas = () => {
            const container = canvas.closest('.canvas-wrapper'); // Use wrapper for size source
            if (!container) return;
            const rect = container.getBoundingClientRect();
            // Don't resize if rect is 0 (hidden)
            if (rect.width === 0 || rect.height === 0) return;

            // We want canvas resolution to match screen resolution (unscaled)
            const imageData = contextRef.current?.getImageData(0, 0, canvas.width, canvas.height); // This might be lossy if size changes drastically

            // Set canvas logic size to match the wrapper size (viewport)
            // Note: If we are zoomed in/out, we might want higher res? 
            // For simplicity, keep 1:1 with viewport pixels.
            canvas.width = rect.width;
            canvas.height = rect.height;

            const ctx = canvas.getContext('2d');
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = color;
            ctx.lineWidth = brushSize;
            contextRef.current = ctx;

            ctx.fillStyle = '#16161e';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            if (imageData && imageData.width > 0) {
                ctx.putImageData(imageData, 0, 0);
            }

            // Save initial blank state to history
            if (!historyInitialized.current) {
                historyInitialized.current = true;
                const initialState = canvas.toDataURL();
                setHistory([initialState]);
                setHistoryIndex(0);
            }
        };

        resizeCanvas();
        window.addEventListener('resize', resizeCanvas);
        return () => window.removeEventListener('resize', resizeCanvas);
    }, []);

    useEffect(() => {
        if (contextRef.current) {
            contextRef.current.strokeStyle = color;
            contextRef.current.lineWidth = brushSize;
        }
    }, [color, brushSize]);

    useEffect(() => {
        const handleClick = (e) => {
            if (!e.target.closest('.tool-with-panel')) {
                setShowDrawPanel(false);
                setShowEraserPanel(false);
            }
        };
        document.addEventListener('click', handleClick);
        return () => document.removeEventListener('click', handleClick);
    }, []);

    // History
    const saveToHistory = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const imageData = canvas.toDataURL();
        const newHistory = history.slice(0, historyIndex + 1);
        newHistory.push(imageData);
        if (newHistory.length > 50) newHistory.shift();
        setHistory(newHistory);
        setHistoryIndex(newHistory.length - 1);
    }, [history, historyIndex]);

    const undo = useCallback(() => {
        if (historyIndex < 1 || history.length === 0) return;
        const newIndex = historyIndex - 1;
        setHistoryIndex(newIndex);

        if (newIndex === 0) {
            // Clear to initial blank state
            const ctx = contextRef.current;
            ctx.fillStyle = '#16161e';
            ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        } else {
            const img = new Image();
            img.onload = () => {
                const ctx = contextRef.current;
                ctx.fillStyle = '#16161e';
                ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);
                ctx.drawImage(img, 0, 0);
            };
            img.src = history[newIndex];
        }
    }, [history, historyIndex]);

    const redo = useCallback(() => {
        if (historyIndex >= history.length - 1) return;
        const newIndex = historyIndex + 1;
        setHistoryIndex(newIndex);
        const img = new Image();
        img.onload = () => {
            const ctx = contextRef.current;
            ctx.fillStyle = '#16161e';
            ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);
            ctx.drawImage(img, 0, 0);
        };
        img.src = history[newIndex];
    }, [history, historyIndex]);

    // Keyboard shortcuts
    useEffect(() => {
        const handleKeyDown = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
                e.preventDefault();
                undo();
            } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
                e.preventDefault();
                redo();
            } else if ((e.ctrlKey || e.metaKey) && (e.key === 'l' || e.key === 'L')) {
                // Toggle laser pointer with Ctrl+L
                e.preventDefault();
                setTool(prev => prev === TOOLS.LASER ? TOOLS.SELECT : TOOLS.LASER);
                setShowDrawPanel(false);
                setShowEraserPanel(false);
            } else if (e.key === 'Escape') {
                // Clear selection and turn off laser
                setSelectedStrokeIndices([]);
                setSelectedTextBoxId(null);
                if (tool === TOOLS.LASER) {
                    setTool(TOOLS.SELECT);
                }
            }
            // Note: Delete is handled separately after redrawAllStrokes is defined
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [undo, redo, tool]);

    // Drawing functions
    const drawLine = useCallback((x0, y0, x1, y1, strokeColor, strokeSize, strokeOpacity = 1) => {
        const ctx = contextRef.current;
        if (!ctx) return;
        ctx.save();
        ctx.globalAlpha = strokeOpacity;
        ctx.beginPath();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = strokeSize;
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
        ctx.closePath();
        ctx.restore();
    }, []);

    const drawRect = useCallback((x, y, width, height, strokeColor, strokeOpacity = 1) => {
        const ctx = contextRef.current;
        if (!ctx) return;
        ctx.save();
        ctx.globalAlpha = strokeOpacity;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, width, height);
        ctx.restore();
    }, []);

    const drawArrow = useCallback((x0, y0, x1, y1, strokeColor, strokeOpacity = 1) => {
        const ctx = contextRef.current;
        if (!ctx) return;
        const headLength = 12;
        const angle = Math.atan2(y1 - y0, x1 - x0);
        ctx.save();
        ctx.globalAlpha = strokeOpacity;
        ctx.beginPath();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2;
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x1 - headLength * Math.cos(angle - Math.PI / 6), y1 - headLength * Math.sin(angle - Math.PI / 6));
        ctx.moveTo(x1, y1);
        ctx.lineTo(x1 - headLength * Math.cos(angle + Math.PI / 6), y1 - headLength * Math.sin(angle + Math.PI / 6));
        ctx.stroke();
        ctx.restore();
    }, []);

    const drawText = useCallback((x, y, text, textColor, textOpacity = 1) => {
        const ctx = contextRef.current;
        if (!ctx) return;
        ctx.save();
        ctx.globalAlpha = textOpacity;
        ctx.font = '16px Inter, sans-serif';
        ctx.fillStyle = textColor;
        ctx.fillText(text, x, y);
        ctx.restore();
    }, []);

    const clearCanvas = useCallback(() => {
        const canvas = canvasRef.current;
        const ctx = contextRef.current;
        if (!canvas || !ctx) return;
        ctx.fillStyle = '#16161e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }, []);

    // Redraw all strokes
    const redrawAllStrokes = useCallback((strokeList) => {
        clearCanvas();
        strokeList.forEach(stroke => {
            if (stroke.type === 'line') {
                stroke.points.forEach((point, i) => {
                    if (i === 0) return;
                    const prev = stroke.points[i - 1];
                    drawLine(prev.x, prev.y, point.x, point.y, stroke.color, stroke.size, stroke.opacity ?? 1);
                });
            } else if (stroke.type === 'arrow') {
                drawArrow(stroke.x0, stroke.y0, stroke.x1, stroke.y1, stroke.color, stroke.opacity ?? 1);
            } else if (stroke.type === 'rect') {
                drawRect(stroke.x, stroke.y, stroke.width, stroke.height, stroke.color, stroke.opacity ?? 1);
            } else if (stroke.type === 'text') {
                drawText(stroke.x, stroke.y, stroke.text, stroke.color, stroke.opacity ?? 1);
            }
        });
    }, [clearCanvas, drawLine, drawArrow, drawRect, drawText]);

    // Delete key handler (needs redrawAllStrokes to be defined)
    useEffect(() => {
        const handleDeleteKey = (e) => {
            if (e.key === 'Delete' || e.key === 'Backspace') {
                // Don't delete if typing in an input
                if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

                if (selectedStrokeIndices.length > 0) {
                    const newStrokes = strokes.filter((_, i) => !selectedStrokeIndices.includes(i));
                    setStrokes(newStrokes);
                    redrawAllStrokes(newStrokes);
                    socket.emit('strokes-update', { strokes: newStrokes });
                    setSelectedStrokeIndices([]);
                    saveToHistory();
                }
                if (selectedTextBoxId) {
                    setTextBoxes(prev => {
                        const newBoxes = prev.filter(b => b.id !== selectedTextBoxId);
                        socket.emit('textboxes-update', { textBoxes: newBoxes });
                        return newBoxes;
                    });
                    setSelectedTextBoxId(null);
                }
            }
        };
        window.addEventListener('keydown', handleDeleteKey);
        return () => window.removeEventListener('keydown', handleDeleteKey);
    }, [selectedStrokeIndices, strokes, redrawAllStrokes, saveToHistory, selectedTextBoxId]);

    // Find stroke near a point
    const findStrokeAtPoint = useCallback((x, y, strokeList) => {
        const threshold = 15;
        for (let i = strokeList.length - 1; i >= 0; i--) {
            const stroke = strokeList[i];
            if (stroke.type === 'line' && stroke.points) {
                for (const point of stroke.points) {
                    const dist = Math.sqrt((point.x - x) ** 2 + (point.y - y) ** 2);
                    if (dist < threshold) return i;
                }
            } else if (stroke.type === 'arrow') {
                const dist = pointToLineDistance(x, y, stroke.x0, stroke.y0, stroke.x1, stroke.y1);
                if (dist < threshold) return i;
            } else if (stroke.type === 'rect') {
                if (x >= stroke.x - threshold && x <= stroke.x + stroke.width + threshold &&
                    y >= stroke.y - threshold && y <= stroke.y + stroke.height + threshold) {
                    return i;
                }
            }
        }
        return -1;
    }, []);

    // Helper for point to line distance
    const pointToLineDistance = (px, py, x1, y1, x2, y2) => {
        const A = px - x1;
        const B = py - y1;
        const C = x2 - x1;
        const D = y2 - y1;
        const dot = A * C + B * D;
        const lenSq = C * C + D * D;
        let param = lenSq !== 0 ? dot / lenSq : -1;
        let xx, yy;
        if (param < 0) { xx = x1; yy = y1; }
        else if (param > 1) { xx = x2; yy = y2; }
        else { xx = x1 + param * C; yy = y1 + param * D; }
        return Math.sqrt((px - xx) ** 2 + (py - yy) ** 2);
    };

    // Socket events
    useEffect(() => {
        const handleRoomState = (state) => {
            // Replay drawings
            if (state.drawings?.length > 0) {
                state.drawings.forEach(data => {
                    if (data.type === 'line' || !data.type) drawLine(data.x0, data.y0, data.x1, data.y1, data.color, data.size, data.opacity ?? 1);
                    else if (data.type === 'arrow') drawArrow(data.x0, data.y0, data.x1, data.y1, data.color, data.opacity ?? 1);
                    else if (data.type === 'rect') drawRect(data.x, data.y, data.width, data.height, data.color, data.opacity ?? 1);
                    else if (data.type === 'text') drawText(data.x, data.y, data.text, data.color, data.opacity ?? 1);
                });
            }

            // Restore full state for interactive overlays
            if (state.arrays) setArrays(state.arrays);
            if (state.strokes) {
                setStrokes(state.strokes || []);
                redrawAllStrokes(state.strokes || []);
            }
            if (state.images) setImages(state.images || []);
            if (state.graphs) setGraphs(state.graphs || []);
            if (state.trees) setBinaryTrees(state.trees || []);
            if (state.textBoxes) setTextBoxes(state.textBoxes || []);
            if (state.pointers) setPointers(state.pointers || []);
            if (state.linkedLists) setLinkedLists(state.linkedLists || []);
            if (state.stacks) setStacks(state.stacks || []);
            if (state.queues) setQueues(state.queues || []);
        };

        const handleDraw = (data) => {
            if (data.type === 'line' || !data.type) drawLine(data.x0, data.y0, data.x1, data.y1, data.color, data.size, data.opacity ?? 1);
            else if (data.type === 'arrow') drawArrow(data.x0, data.y0, data.x1, data.y1, data.color, data.opacity ?? 1);
            else if (data.type === 'rect') drawRect(data.x, data.y, data.width, data.height, data.color, data.opacity ?? 1);
            else if (data.type === 'text') drawText(data.x, data.y, data.text, data.color, data.opacity ?? 1);
        };

        const handleClearCanvas = () => clearCanvas();
        const handleArraysUpdate = (data) => setArrays(data.arrays);
        const handleImagesUpdate = (data) => setImages(data.images || []);
        const handleGraphsUpdate = (data) => setGraphs(data.graphs || []);
        const handleTreesUpdate = (data) => setBinaryTrees(data.trees || []);
        const handleStrokesUpdate = (data) => {
            setStrokes(data.strokes || []);
            redrawAllStrokes(data.strokes || []);
        };
        const handleTextBoxesUpdate = (data) => setTextBoxes(data.textBoxes || []);
        const handlePointersUpdate = (data) => setPointers(data.pointers || []);
        const handleLinkedListsUpdate = (data) => setLinkedLists(data.linkedLists || []);
        const handleStacksUpdate = (data) => setStacks(data.stacks || []);
        const handleQueuesUpdate = (data) => setQueues(data.queues || []);

        socket.on('room-state', handleRoomState);
        socket.on('draw', handleDraw);
        socket.on('clear-canvas', handleClearCanvas);
        socket.on('arrays-update', handleArraysUpdate);
        socket.on('images-update', handleImagesUpdate);
        socket.on('graphs-update', handleGraphsUpdate);
        socket.on('trees-update', handleTreesUpdate);
        socket.on('strokes-update', handleStrokesUpdate);
        socket.on('textboxes-update', handleTextBoxesUpdate);
        socket.on('pointers-update', handlePointersUpdate);
        socket.on('linkedlists-update', handleLinkedListsUpdate);
        socket.on('stacks-update', handleStacksUpdate);
        socket.on('queues-update', handleQueuesUpdate);

        return () => {
            socket.off('room-state', handleRoomState);
            socket.off('draw', handleDraw);
            socket.off('clear-canvas', handleClearCanvas);
            socket.off('arrays-update', handleArraysUpdate);
            socket.off('images-update', handleImagesUpdate);
            socket.off('graphs-update', handleGraphsUpdate);
            socket.off('trees-update', handleTreesUpdate);
            socket.off('strokes-update', handleStrokesUpdate);
            socket.off('textboxes-update', handleTextBoxesUpdate);
            socket.off('pointers-update', handlePointersUpdate);
            socket.off('linkedlists-update', handleLinkedListsUpdate);
            socket.off('stacks-update', handleStacksUpdate);
            socket.off('queues-update', handleQueuesUpdate);
        };
    }, [drawLine, drawArrow, drawRect, drawText, clearCanvas]);

    // Laser pointer socket events
    useEffect(() => {
        const handleLaserMove = (data) => {
            setRemoteLasers(prev => ({
                ...prev,
                [data.oderId]: {
                    x: data.x,
                    y: data.y,
                    trail: [...(prev[data.oderId]?.trail || []), { x: data.x, y: data.y, time: Date.now() }].slice(-30)
                }
            }));
        };

        const handleLaserEnd = (data) => {
            setRemoteLasers(prev => {
                const newLasers = { ...prev };
                delete newLasers[data.oderId];
                return newLasers;
            });
        };

        socket.on('laser-move', handleLaserMove);
        socket.on('laser-end', handleLaserEnd);

        return () => {
            socket.off('laser-move', handleLaserMove);
            socket.off('laser-end', handleLaserEnd);
        };
    }, []);

    // Laser trail decay effect
    useEffect(() => {
        if (tool !== TOOLS.LASER) {
            // Clear local laser when switching away
            if (laserPosition !== null) {
                setLaserPosition(null);
                setLaserTrail([]);
                laserTrailRef.current = [];
                socket.emit('laser-end', { oderId: socket.id });
            }
            return;
        }

        const interval = setInterval(() => {
            const now = Date.now();
            // Decay local trail
            laserTrailRef.current = laserTrailRef.current.filter(p => now - p.time < 500);
            setLaserTrail([...laserTrailRef.current]);

            // Decay remote trails
            setRemoteLasers(prev => {
                const updated = {};
                Object.keys(prev).forEach(id => {
                    const laser = prev[id];
                    updated[id] = {
                        ...laser,
                        trail: laser.trail.filter(p => now - p.time < 500)
                    };
                });
                return updated;
            });
        }, 30);

        return () => clearInterval(interval);
    }, [tool, laserPosition]);

    // Mouse handlers
    const getMousePos = useCallback((e) => {
        const canvas = canvasRef.current;
        const wrapper = canvas.closest('.canvas-wrapper');
        const rect = wrapper.getBoundingClientRect();
        return {
            x: (e.clientX - rect.left - view.x) / view.scale,
            y: (e.clientY - rect.top - view.y) / view.scale
        };
    }, [view]);

    const handleMouseDown = useCallback((e) => {
        const pos = getMousePos(e);
        lastPosRef.current = pos;
        startPosRef.current = pos;

        // In SELECT mode, check if clicking on a text box or start selection rect
        if (tool === TOOLS.SELECT) {
            const clickedBox = textBoxes.find(box =>
                pos.x >= box.x && pos.x <= box.x + box.width &&
                pos.y >= box.y && pos.y <= box.y + box.height
            );
            if (clickedBox) {
                setSelectedTextBoxId(clickedBox.id);
                setSelectionRect(null);
            } else {
                setSelectedTextBoxId(null);
                // Start drawing selection rectangle
                setIsSelecting(true);
                setSelectionRect({
                    startX: pos.x,
                    startY: pos.y,
                    x: pos.x,
                    y: pos.y,
                    width: 0,
                    height: 0
                });
            }
            return;
        }

        // Create a new text box
        if (tool === TOOLS.TEXT) {
            const newTextBox = {
                id: Date.now(),
                x: pos.x,
                y: pos.y,
                width: 300,
                height: 80,
                text: '',
                bold: false,
                color: '#ffffff'
            };
            setTextBoxes(prev => {
                const newBoxes = [...prev, newTextBox];
                socket.emit('textboxes-update', { textBoxes: newBoxes });
                return newBoxes;
            });
            setSelectedTextBoxId(newTextBox.id);
            setTool(TOOLS.SELECT); // Switch to select mode
            return;
        }

        // For stroke eraser, check if we clicked on a stroke
        if (tool === TOOLS.ERASER && eraserMode === 'stroke') {
            const strokeIndex = findStrokeAtPoint(pos.x, pos.y, strokes);
            if (strokeIndex !== -1) {
                const newStrokes = strokes.filter((_, i) => i !== strokeIndex);
                setStrokes(newStrokes);
                redrawAllStrokes(newStrokes);
                socket.emit('strokes-update', { strokes: newStrokes });
                saveToHistory();
            }
            return;
        }

        // Start a new stroke for draw tool
        if (tool === TOOLS.DRAW) {
            currentStrokeRef.current = {
                type: 'line',
                points: [pos],
                color: color,
                size: brushSize,
                opacity: opacity / 100
            };
        }

        // Deselect any text box when starting to draw
        setSelectedTextBoxId(null);
        setIsDrawing(true);
    }, [getMousePos, tool, eraserMode, strokes, findStrokeAtPoint, redrawAllStrokes, saveToHistory, color, brushSize, textBoxes]);

    const handleMouseMove = useCallback((e) => {
        const pos = getMousePos(e);
        const lastPos = lastPosRef.current;

        // Update selection rectangle
        if (isSelecting && selectionRect) {
            const x = Math.min(selectionRect.startX, pos.x);
            const y = Math.min(selectionRect.startY, pos.y);
            const width = Math.abs(pos.x - selectionRect.startX);
            const height = Math.abs(pos.y - selectionRect.startY);
            setSelectionRect(prev => ({ ...prev, x, y, width, height }));
            return;
        }

        // Handle laser pointer movement
        if (tool === TOOLS.LASER) {
            setLaserPosition({ x: pos.x, y: pos.y });
            const trailPoint = { x: pos.x, y: pos.y, time: Date.now() };
            laserTrailRef.current = [...laserTrailRef.current, trailPoint].slice(-30);
            setLaserTrail([...laserTrailRef.current]);
            socket.emit('laser-move', { x: pos.x, y: pos.y, oderId: socket.id });
            return;
        }

        if (!isDrawing) return;

        if (tool === TOOLS.DRAW) {
            drawLine(lastPos.x, lastPos.y, pos.x, pos.y, color, brushSize, opacity / 100);
            socket.emit('draw', { type: 'line', x0: lastPos.x, y0: lastPos.y, x1: pos.x, y1: pos.y, color, size: brushSize, opacity: opacity / 100 });
            // Add point to current stroke
            if (currentStrokeRef.current) {
                currentStrokeRef.current.points.push(pos);
            }
            lastPosRef.current = pos;
        } else if (tool === TOOLS.ERASER && eraserMode === 'partial') {
            drawLine(lastPos.x, lastPos.y, pos.x, pos.y, '#16161e', ERASER_SIZE, 1);
            socket.emit('draw', { type: 'line', x0: lastPos.x, y0: lastPos.y, x1: pos.x, y1: pos.y, color: '#16161e', size: ERASER_SIZE, opacity: 1 });
            lastPosRef.current = pos;
        } else if (tool === TOOLS.ERASER && eraserMode === 'stroke') {
            // In stroke mode, check for strokes as we move
            const strokeIndex = findStrokeAtPoint(pos.x, pos.y, strokes);
            if (strokeIndex !== -1) {
                const newStrokes = strokes.filter((_, i) => i !== strokeIndex);
                setStrokes(newStrokes);
                redrawAllStrokes(newStrokes);
                socket.emit('strokes-update', { strokes: newStrokes });
            }
        }
    }, [isDrawing, isSelecting, selectionRect, tool, eraserMode, color, brushSize, getMousePos, drawLine, strokes, findStrokeAtPoint, redrawAllStrokes]);

    const handleMouseUp = useCallback((e) => {
        // Finish selection rectangle
        if (isSelecting) {
            setIsSelecting(false);

            // If we have a selection rect with size, select items inside it
            if (selectionRect && selectionRect.width > 5 && selectionRect.height > 5) {
                const selRight = selectionRect.x + selectionRect.width;
                const selBottom = selectionRect.y + selectionRect.height;

                // Find text boxes that intersect with the selection
                const selectedBox = textBoxes.find(box => {
                    const boxRight = box.x + box.width;
                    const boxBottom = box.y + box.height;
                    return !(box.x > selRight || boxRight < selectionRect.x ||
                        box.y > selBottom || boxBottom < selectionRect.y);
                });

                if (selectedBox) {
                    setSelectedTextBoxId(selectedBox.id);
                }

                // Find strokes that intersect with the selection
                const strokeIndices = [];
                strokes.forEach((stroke, index) => {
                    let isInside = false;

                    if (stroke.type === 'line' && stroke.points) {
                        // Check if any point is inside selection
                        isInside = stroke.points.some(pt =>
                            pt.x >= selectionRect.x && pt.x <= selRight &&
                            pt.y >= selectionRect.y && pt.y <= selBottom
                        );
                    } else if (stroke.type === 'arrow') {
                        // Check if arrow endpoints are inside
                        isInside = (stroke.x0 >= selectionRect.x && stroke.x0 <= selRight &&
                            stroke.y0 >= selectionRect.y && stroke.y0 <= selBottom) ||
                            (stroke.x1 >= selectionRect.x && stroke.x1 <= selRight &&
                                stroke.y1 >= selectionRect.y && stroke.y1 <= selBottom);
                    } else if (stroke.type === 'rect') {
                        // Check if rect overlaps with selection
                        const strokeRight = stroke.x + stroke.width;
                        const strokeBottom = stroke.y + stroke.height;
                        isInside = !(stroke.x > selRight || strokeRight < selectionRect.x ||
                            stroke.y > selBottom || strokeBottom < selectionRect.y);
                    }

                    if (isInside) {
                        strokeIndices.push(index);
                    }
                });

                setSelectedStrokeIndices(strokeIndices);
            }

            // Always clear the selection rectangle after release
            setSelectionRect(null);
            return;
        }

        if (!isDrawing) return;
        const pos = getMousePos(e);
        const startPos = startPosRef.current;

        if (tool === TOOLS.DRAW) {
            // Save the completed stroke
            if (currentStrokeRef.current && currentStrokeRef.current.points.length > 1) {
                const newStrokes = [...strokes, currentStrokeRef.current];
                setStrokes(newStrokes);
                socket.emit('strokes-update', { strokes: newStrokes });
            }
            currentStrokeRef.current = null;
        } else if (tool === TOOLS.ARROW) {
            const newStroke = { type: 'arrow', x0: startPos.x, y0: startPos.y, x1: pos.x, y1: pos.y, color, opacity: opacity / 100 };
            drawArrow(startPos.x, startPos.y, pos.x, pos.y, color, opacity / 100);
            socket.emit('draw', { type: 'arrow', x0: startPos.x, y0: startPos.y, x1: pos.x, y1: pos.y, color, opacity: opacity / 100 });
            setStrokes(prev => [...prev, newStroke]);
        } else if (tool === TOOLS.RECT) {
            const newStroke = { type: 'rect', x: startPos.x, y: startPos.y, width: pos.x - startPos.x, height: pos.y - startPos.y, color, opacity: opacity / 100 };
            drawRect(startPos.x, startPos.y, pos.x - startPos.x, pos.y - startPos.y, color, opacity / 100);
            socket.emit('draw', { type: 'rect', x: startPos.x, y: startPos.y, width: pos.x - startPos.x, height: pos.y - startPos.y, color, opacity: opacity / 100 });
            setStrokes(prev => [...prev, newStroke]);
        }
        saveToHistory();
        setIsDrawing(false);
    }, [isDrawing, isSelecting, selectionRect, textBoxes, tool, color, getMousePos, drawArrow, drawRect, saveToHistory, strokes]);

    const handleMouseLeave = useCallback(() => {
        if (isDrawing && tool === TOOLS.DRAW && currentStrokeRef.current) {
            // Save incomplete stroke
            if (currentStrokeRef.current.points.length > 1) {
                const newStrokes = [...strokes, currentStrokeRef.current];
                setStrokes(newStrokes);
            }
            currentStrokeRef.current = null;
        }
        setIsDrawing(false);
    }, [isDrawing, tool, strokes]);

    // Zoom/Pan Handler
    const handleWheel = useCallback((e) => {
        // Zoom on Ctrl+Wheel OR just Wheel (User preference: "scroll zoom" implies Wheel)
        // We'll use just Wheel for zoom as there is no scrolling.
        // Pan on Space + Click (standard) or Middle Click. 
        // Or Shift + Wheel for Horiz, Wheel for Vert Pan?
        // Let's go with: Wheel = Zoom. MiddleClick/Space+Drag = Pan.

        // Actually, let's allow panning via Wheel if Ctrl is NOT pressed? 
        // No, infinite canvas usually maps Wheel to Zoom or Vertical Pan.
        // Given request "scroll zoom", I'll map Wheel to Zoom.

        e.preventDefault();

        if (e.ctrlKey) {
            // Standard trackpad pinch-zoom usually sends Ctrl+Wheel
        }

        const ZOOM_SPEED = 0.001;
        const newScale = Math.min(Math.max(0.1, view.scale - e.deltaY * ZOOM_SPEED), 5);

        const wrapper = canvasRef.current.closest('.canvas-wrapper');
        const rect = wrapper.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        const ratio = newScale / view.scale;

        setView(prev => ({
            scale: newScale,
            x: mouseX - (mouseX - prev.x) * ratio,
            y: mouseY - (mouseY - prev.y) * ratio
        }));

    }, [view]);

    // Handle Space+Drag for panning
    const [isPanning, setIsPanning] = useState(false);
    const spacePressed = useRef(false);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.code === 'Space' && !e.repeat) {
                spacePressed.current = true;
                // Optionally change cursor
            }
        };
        const handleKeyUp = (e) => {
            if (e.code === 'Space') {
                spacePressed.current = false;
                setIsPanning(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
        }
    }, []);

    // Actions
    const handleClear = useCallback(() => {
        saveToHistory();
        clearCanvas();
        setArrays([]);
        setStrokes([]);
        setTextBoxes([]);
        setStacks([]);
        setQueues([]);
        setSelectedStrokeIndices([]);
        setSelectedTextBoxId(null);
        socket.emit('clear-canvas');
        socket.emit('arrays-update', { arrays: [] });
        socket.emit('strokes-update', { strokes: [] });
        socket.emit('textboxes-update', { textBoxes: [] });
        socket.emit('pointers-update', { pointers: [] });
        socket.emit('linkedlists-update', { linkedLists: [] });
        socket.emit('stacks-update', { stacks: [] });
        socket.emit('queues-update', { queues: [] });
    }, [clearCanvas, saveToHistory]);

    // Array functions
    const createArray = useCallback(() => {
        const size = parseInt(arraySize) || 5;
        const newArray = {
            id: Date.now(),
            x: 100,
            y: 100,
            values: Array(size).fill('')
        };
        const newArrays = [...arrays, newArray];
        setArrays(newArrays);
        socket.emit('arrays-update', { arrays: newArrays });
        setShowArrayDialog(false);
        setArraySize(5);
    }, [arraySize, arrays]);

    const updateArrayValue = useCallback((arrayId, index, value) => {
        const newArrays = arrays.map(arr => {
            if (arr.id === arrayId) {
                const newValues = [...arr.values];
                newValues[index] = value;
                return { ...arr, values: newValues };
            }
            return arr;
        });
        setArrays(newArrays);
        socket.emit('arrays-update', { arrays: newArrays });
    }, [arrays]);

    const addArrayBox = useCallback((arrayId) => {
        const newArrays = arrays.map(arr => {
            if (arr.id === arrayId) {
                return { ...arr, values: [...arr.values, ''] };
            }
            return arr;
        });
        setArrays(newArrays);
        socket.emit('arrays-update', { arrays: newArrays });
    }, [arrays]);

    const deleteArray = useCallback((arrayId) => {
        const newArrays = arrays.filter(arr => arr.id !== arrayId);
        setArrays(newArrays);
        socket.emit('arrays-update', { arrays: newArrays });
    }, [arrays]);

    // Update arbitrary array fields (including position)
    const updateArray = useCallback((arrayId, updates) => {
        setArrays(prev => {
            const newArrays = prev.map(a => a.id === arrayId ? { ...a, ...updates } : a);
            socket.emit('arrays-update', { arrays: newArrays });
            return newArrays;
        });
    }, []);

    // Linked List functions
    const createLinkedList = useCallback(() => {
        const newList = {
            id: Date.now(),
            x: 150,
            y: 200,
            nodes: [
                { id: 1, value: 'Head' },
                { id: 2, value: '' },
                { id: 3, value: '' }
            ]
        };
        setLinkedLists(prev => {
            const newLists = [...prev, newList];
            socket.emit('linkedlists-update', { linkedLists: newLists });
            return newLists;
        });
    }, []);

    const addLinkedListNode = useCallback((listId, afterNodeId = null) => {
        setLinkedLists(prev => {
            const updated = prev.map(list => {
                if (list.id !== listId) return list;
                const newNode = { id: Date.now(), value: '' };
                if (afterNodeId === null) {
                    // Add at end
                    return { ...list, nodes: [...list.nodes, newNode] };
                } else {
                    // Add after specific node
                    const idx = list.nodes.findIndex(n => n.id === afterNodeId);
                    const newNodes = [...list.nodes];
                    newNodes.splice(idx + 1, 0, newNode);
                    return { ...list, nodes: newNodes };
                }
            });
            socket.emit('linkedlists-update', { linkedLists: updated });
            return updated;
        });
    }, []);

    const updateLinkedListNode = useCallback((listId, nodeId, value) => {
        setLinkedLists(prev => {
            const updated = prev.map(list => {
                if (list.id !== listId) return list;
                return {
                    ...list,
                    nodes: list.nodes.map(n => n.id === nodeId ? { ...n, value } : n)
                };
            });
            socket.emit('linkedlists-update', { linkedLists: updated });
            return updated;
        });
    }, []);

    const deleteLinkedListNode = useCallback((listId, nodeId) => {
        setLinkedLists(prev => {
            const updated = prev.map(list => {
                if (list.id !== listId) return list;
                const newNodes = list.nodes.filter(n => n.id !== nodeId);
                if (newNodes.length === 0) return null;
                return { ...list, nodes: newNodes };
            }).filter(Boolean);
            socket.emit('linkedlists-update', { linkedLists: updated });
            return updated;
        });
    }, []);

    const deleteLinkedList = useCallback((listId) => {
        setLinkedLists(prev => {
            const updated = prev.filter(list => list.id !== listId);
            socket.emit('linkedlists-update', { linkedLists: updated });
            return updated;
        });
    }, []);

    // Update arbitrary linked list fields (including position)
    const updateLinkedList = useCallback((listId, updates) => {
        setLinkedLists(prev => {
            const newLists = prev.map(l => l.id === listId ? { ...l, ...updates } : l);
            socket.emit('linkedlists-update', { linkedLists: newLists });
            return newLists;
        });
    }, []);

    // Stack functions
    const createStack = useCallback(() => {
        const size = parseInt(stackSize) || 5;
        const newStack = {
            id: Date.now(),
            x: 150,
            y: 150,
            maxSize: size,
            cells: Array(size).fill(''),
            topIndex: -1  // -1 means empty stack
        };
        setStacks(prev => {
            const newStacks = [...prev, newStack];
            socket.emit('stacks-update', { stacks: newStacks });
            return newStacks;
        });
        setShowStackDialog(false);
        setStackSize(5);
    }, [stackSize]);

    const pushToStack = useCallback((stackId) => {
        setStacks(prev => {
            const updated = prev.map(stack => {
                if (stack.id !== stackId) return stack;
                if (stack.topIndex >= stack.maxSize - 1) return stack; // Stack full
                const newTopIndex = stack.topIndex + 1;
                const newCells = [...stack.cells];
                newCells[newTopIndex] = ''; // New empty cell pushed
                return { ...stack, cells: newCells, topIndex: newTopIndex };
            });
            socket.emit('stacks-update', { stacks: updated });
            return updated;
        });
    }, []);

    const popFromStack = useCallback((stackId) => {
        setStacks(prev => {
            const updated = prev.map(stack => {
                if (stack.id !== stackId) return stack;
                if (stack.topIndex < 0) return stack; // Stack empty
                const newCells = [...stack.cells];
                newCells[stack.topIndex] = ''; // Clear the top cell
                return { ...stack, cells: newCells, topIndex: stack.topIndex - 1 };
            });
            socket.emit('stacks-update', { stacks: updated });
            return updated;
        });
    }, []);

    const updateStackCellValue = useCallback((stackId, cellIndex, value) => {
        setStacks(prev => {
            const updated = prev.map(stack => {
                if (stack.id !== stackId) return stack;
                const newCells = [...stack.cells];
                newCells[cellIndex] = value;
                return { ...stack, cells: newCells };
            });
            socket.emit('stacks-update', { stacks: updated });
            return updated;
        });
    }, []);

    const deleteStack = useCallback((stackId) => {
        setStacks(prev => {
            const updated = prev.filter(stack => stack.id !== stackId);
            socket.emit('stacks-update', { stacks: updated });
            return updated;
        });
    }, []);

    const updateStack = useCallback((stackId, updates) => {
        setStacks(prev => {
            const newStacks = prev.map(s => s.id === stackId ? { ...s, ...updates } : s);
            socket.emit('stacks-update', { stacks: newStacks });
            return newStacks;
        });
    }, []);

    const moveStackTop = useCallback((stackId, direction) => {
        setStacks(prev => {
            const updated = prev.map(stack => {
                if (stack.id !== stackId) return stack;
                const newTopIndex = stack.topIndex + direction;
                if (newTopIndex < -1 || newTopIndex >= stack.maxSize) return stack;
                return { ...stack, topIndex: newTopIndex };
            });
            socket.emit('stacks-update', { stacks: updated });
            return updated;
        });
    }, []);

    // Queue functions (circular queue with front and rear pointers)
    const createQueue = useCallback(() => {
        const size = parseInt(queueSize) || 5;
        const newQueue = {
            id: Date.now(),
            x: 150,
            y: 250,
            maxSize: size,
            cells: Array(size).fill(''),
            front: -1,  // -1 means empty queue
            rear: -1    // -1 means empty queue
        };
        setQueues(prev => {
            const newQueues = [...prev, newQueue];
            socket.emit('queues-update', { queues: newQueues });
            return newQueues;
        });
        setShowQueueDialog(false);
        setQueueSize(5);
    }, [queueSize]);

    const enqueue = useCallback((queueId) => {
        setQueues(prev => {
            const updated = prev.map(queue => {
                if (queue.id !== queueId) return queue;

                // Check if queue is full (linear queue - rear at last index)
                if (queue.rear >= queue.maxSize - 1) {
                    return queue; // Queue is full
                }

                let newFront = queue.front;
                let newRear = queue.rear;

                if (queue.front === -1) {
                    // First element
                    newFront = 0;
                    newRear = 0;
                } else {
                    // Normal enqueue at rear (linear - no wrapping)
                    newRear = queue.rear + 1;
                }

                return { ...queue, front: newFront, rear: newRear };
            });
            socket.emit('queues-update', { queues: updated });
            return updated;
        });
    }, []);

    const dequeue = useCallback((queueId) => {
        setQueues(prev => {
            const updated = prev.map(queue => {
                if (queue.id !== queueId) return queue;
                if (queue.front === -1) return queue; // Queue empty

                const newCells = [...queue.cells];
                newCells[queue.front] = ''; // Clear the front cell

                let newFront = queue.front;
                let newRear = queue.rear;

                if (queue.front === queue.rear) {
                    // Last element - reset to empty
                    newFront = -1;
                    newRear = -1;
                } else {
                    // Move front forward (linear - no wrapping)
                    newFront = queue.front + 1;
                }

                return { ...queue, cells: newCells, front: newFront, rear: newRear };
            });
            socket.emit('queues-update', { queues: updated });
            return updated;
        });
    }, []);

    const updateQueueCellValue = useCallback((queueId, cellIndex, value) => {
        setQueues(prev => {
            const updated = prev.map(queue => {
                if (queue.id !== queueId) return queue;
                const newCells = [...queue.cells];
                newCells[cellIndex] = value;
                return { ...queue, cells: newCells };
            });
            socket.emit('queues-update', { queues: updated });
            return updated;
        });
    }, []);

    const deleteQueue = useCallback((queueId) => {
        setQueues(prev => {
            const updated = prev.filter(queue => queue.id !== queueId);
            socket.emit('queues-update', { queues: updated });
            return updated;
        });
    }, []);

    const updateQueue = useCallback((queueId, updates) => {
        setQueues(prev => {
            const newQueues = prev.map(q => q.id === queueId ? { ...q, ...updates } : q);
            socket.emit('queues-update', { queues: newQueues });
            return newQueues;
        });
    }, []);

    const moveFront = useCallback((queueId, direction) => {
        setQueues(prev => {
            const updated = prev.map(queue => {
                if (queue.id !== queueId) return queue;
                let newFront = queue.front + direction;
                if (newFront < -1 || newFront >= queue.maxSize) return queue;
                return { ...queue, front: newFront };
            });
            socket.emit('queues-update', { queues: updated });
            return updated;
        });
    }, []);

    const moveRear = useCallback((queueId, direction) => {
        setQueues(prev => {
            const updated = prev.map(queue => {
                if (queue.id !== queueId) return queue;
                let newRear = queue.rear + direction;
                if (newRear < -1 || newRear >= queue.maxSize) return queue;
                return { ...queue, rear: newRear };
            });
            socket.emit('queues-update', { queues: updated });
            return updated;
        });
    }, []);

    const resetQueue = useCallback((queueId) => {
        setQueues(prev => {
            const updated = prev.map(queue => {
                if (queue.id !== queueId) return queue;
                return {
                    ...queue,
                    front: -1,
                    rear: -1,
                    cells: Array(queue.maxSize).fill('')
                };
            });
            socket.emit('queues-update', { queues: updated });
            return updated;
        });
    }, []);

    // Pointer functions
    const POINTER_COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];
    const POINTER_NAMES = ['L', 'R', 'M', 'i', 'j', 'k'];

    const createPointer = useCallback(() => {
        const newPointer = {
            id: Date.now(),
            name: POINTER_NAMES[pointers.length % POINTER_NAMES.length],
            x: 200 + pointers.length * 150,
            y: 150,
            color: POINTER_COLORS[pointers.length % POINTER_COLORS.length]
        };
        setPointers(prev => {
            const newPointers = [...prev, newPointer];
            socket.emit('pointers-update', { pointers: newPointers });
            return newPointers;
        });
    }, [pointers.length]);

    const updatePointer = useCallback((pointerId, updates) => {
        setPointers(prev => {
            const newPointers = prev.map(p => p.id === pointerId ? { ...p, ...updates } : p);
            socket.emit('pointers-update', { pointers: newPointers });
            return newPointers;
        });
    }, []);

    const deletePointer = useCallback((pointerId) => {
        setPointers(prev => {
            const newPointers = prev.filter(p => p.id !== pointerId);
            socket.emit('pointers-update', { pointers: newPointers });
            return newPointers;
        });
    }, []);

    // Image functions
    const handleImageUpload = useCallback((e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                // Resize/compress image on the client to reduce payload and improve LCP
                const maxSize = 800; // keep reasonably large but avoid huge uploads
                let targetWidth = img.width;
                let targetHeight = img.height;

                if (targetWidth > maxSize || targetHeight > maxSize) {
                    if (targetWidth > targetHeight) {
                        targetHeight = Math.round((targetHeight / targetWidth) * maxSize);
                        targetWidth = maxSize;
                    } else {
                        targetWidth = Math.round((targetWidth / targetHeight) * maxSize);
                        targetHeight = maxSize;
                    }
                }

                // draw into canvas to downscale and compress to JPEG for better performance
                const canvas = document.createElement('canvas');
                canvas.width = targetWidth;
                canvas.height = targetHeight;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

                // Use JPEG to save size; fall back to original if canvas fails
                let compressedSrc = event.target.result;
                try {
                    compressedSrc = canvas.toDataURL('image/jpeg', 0.8);
                } catch (err) {
                    // keep original dataURL on error
                }

                const newImage = {
                    id: Date.now(),
                    src: compressedSrc,
                    x: 150,
                    y: 150,
                    width: targetWidth,
                    height: targetHeight,
                    originalWidth: img.width,
                    originalHeight: img.height
                };

                setImages(prev => {
                    const next = [...prev, newImage];
                    socket.emit('images-update', { images: next });
                    return next;
                });
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);

        // Reset file input
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    }, [images]);

    const updateImage = useCallback((imageId, updates) => {
        const newImages = images.map(img =>
            img.id === imageId ? { ...img, ...updates } : img
        );
        setImages(newImages);
        socket.emit('images-update', { images: newImages });
    }, [images]);

    const deleteImage = useCallback((imageId) => {
        const newImages = images.filter(img => img.id !== imageId);
        setImages(newImages);
        setSelectedImageId(null);
        socket.emit('images-update', { images: newImages });
    }, [images]);

    // Graph functions
    const createGraph = useCallback(() => {
        const newGraph = {
            id: Date.now(),
            x: 200,
            y: 200,
            nodes: [
                { id: 1, value: 'A', x: 0, y: 0 },
                { id: 2, value: 'B', x: 100, y: 0 },
                { id: 3, value: 'C', x: 50, y: 80 }
            ],
            edges: [
                { from: 1, to: 2, directed: false },
                { from: 2, to: 3, directed: false },
                { from: 1, to: 3, directed: false }
            ]
        };
        const newGraphs = [...graphs, newGraph];
        setGraphs(newGraphs);
        setShowGraphDialog(false);
        socket.emit('graphs-update', { graphs: newGraphs });
    }, [graphs]);

    const updateGraph = useCallback((graphId, updates) => {
        const newGraphs = graphs.map(g =>
            g.id === graphId ? { ...g, ...updates } : g
        );
        setGraphs(newGraphs);
        socket.emit('graphs-update', { graphs: newGraphs });
    }, [graphs]);

    const addGraphNode = useCallback((graphId) => {
        const newGraphs = graphs.map(g => {
            if (g.id !== graphId) return g;
            const newNodeId = Math.max(...g.nodes.map(n => n.id), 0) + 1;
            const newNode = {
                id: newNodeId,
                value: String.fromCharCode(64 + newNodeId), // A, B, C...
                x: Math.random() * 150,
                y: Math.random() * 100
            };
            return { ...g, nodes: [...g.nodes, newNode] };
        });
        setGraphs(newGraphs);
        socket.emit('graphs-update', { graphs: newGraphs });
    }, [graphs]);

    const deleteGraphNode = useCallback((graphId, nodeId) => {
        const newGraphs = graphs.map(g => {
            if (g.id !== graphId) return g;
            return {
                ...g,
                nodes: g.nodes.filter(n => n.id !== nodeId),
                edges: g.edges.filter(e => e.from !== nodeId && e.to !== nodeId)
            };
        });
        setGraphs(newGraphs);
        socket.emit('graphs-update', { graphs: newGraphs });
    }, [graphs]);

    const connectGraphNodes = useCallback((graphId, fromId, toId, directed = false) => {
        const newGraphs = graphs.map(g => {
            if (g.id !== graphId) return g;
            // Check if edge already exists
            const exists = g.edges.some(e =>
                (e.from === fromId && e.to === toId) ||
                (!directed && e.from === toId && e.to === fromId)
            );
            if (exists) return g;
            return {
                ...g,
                edges: [...g.edges, { from: fromId, to: toId, directed }]
            };
        });
        setGraphs(newGraphs);
        setConnectingNode(null);
        socket.emit('graphs-update', { graphs: newGraphs });
    }, [graphs]);

    const deleteGraphEdge = useCallback((graphId, fromId, toId) => {
        const newGraphs = graphs.map(g => {
            if (g.id !== graphId) return g;
            return {
                ...g,
                edges: g.edges.filter(e => !(e.from === fromId && e.to === toId))
            };
        });
        setGraphs(newGraphs);
        socket.emit('graphs-update', { graphs: newGraphs });
    }, [graphs]);

    const deleteGraph = useCallback((graphId) => {
        const newGraphs = graphs.filter(g => g.id !== graphId);
        setGraphs(newGraphs);
        setSelectedGraphId(null);
        socket.emit('graphs-update', { graphs: newGraphs });
    }, [graphs]);

    // Binary Tree functions
    const createBinaryTree = useCallback(() => {
        const values = treeInput.split(',').map(v => v.trim()).filter(v => v !== '');
        if (values.length === 0) return;

        // Calculate tree layout
        const nodes = [];
        const edges = [];
        const levelHeight = 70;
        const baseWidth = 400;

        values.forEach((value, index) => {
            if (value === 'null' || value === '') return;

            const level = Math.floor(Math.log2(index + 1));
            const posInLevel = index - (Math.pow(2, level) - 1);
            const nodesInLevel = Math.pow(2, level);
            const levelWidth = baseWidth / Math.pow(2, level);

            const x = (posInLevel + 0.5) * levelWidth - baseWidth / 2;
            const y = level * levelHeight;

            nodes.push({
                id: index + 1,
                value: value,
                x: x,
                y: y,
                arrayIndex: index
            });

            // Add edges to children
            const leftChildIdx = 2 * index + 1;
            const rightChildIdx = 2 * index + 2;

            if (leftChildIdx < values.length && values[leftChildIdx] !== 'null' && values[leftChildIdx] !== '') {
                edges.push({ from: index + 1, to: leftChildIdx + 1, directed: false });
            }
            if (rightChildIdx < values.length && values[rightChildIdx] !== 'null' && values[rightChildIdx] !== '') {
                edges.push({ from: index + 1, to: rightChildIdx + 1, directed: false });
            }
        });

        const newTree = {
            id: Date.now(),
            x: 300,
            y: 150,
            nodes,
            edges,
            type: 'binary'
        };

        const newTrees = [...binaryTrees, newTree];
        setBinaryTrees(newTrees);
        setShowTreeDialog(false);
        setTreeInput('1,2,3,4,5,6,7');
        socket.emit('trees-update', { trees: newTrees });
    }, [treeInput, binaryTrees]);

    const updateTree = useCallback((treeId, updates) => {
        const newTrees = binaryTrees.map(t =>
            t.id === treeId ? { ...t, ...updates } : t
        );
        setBinaryTrees(newTrees);
        socket.emit('trees-update', { trees: newTrees });
    }, [binaryTrees]);

    const updateTreeNode = useCallback((treeId, nodeId, value) => {
        const newTrees = binaryTrees.map(t => {
            if (t.id !== treeId) return t;
            return {
                ...t,
                nodes: t.nodes.map(n => n.id === nodeId ? { ...n, value } : n)
            };
        });
        setBinaryTrees(newTrees);
        socket.emit('trees-update', { trees: newTrees });
    }, [binaryTrees]);

    const deleteTree = useCallback((treeId) => {
        const newTrees = binaryTrees.filter(t => t.id !== treeId);
        setBinaryTrees(newTrees);
        socket.emit('trees-update', { trees: newTrees });
    }, [binaryTrees]);

    // Add a child node (left or right) to an existing tree node
    const addTreeNode = useCallback((treeId, parentNodeId, direction) => {
        const newTrees = binaryTrees.map(t => {
            if (t.id !== treeId) return t;

            const parentNode = t.nodes.find(n => n.id === parentNodeId);
            if (!parentNode) return t;

            // Check if child already exists
            const existingChildEdge = t.edges.find(e =>
                e.from === parentNodeId && e.direction === direction
            );
            if (existingChildEdge) return t; // Child already exists

            // Calculate new node position
            const levelHeight = 70;
            const parentLevel = Math.round(parentNode.y / levelHeight);
            const childLevel = parentLevel + 1;
            const childY = childLevel * levelHeight;

            // Horizontal offset based on level (nodes get closer together at deeper levels)
            const horizontalOffset = 200 / Math.pow(2, childLevel);
            const childX = direction === 'left'
                ? parentNode.x - horizontalOffset
                : parentNode.x + horizontalOffset;

            const newNodeId = Date.now();
            const newNode = {
                id: newNodeId,
                value: '?',
                x: childX,
                y: childY,
                arrayIndex: -1 // Dynamic node, not from initial array
            };

            const newEdge = {
                from: parentNodeId,
                to: newNodeId,
                directed: false,
                direction: direction
            };

            return {
                ...t,
                nodes: [...t.nodes, newNode],
                edges: [...t.edges, newEdge]
            };
        });

        setBinaryTrees(newTrees);
        socket.emit('trees-update', { trees: newTrees });
    }, [binaryTrees]);

    // Delete a node and its entire subtree
    const deleteTreeNode = useCallback((treeId, nodeId) => {
        const newTrees = binaryTrees.map(t => {
            if (t.id !== treeId) return t;

            // Find all nodes to delete (the node and its descendants)
            const nodesToDelete = new Set();
            const findDescendants = (nId) => {
                nodesToDelete.add(nId);
                t.edges.filter(e => e.from === nId).forEach(e => {
                    findDescendants(e.to);
                });
            };
            findDescendants(nodeId);

            // Don't delete if it's the root node (first node)
            if (t.nodes.length > 0 && t.nodes[0].id === nodeId && t.nodes.length === 1) {
                return t; // Can't delete the only remaining node
            }

            return {
                ...t,
                nodes: t.nodes.filter(n => !nodesToDelete.has(n.id)),
                edges: t.edges.filter(e => !nodesToDelete.has(e.from) && !nodesToDelete.has(e.to))
            };
        });

        setBinaryTrees(newTrees);
        socket.emit('trees-update', { trees: newTrees });
    }, [binaryTrees]);

    // Check if a node has a child in the given direction
    const hasChild = useCallback((tree, nodeId, direction) => {
        return tree.edges.some(e => e.from === nodeId && e.direction === direction);
    }, []);

    // Export functions: export visible whiteboard (canvas + overlays) as PNG or PDF
    const exportAsPNG = useCallback(async () => {
        if (!wrapperRef.current) return;
        try {
            const { default: html2canvas } = await import('html2canvas');
            const canvas = await html2canvas(wrapperRef.current, { useCORS: true, scale: 2, backgroundColor: null });
            canvas.toBlob((blob) => {
                if (!blob) return;
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `whiteboard-${Date.now()}.png`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
            }, 'image/png');
        } catch (err) {
            console.error('Export PNG failed', err);
            alert('Export failed. Check console for details.');
        }
    }, []);

    const exportAsPDF = useCallback(async () => {
        if (!wrapperRef.current) return;
        try {
            const { default: html2canvas } = await import('html2canvas');
            const { jsPDF } = await import('jspdf');
            const canvas = await html2canvas(wrapperRef.current, { useCORS: true, scale: 2, backgroundColor: null });
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF({ orientation: canvas.width > canvas.height ? 'landscape' : 'portrait', unit: 'px', format: [canvas.width, canvas.height] });
            pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
            pdf.save(`whiteboard-${Date.now()}.pdf`);
        } catch (err) {
            console.error('Export PDF failed', err);
            alert('Export failed. Check console for details.');
        }
    }, []);

    return (
        <div className="whiteboard">
            {/* Toolbar */}
            <div className="toolbar">
                <div className="tool-group">
                    {/* Select Tool */}
                    <button
                        className={`tool-btn ${tool === TOOLS.SELECT ? 'active' : ''}`}
                        onClick={() => { setTool(TOOLS.SELECT); setShowDrawPanel(false); setShowEraserPanel(false); }}
                        title="Select"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z" />
                            <path d="M13 13l6 6" />
                        </svg>
                    </button>

                    {/* Pencil with panel */}
                    <div className="tool-with-panel">
                        <button
                            className={`tool-btn ${tool === TOOLS.DRAW ? 'active' : ''}`}
                            onClick={() => {
                                setTool(TOOLS.DRAW);
                                setShowDrawPanel(!showDrawPanel);
                            }}
                            title="Draw"
                        >✏️</button>

                        {showDrawPanel && (
                            <div className="draw-panel" onClick={e => e.stopPropagation()}>
                                {/* Size Slider */}
                                <div className="panel-row">
                                    <input
                                        type="range"
                                        min="1"
                                        max="20"
                                        value={brushSize}
                                        onChange={(e) => setBrushSize(parseInt(e.target.value))}
                                        className="slider"
                                    />
                                    <span className="slider-value">{brushSize}</span>
                                </div>

                                {/* Opacity Slider */}
                                <div className="panel-row opacity-row">
                                    <input
                                        type="range"
                                        min="10"
                                        max="100"
                                        value={opacity}
                                        onChange={(e) => setOpacity(parseInt(e.target.value))}
                                        className="slider opacity-slider"
                                    />
                                    <input
                                        type="number"
                                        min="10"
                                        max="100"
                                        value={opacity}
                                        onChange={(e) => setOpacity(Math.min(100, Math.max(10, parseInt(e.target.value) || 10)))}
                                        className="opacity-input"
                                    />
                                </div>

                                {/* Color Grid */}
                                <div className="color-grid">
                                    <button className="color-add">+</button>
                                    {COLORS.map(c => (
                                        <button
                                            key={c}
                                            className={`color-btn ${color === c ? 'active' : ''}`}
                                            style={{ background: c }}
                                            onClick={() => setColor(c)}
                                        />
                                    ))}
                                </div>

                                {/* Tool Options */}
                                <div className="panel-tools">
                                    <button
                                        className={`panel-tool-btn ${tool === TOOLS.ERASER ? 'active' : ''}`}
                                        onClick={() => setTool(TOOLS.ERASER)}
                                        title="Eraser"
                                    >⊘</button>
                                    <button
                                        className={`panel-tool-btn ${tool === TOOLS.ARROW ? 'active' : ''}`}
                                        onClick={() => setTool(TOOLS.ARROW)}
                                        title="Arrow"
                                    >↗</button>
                                    <button
                                        className={`panel-tool-btn ${tool === TOOLS.RECT ? 'active' : ''}`}
                                        onClick={() => setTool(TOOLS.RECT)}
                                        title="Rectangle"
                                    >⤢</button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Eraser with panel */}
                    <div className="tool-with-panel">
                        <button
                            className={`tool-btn ${tool === TOOLS.ERASER ? 'active' : ''}`}
                            onClick={() => {
                                setTool(TOOLS.ERASER);
                                setShowEraserPanel(!showEraserPanel);
                                setShowDrawPanel(false);
                            }}
                            title="Eraser"
                        >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M20 20H7L3 16a1 1 0 0 1 0-1.41l9.59-9.59a2 2 0 0 1 2.83 0L20 9.59a2 2 0 0 1 0 2.83L11.41 21" />
                                <path d="M18 13l-1.5-1.5" />
                            </svg>
                        </button>

                        {showEraserPanel && (
                            <div className="eraser-panel" onClick={e => e.stopPropagation()}>
                                <div className="eraser-option-title">Eraser Mode</div>
                                <button
                                    className={`eraser-option ${eraserMode === 'partial' ? 'active' : ''}`}
                                    onClick={() => setEraserMode('partial')}
                                >
                                    <span className="eraser-icon">◐</span>
                                    <div className="eraser-option-info">
                                        <span className="eraser-option-name">Partial Erase</span>
                                        <span className="eraser-option-desc">Erase where you draw</span>
                                    </div>
                                </button>
                                <button
                                    className={`eraser-option ${eraserMode === 'stroke' ? 'active' : ''}`}
                                    onClick={() => setEraserMode('stroke')}
                                >
                                    <span className="eraser-icon">━</span>
                                    <div className="eraser-option-info">
                                        <span className="eraser-option-name">Stroke Erase</span>
                                        <span className="eraser-option-desc">Delete entire strokes</span>
                                    </div>
                                </button>
                            </div>
                        )}
                    </div>
                    <button
                        className={`tool-btn ${tool === TOOLS.TEXT ? 'active' : ''}`}
                        onClick={() => setTool(TOOLS.TEXT)}
                        title="Text"
                    >T</button>
                    <button
                        className="tool-btn"
                        onClick={() => setShowArrayDialog(true)}
                        title="Create Array"
                    >▤</button>
                    <button
                        className="tool-btn"
                        onClick={createLinkedList}
                        title="Create Linked List"
                    >⟨⟩</button>
                    <button
                        className="tool-btn"
                        onClick={() => setShowStackDialog(true)}
                        title="Create Stack"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect x="6" y="4" width="12" height="4" rx="1" />
                            <rect x="6" y="10" width="12" height="4" rx="1" />
                            <rect x="6" y="16" width="12" height="4" rx="1" />
                        </svg>
                    </button>
                    <button
                        className="tool-btn"
                        onClick={() => setShowQueueDialog(true)}
                        title="Create Queue"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect x="2" y="9" width="4" height="6" rx="1" />
                            <rect x="8" y="9" width="4" height="6" rx="1" />
                            <rect x="14" y="9" width="4" height="6" rx="1" />
                            <path d="M20 12h2" />
                            <path d="M0 12h2" />
                        </svg>
                    </button>
                    <button
                        className="tool-btn"
                        onClick={() => createPointer()}
                        title="Add Pointer Variable"
                    >↓i</button>
                    <button
                        className="tool-btn"
                        onClick={createGraph}
                        title="Create Graph"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="6" cy="6" r="3" />
                            <circle cx="18" cy="6" r="3" />
                            <circle cx="12" cy="18" r="3" />
                            <path d="M8 8l3 8" />
                            <path d="M16 8l-3 8" />
                            <path d="M9 6h6" />
                        </svg>
                    </button>
                    <button
                        className="tool-btn"
                        onClick={() => setShowTreeDialog(true)}
                        title="Create Binary Tree"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="5" r="3" />
                            <circle cx="6" cy="14" r="3" />
                            <circle cx="18" cy="14" r="3" />
                            <path d="M10 7l-3 5" />
                            <path d="M14 7l3 5" />
                        </svg>
                    </button>
                    <button
                        className={`tool-btn laser-btn ${tool === TOOLS.LASER ? 'active' : ''}`}
                        onClick={() => { setTool(TOOLS.LASER); setShowDrawPanel(false); setShowEraserPanel(false); }}
                        title="Laser Pointer"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="3" fill="currentColor" />
                            <path d="M12 2v4" />
                            <path d="M12 18v4" />
                            <path d="M2 12h4" />
                            <path d="M18 12h4" />
                            <path d="M4.93 4.93l2.83 2.83" />
                            <path d="M16.24 16.24l2.83 2.83" />
                            <path d="M4.93 19.07l2.83-2.83" />
                            <path d="M16.24 7.76l2.83-2.83" />
                        </svg>
                    </button>
                    <button
                        className="tool-btn"
                        onClick={() => fileInputRef.current?.click()}
                        title="Insert Image"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                            <circle cx="8.5" cy="8.5" r="1.5" />
                            <polyline points="21 15 16 10 5 21" />
                        </svg>
                    </button>
                    <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleImageUpload}
                        accept="image/*"
                        style={{ display: 'none' }}
                    />
                </div>

                <div className="toolbar-spacer" />

                <button className="tool-btn" onClick={undo} disabled={historyIndex <= 0} title="Undo">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 19V6l-7 7" />
                        <path d="M22 19a10 10 0 0 0-15.5-8.5" />
                    </svg>
                </button>
                <button className="tool-btn" onClick={redo} disabled={historyIndex >= history.length - 1} title="Redo">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M15 19V6l7 7" />
                        <path d="M2 19a10 10 0 0 1 15.5-8.5" />
                    </svg>
                </button>
                <button className="tool-btn" onClick={exportAsPNG} title="Export PNG">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                        <circle cx="12" cy="13" r="3" />
                    </svg>
                </button>
                <button className="tool-btn" onClick={exportAsPDF} title="Export PDF">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <path d="M14 2v6h6" />
                        <path d="M8 13h8" />
                        <path d="M8 17h8" />
                    </svg>
                </button>
                <button className="tool-btn danger" onClick={handleClear} title="Clear">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        <path d="M10 11v6" />
                        <path d="M14 11v6" />
                    </svg>
                </button>
            </div>

            {/* Canvas Area */}

            <div className="canvas-wrapper" ref={wrapperRef} onWheel={handleWheel}>
                <div
                    className={`canvas-area ${tool === TOOLS.SELECT ? 'select-mode' : ''} ${spacePressed.current ? 'panning' : ''}`}
                    style={{
                        transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
                        transformOrigin: '0 0',
                        width: '100%',
                        height: '100%'
                    }}
                >
                    <canvas
                        ref={canvasRef}
                        className={spacePressed.current ? 'grab-cursor' : tool === TOOLS.ERASER ? 'eraser-cursor' : tool === TOOLS.SELECT ? 'select-cursor' : tool === TOOLS.LASER ? 'laser-cursor' : ''}
                        onMouseDown={(e) => {
                            if (spacePressed.current || e.button === 1) {
                                setIsPanning(true);
                                lastPosRef.current = { x: e.clientX, y: e.clientY };
                                return;
                            }
                            handleMouseDown(e);
                        }}
                        onMouseMove={(e) => {
                            if (isPanning) {
                                const dx = e.clientX - lastPosRef.current.x;
                                const dy = e.clientY - lastPosRef.current.y;
                                setView(v => ({ ...v, x: v.x + dx, y: v.y + dy }));
                                lastPosRef.current = { x: e.clientX, y: e.clientY };
                                return;
                            }
                            handleMouseMove(e);
                        }}
                        onMouseUp={(e) => {
                            if (isPanning) {
                                setIsPanning(false);
                                return;
                            }
                            handleMouseUp(e);
                        }}
                        onMouseLeave={handleMouseLeave}
                    />

                    {/* Selection Rectangle */}
                    {selectionRect && selectionRect.width > 0 && selectionRect.height > 0 && (
                        <div
                            className="selection-rect"
                            style={{
                                left: selectionRect.x,
                                top: selectionRect.y,
                                width: selectionRect.width,
                                height: selectionRect.height
                            }}
                        />
                    )}

                    {/* Overlays */}
                    {textBoxes.map(box => (
                        <TextBoxComponent
                            key={box.id}
                            box={box}
                            isSelected={selectedTextBoxId === box.id}
                            onSelect={() => setSelectedTextBoxId(box.id)}
                            onUpdate={(updates) => {
                                setTextBoxes(prev => {
                                    const newBoxes = prev.map(b => b.id === box.id ? { ...b, ...updates } : b);
                                    socket.emit('textboxes-update', { textBoxes: newBoxes });
                                    return newBoxes;
                                });
                            }}
                            onDelete={() => {
                                setTextBoxes(prev => {
                                    const newBoxes = prev.filter(b => b.id !== box.id);
                                    socket.emit('textboxes-update', { textBoxes: newBoxes });
                                    return newBoxes;
                                });
                                setSelectedTextBoxId(null);
                            }}
                            isLaserActive={tool === TOOLS.LASER}
                        />
                    ))}

                    {arrays.map(arr => (
                        <ArrayComponent
                            key={arr.id}
                            arr={arr}
                            onUpdateValue={updateArrayValue}
                            onAddBox={addArrayBox}
                            onDelete={deleteArray}
                            onUpdate={(updates) => updateArray(arr.id, updates)}
                            isLaserActive={tool === TOOLS.LASER}
                        />
                    ))}

                    {linkedLists.map(list => (
                        <LinkedListComponent
                            key={list.id}
                            list={list}
                            onAddNode={addLinkedListNode}
                            onUpdateNode={updateLinkedListNode}
                            onDeleteNode={deleteLinkedListNode}
                            onDeleteList={deleteLinkedList}
                            onUpdate={(updates) => updateLinkedList(list.id, updates)}
                            isLaserActive={tool === TOOLS.LASER}
                        />
                    ))}

                    {stacks.map(stack => (
                        <StackComponent
                            key={stack.id}
                            stack={stack}
                            onPush={pushToStack}
                            onPop={popFromStack}
                            onUpdateValue={updateStackCellValue}
                            onDelete={deleteStack}
                            onUpdate={(updates) => updateStack(stack.id, updates)}
                            onMoveTop={moveStackTop}
                            isLaserActive={tool === TOOLS.LASER}
                        />
                    ))}

                    {queues.map(queue => (
                        <QueueComponent
                            key={queue.id}
                            queue={queue}
                            onEnqueue={enqueue}
                            onDequeue={dequeue}
                            onUpdateValue={updateQueueCellValue}
                            onDelete={deleteQueue}
                            onUpdate={(updates) => updateQueue(queue.id, updates)}
                            onMoveFront={moveFront}
                            onMoveRear={moveRear}
                            onReset={resetQueue}
                            isLaserActive={tool === TOOLS.LASER}
                        />
                    ))}

                    {pointers.map(ptr => (
                        <PointerComponent
                            key={ptr.id}
                            pointer={ptr}
                            onUpdate={updatePointer}
                            onDelete={deletePointer}
                            isLaserActive={tool === TOOLS.LASER}
                        />
                    ))}

                    {/* Images */}
                    {images.map(img => (
                        <ImageComponent
                            key={img.id}
                            image={img}
                            isSelected={selectedImageId === img.id}
                            onSelect={() => setSelectedImageId(img.id)}
                            onUpdate={(updates) => updateImage(img.id, updates)}
                            onDelete={() => deleteImage(img.id)}
                            isLaserActive={tool === TOOLS.LASER}
                        />
                    ))}

                    {/* Graphs */}
                    {graphs.map(graph => (
                        <GraphComponent
                            key={graph.id}
                            graph={graph}
                            onUpdate={(updates) => updateGraph(graph.id, updates)}
                            onAddNode={() => addGraphNode(graph.id)}
                            onDeleteNode={(nodeId) => deleteGraphNode(graph.id, nodeId)}
                            onConnectNodes={(fromId, toId) => connectGraphNodes(graph.id, fromId, toId)}
                            onDelete={() => deleteGraph(graph.id)}
                            connectingNode={connectingNode}
                            setConnectingNode={setConnectingNode}
                            isLaserActive={tool === TOOLS.LASER}
                        />
                    ))}

                    {/* Binary Trees */}
                    {binaryTrees.map(tree => (
                        <BinaryTreeComponent
                            key={tree.id}
                            tree={tree}
                            onUpdate={(updates) => updateTree(tree.id, updates)}
                            onUpdateNode={(nodeId, value) => updateTreeNode(tree.id, nodeId, value)}
                            onAddNode={(parentNodeId, direction) => addTreeNode(tree.id, parentNodeId, direction)}
                            onDeleteNode={(nodeId) => deleteTreeNode(tree.id, nodeId)}
                            onDelete={() => deleteTree(tree.id)}
                            isLaserActive={tool === TOOLS.LASER}
                        />
                    ))}

                    {/* Laser Pointer Overlay */}
                    {tool === TOOLS.LASER && (
                        <div className="laser-overlay">
                            {/* Local laser trail - smooth path */}
                            <svg className="laser-trail-svg" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' }}>
                                <defs>
                                    <linearGradient id="laserGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                        <stop offset="0%" stopColor="#ef4444" stopOpacity="0" />
                                        <stop offset="100%" stopColor="#ef4444" stopOpacity="0.8" />
                                    </linearGradient>
                                </defs>
                                {laserTrail.length > 1 && (
                                    <polyline
                                        points={laserTrail.map(p => `${p.x},${p.y}`).join(' ')}
                                        fill="none"
                                        stroke="#ef4444"
                                        strokeWidth="3"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        opacity="0.7"
                                    />
                                )}
                            </svg>
                            {/* Local laser dot */}
                            {laserPosition && (
                                <div
                                    className="laser-dot"
                                    style={{
                                        left: laserPosition.x,
                                        top: laserPosition.y,
                                    }}
                                />
                            )}
                        </div>
                    )}

                    {/* Remote Laser Pointers */}
                    {Object.keys(remoteLasers).map(id => {
                        const laser = remoteLasers[id];
                        return (
                            <div key={id} className="laser-overlay remote-laser">
                                <svg className="laser-trail-svg" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' }}>
                                    {laser.trail.length > 1 && (
                                        <polyline
                                            points={laser.trail.map(p => `${p.x},${p.y}`).join(' ')}
                                            fill="none"
                                            stroke="#3b82f6"
                                            strokeWidth="3"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            opacity="0.7"
                                        />
                                    )}
                                </svg>
                                <div
                                    className="laser-dot remote"
                                    style={{
                                        left: laser.x,
                                        top: laser.y,
                                    }}
                                />
                            </div>
                        );
                    })}
                </div>

                {/* Fixed UI Elements (Not Smoothed/Scaled) */}
                {selectedStrokeIndices.length > 0 && (
                    <div className="selection-info">
                        <span>{selectedStrokeIndices.length} stroke{selectedStrokeIndices.length > 1 ? 's' : ''} selected</span>
                        <button onClick={() => {
                            const newStrokes = strokes.filter((_, i) => !selectedStrokeIndices.includes(i));
                            setStrokes(newStrokes);
                            redrawAllStrokes(newStrokes);
                            socket.emit('strokes-update', { strokes: newStrokes });
                            setSelectedStrokeIndices([]);
                            saveToHistory();
                        }}>Delete</button>
                        <button onClick={() => setSelectedStrokeIndices([])}>Cancel</button>
                    </div>
                )}
            </div>

            {/* Array Size Dialog */}
            {showArrayDialog && (
                <div className="dialog-overlay" onClick={() => setShowArrayDialog(false)}>
                    <div className="dialog" onClick={e => e.stopPropagation()}>
                        <div className="dialog-header">
                            <span>Create Array</span>
                            <button onClick={() => setShowArrayDialog(false)}>×</button>
                        </div>
                        <div className="dialog-body">
                            <label>Array Size</label>
                            <input
                                type="number"
                                min="1"
                                max="20"
                                value={arraySize}
                                onChange={(e) => setArraySize(e.target.value)}
                                autoFocus
                                onKeyDown={(e) => e.key === 'Enter' && createArray()}
                            />
                        </div>
                        <div className="dialog-footer">
                            <button onClick={() => setShowArrayDialog(false)}>Cancel</button>
                            <button className="primary" onClick={createArray}>Create</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Stack Size Dialog */}
            {showStackDialog && (
                <div className="dialog-overlay" onClick={() => setShowStackDialog(false)}>
                    <div className="dialog" onClick={e => e.stopPropagation()}>
                        <div className="dialog-header">
                            <span>Create Stack</span>
                            <button onClick={() => setShowStackDialog(false)}>×</button>
                        </div>
                        <div className="dialog-body">
                            <label>Stack Size (max capacity)</label>
                            <input
                                type="number"
                                min="1"
                                max="15"
                                value={stackSize}
                                onChange={(e) => setStackSize(e.target.value)}
                                autoFocus
                                onKeyDown={(e) => e.key === 'Enter' && createStack()}
                            />
                            <small style={{ color: '#888', marginTop: '8px', display: 'block' }}>
                                Stack starts empty. Use Push to add elements.
                            </small>
                        </div>
                        <div className="dialog-footer">
                            <button onClick={() => setShowStackDialog(false)}>Cancel</button>
                            <button className="primary" onClick={createStack}>Create</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Queue Size Dialog */}
            {showQueueDialog && (
                <div className="dialog-overlay" onClick={() => setShowQueueDialog(false)}>
                    <div className="dialog" onClick={e => e.stopPropagation()}>
                        <div className="dialog-header">
                            <span>Create Queue</span>
                            <button onClick={() => setShowQueueDialog(false)}>×</button>
                        </div>
                        <div className="dialog-body">
                            <label>Queue Size (max capacity)</label>
                            <input
                                type="number"
                                min="1"
                                max="10"
                                value={queueSize}
                                onChange={(e) => setQueueSize(e.target.value)}
                                autoFocus
                                onKeyDown={(e) => e.key === 'Enter' && createQueue()}
                            />
                            <small style={{ color: '#888', marginTop: '8px', display: 'block' }}>
                                Queue starts empty. Use Enqueue to add elements at rear.
                            </small>
                        </div>
                        <div className="dialog-footer">
                            <button onClick={() => setShowQueueDialog(false)}>Cancel</button>
                            <button className="primary" onClick={createQueue}>Create</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Binary Tree Dialog */}
            {showTreeDialog && (
                <div className="dialog-overlay" onClick={() => setShowTreeDialog(false)}>
                    <div className="dialog" onClick={e => e.stopPropagation()}>
                        <div className="dialog-header">
                            <span>Create Binary Tree</span>
                            <button onClick={() => setShowTreeDialog(false)}>×</button>
                        </div>
                        <div className="dialog-body">
                            <label>Node Values (comma-separated, use 'null' for empty)</label>
                            <input
                                type="text"
                                value={treeInput}
                                onChange={(e) => setTreeInput(e.target.value)}
                                placeholder="1,2,3,4,5,6,7"
                                autoFocus
                                onKeyDown={(e) => e.key === 'Enter' && createBinaryTree()}
                            />
                            <small style={{ color: '#888', marginTop: '8px', display: 'block' }}>
                                Level-order format (like LeetCode). Example: 1,2,3,null,4,5
                            </small>
                        </div>
                        <div className="dialog-footer">
                            <button onClick={() => setShowTreeDialog(false)}>Cancel</button>
                            <button className="primary" onClick={createBinaryTree}>Create</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// Array Component
function ArrayComponent({ arr, onUpdateValue, onAddBox, onDelete, onUpdate, isLaserActive }) {
    const [isDragging, setIsDragging] = useState(false);
    const [isResizing, setIsResizing] = useState(false);
    const [position, setPosition] = useState({ x: arr.x, y: arr.y });
    const [scale, setScale] = useState(arr.scale || 1);
    const [hoveredLast, setHoveredLast] = useState(false);
    const dragOffset = useRef({ x: 0, y: 0 });
    const startScale = useRef(1);
    const startMousePos = useRef({ x: 0, y: 0 });
    const containerRef = useRef(null);

    const handleDragStart = (e) => {
        if (e.target.classList.contains('resize-handle')) return;
        setIsDragging(true);
        const rect = e.currentTarget.getBoundingClientRect();
        dragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const handleResizeStart = (e) => {
        e.stopPropagation();
        setIsResizing(true);
        startScale.current = scale;
        startMousePos.current = { x: e.clientX, y: e.clientY };
    };

    useEffect(() => {
        if (!isDragging && !isResizing) return;

        const handleMove = (e) => {
            if (isDragging) {
                const parent = document.querySelector('.canvas-area');
                const parentRect = parent.getBoundingClientRect();
                const newPos = {
                    x: e.clientX - parentRect.left - dragOffset.current.x,
                    y: e.clientY - parentRect.top - dragOffset.current.y
                };
                setPosition(newPos);
                if (typeof onUpdate === 'function') onUpdate(newPos);
            } else if (isResizing) {
                const dx = e.clientX - startMousePos.current.x;
                const dy = e.clientY - startMousePos.current.y;
                const delta = (dx + dy) / 2; // Average of both directions
                const newScale = Math.max(0.5, Math.min(2, startScale.current + delta / 200));
                setScale(newScale);
                if (typeof onUpdate === 'function') onUpdate({ scale: newScale });
            }
        };

        const handleUp = () => {
            setIsDragging(false);
            setIsResizing(false);
        };

        window.addEventListener('mousemove', handleMove);
        window.addEventListener('mouseup', handleUp);
        return () => {
            window.removeEventListener('mousemove', handleMove);
            window.removeEventListener('mouseup', handleUp);
        };
    }, [isDragging, isResizing, onUpdate]);

    // Keep local state in sync with parent prop (when remote user updates)
    useEffect(() => {
        setPosition({ x: arr.x, y: arr.y });
    }, [arr.x, arr.y]);

    useEffect(() => {
        if (arr.scale !== undefined) setScale(arr.scale);
    }, [arr.scale]);

    return (
        <div
            ref={containerRef}
            className="array-container"
            style={{
                left: position.x,
                top: position.y,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
                pointerEvents: isLaserActive ? 'none' : 'auto'
            }}
        >
            <div className="array-header" onMouseDown={handleDragStart}>
                <span>Array</span>
                <button onClick={() => onDelete(arr.id)}>×</button>
            </div>
            <div className="array-boxes">
                {arr.values.map((val, idx) => (
                    <div
                        key={idx}
                        className={`array-box ${idx === arr.values.length - 1 ? 'last' : ''}`}
                        onMouseEnter={() => idx === arr.values.length - 1 && setHoveredLast(true)}
                        onMouseLeave={() => setHoveredLast(false)}
                    >
                        <input
                            type="text"
                            value={val}
                            onChange={(e) => onUpdateValue(arr.id, idx, e.target.value)}
                            placeholder="·"
                        />
                        <span className="array-index">{idx}</span>
                        {idx === arr.values.length - 1 && hoveredLast && (
                            <button className="add-box-btn" onClick={() => onAddBox(arr.id)}>+</button>
                        )}
                    </div>
                ))}
            </div>
            {/* Resize Handle */}
            <div
                className="resize-handle"
                onMouseDown={handleResizeStart}
                title="Drag to resize"
            />
        </div>
    );
}

// Linked List Component
function LinkedListComponent({ list, onAddNode, onUpdateNode, onDeleteNode, onDeleteList, onUpdate, isLaserActive }) {
    const [isDragging, setIsDragging] = useState(false);
    const [isResizing, setIsResizing] = useState(false);
    const [position, setPosition] = useState({ x: list.x, y: list.y });
    const [scale, setScale] = useState(list.scale || 1);
    const [hoveredNode, setHoveredNode] = useState(null);
    const dragOffset = useRef({ x: 0, y: 0 });
    const startScale = useRef(1);
    const startMousePos = useRef({ x: 0, y: 0 });

    const handleDragStart = (e) => {
        if (e.target.classList.contains('resize-handle')) return;
        setIsDragging(true);
        const rect = e.currentTarget.getBoundingClientRect();
        dragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const handleResizeStart = (e) => {
        e.stopPropagation();
        setIsResizing(true);
        startScale.current = scale;
        startMousePos.current = { x: e.clientX, y: e.clientY };
    };

    useEffect(() => {
        if (!isDragging && !isResizing) return;
        const handleMove = (e) => {
            if (isDragging) {
                const parent = document.querySelector('.canvas-area');
                const parentRect = parent.getBoundingClientRect();
                const newPos = {
                    x: e.clientX - parentRect.left - dragOffset.current.x,
                    y: e.clientY - parentRect.top - dragOffset.current.y
                };
                setPosition(newPos);
                if (typeof onUpdate === 'function') onUpdate(newPos);
            } else if (isResizing) {
                const dx = e.clientX - startMousePos.current.x;
                const dy = e.clientY - startMousePos.current.y;
                const delta = (dx + dy) / 2;
                const newScale = Math.max(0.5, Math.min(2, startScale.current + delta / 200));
                setScale(newScale);
                if (typeof onUpdate === 'function') onUpdate({ scale: newScale });
            }
        };
        const handleUp = () => {
            setIsDragging(false);
            setIsResizing(false);
        };
        window.addEventListener('mousemove', handleMove);
        window.addEventListener('mouseup', handleUp);
        return () => {
            window.removeEventListener('mousemove', handleMove);
            window.removeEventListener('mouseup', handleUp);
        };
    }, [isDragging, isResizing, onUpdate]);

    useEffect(() => {
        setPosition({ x: list.x, y: list.y });
    }, [list.x, list.y]);

    useEffect(() => {
        if (list.scale !== undefined) setScale(list.scale);
    }, [list.scale]);

    return (
        <div className="linked-list-container" style={{
            left: position.x,
            top: position.y,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            pointerEvents: isLaserActive ? 'none' : 'auto'
        }}>
            <div className="linked-list-header" onMouseDown={handleDragStart}>
                <span>Linked List</span>
                <button onClick={() => onDeleteList(list.id)}>×</button>
            </div>
            <div className="linked-list-nodes">
                {list.nodes.map((node, idx) => (
                    <div key={node.id} className="linked-list-node-wrapper">
                        <div
                            className="linked-list-node"
                            onMouseEnter={() => setHoveredNode(node.id)}
                            onMouseLeave={() => setHoveredNode(null)}
                        >
                            <input
                                type="text"
                                value={node.value}
                                onChange={(e) => onUpdateNode(list.id, node.id, e.target.value)}
                                placeholder="val"
                            />
                            <div className="node-pointer">
                                {idx < list.nodes.length - 1 ? '●' : '∅'}
                            </div>
                            {hoveredNode === node.id && (
                                <div className="node-actions">
                                    <button
                                        className="node-add"
                                        onClick={() => onAddNode(list.id, node.id)}
                                        title="Add node after"
                                    >+</button>
                                    {list.nodes.length > 1 && (
                                        <button
                                            className="node-delete"
                                            onClick={() => onDeleteNode(list.id, node.id)}
                                            title="Delete node"
                                        >×</button>
                                    )}
                                </div>
                            )}
                            <span className="node-index">{idx}</span>
                        </div>
                        {idx < list.nodes.length - 1 && (
                            <div className="linked-list-arrow">→</div>
                        )}
                    </div>
                ))}
                <button
                    className="add-node-btn"
                    onClick={() => onAddNode(list.id)}
                    title="Add node at end"
                >+</button>
            </div>
            {/* Resize Handle */}
            <div
                className="resize-handle"
                onMouseDown={handleResizeStart}
                title="Drag to resize"
            />
        </div>
    );
}

// Pointer Variable Component
function PointerComponent({ pointer, onUpdate, onDelete, isLaserActive }) {
    const [isDragging, setIsDragging] = useState(false);
    const [isHovered, setIsHovered] = useState(false);
    const dragOffset = useRef({ x: 0, y: 0 });
    const MOVE_STEP = 54; // Approx width of an array box
    const [position, setPosition] = useState({ x: pointer.x, y: pointer.y });

    const handleDragStart = (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') return;
        setIsDragging(true);
        dragOffset.current = { x: e.clientX - pointer.x, y: e.clientY - pointer.y };
    };

    const moveLeft = () => onUpdate(pointer.id, { x: pointer.x - MOVE_STEP });
    const moveRight = () => onUpdate(pointer.id, { x: pointer.x + MOVE_STEP });
    // Use local position when available to avoid stale prop values
    const moveLeftLocal = () => onUpdate(pointer.id, { x: (position.x || pointer.x) - MOVE_STEP });
    const moveRightLocal = () => onUpdate(pointer.id, { x: (position.x || pointer.x) + MOVE_STEP });

    useEffect(() => {
        if (!isDragging) return;
        const handleMove = (e) => {
            const parent = document.querySelector('.canvas-area');
            const parentRect = parent.getBoundingClientRect();
            const newPos = {
                x: e.clientX - parentRect.left - dragOffset.current.x + parentRect.left,
                y: e.clientY - parentRect.top - dragOffset.current.y + parentRect.top
            };
            setPosition(newPos);
            onUpdate(pointer.id, newPos);
        };
        const handleUp = () => setIsDragging(false);
        window.addEventListener('mousemove', handleMove);
        window.addEventListener('mouseup', handleUp);
        return () => {
            window.removeEventListener('mousemove', handleMove);
            window.removeEventListener('mouseup', handleUp);
        };
    }, [isDragging, pointer.id, onUpdate]);

    // Keep local pos in sync with parent prop
    useEffect(() => {
        setPosition({ x: pointer.x, y: pointer.y });
    }, [pointer.x, pointer.y]);

    return (
        <div
            className={`pointer-container ${isHovered ? 'hovered' : ''}`}
            style={{ left: position.x, top: position.y, pointerEvents: isLaserActive ? 'none' : 'auto' }}
            onMouseDown={handleDragStart}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            <div className="pointer-top">
                <button className={`pointer-move ${isHovered ? 'visible' : ''}`} onClick={moveLeftLocal}>◀</button>
                <input
                    type="text"
                    className="pointer-label"
                    value={pointer.name}
                    onChange={(e) => onUpdate(pointer.id, { name: e.target.value })}
                    style={{ borderColor: pointer.color, color: pointer.color }}
                />
                <button className={`pointer-move ${isHovered ? 'visible' : ''}`} onClick={moveRightLocal}>▶</button>
                {/* Use local-aware moves */}
                <button className={`pointer-close ${isHovered ? 'visible' : ''}`} onClick={() => onDelete(pointer.id)}>×</button>
            </div>
            <div className="pointer-arrow" style={{ color: pointer.color }}>▼</div>
        </div>
    );
}

function TextBoxComponent({ box, isSelected, onSelect, onUpdate, onDelete, isLaserActive }) {
    const [isDragging, setIsDragging] = useState(false);
    const [isResizing, setIsResizing] = useState(false);
    const [showColorPalette, setShowColorPalette] = useState(false);
    const [resizeCorner, setResizeCorner] = useState(null);
    const dragOffset = useRef({ x: 0, y: 0 });
    const startSize = useRef({ width: 0, height: 0 });
    const startPos = useRef({ x: 0, y: 0 });
    const startBoxPosition = useRef({ x: 0, y: 0 });
    const startFontSize = useRef(16);
    const textareaRef = useRef(null);

    const handleDragStart = (e) => {
        if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'BUTTON') return;
        e.stopPropagation();
        setIsDragging(true);
        dragOffset.current = { x: e.clientX - box.x, y: e.clientY - box.y };
        onSelect();
    };

    const handleResizeStart = (e, corner) => {
        e.stopPropagation();
        setIsResizing(true);
        setResizeCorner(corner);
        startSize.current = { width: box.width, height: box.height };
        startBoxPosition.current = { x: box.x, y: box.y };
        startPos.current = { x: e.clientX, y: e.clientY };
        startFontSize.current = box.fontSize || 16;
        onSelect();
    };

    useEffect(() => {
        if (!textareaRef.current) return;
        // Auto-resize height logic
        // We set height to 'auto' temporarily to get the correct scrollHeight (shrink if needed)
        const currentHeight = textareaRef.current.style.height;
        textareaRef.current.style.height = 'auto';

        // Add a small buffer or ensure exact match. 
        // scrollHeight includes padding. wrapper might have border.
        // The container height = box.height. The textarea height = box.height.
        const requiredHeight = textareaRef.current.scrollHeight;

        textareaRef.current.style.height = currentHeight; // Restore to avoid jump

        // Only update if difference is significant to avoid loops/jitter
        if (Math.abs(requiredHeight - box.height) > 2) {
            onUpdate({ height: requiredHeight });
        }
    }, [box.text, box.width, box.fontSize, box.bold]);

    useEffect(() => {
        if (!isDragging && !isResizing) return;

        const handleMove = (e) => {
            if (isDragging) {
                const parent = document.querySelector('.canvas-area');
                const parentRect = parent.getBoundingClientRect();
                onUpdate({
                    x: e.clientX - parentRect.left - dragOffset.current.x + parentRect.left,
                    y: e.clientY - parentRect.top - dragOffset.current.y + parentRect.top
                });
            } else if (isResizing) {
                const dx = e.clientX - startPos.current.x;
                const dy = e.clientY - startPos.current.y;
                let newWidth = startSize.current.width;
                let newHeight = startSize.current.height;
                let newX = startBoxPosition.current.x;
                let newY = startBoxPosition.current.y;

                if (resizeCorner.includes('r')) newWidth += dx;
                if (resizeCorner.includes('l')) newWidth -= dx;
                if (resizeCorner.includes('b')) newHeight += dy;
                if (resizeCorner.includes('t')) newHeight -= dy;

                newHeight = Math.max(40, newHeight);
                newWidth = Math.max(100, newWidth);

                // Adjust position if resizing from left or top
                if (resizeCorner.includes('l')) {
                    newX = startBoxPosition.current.x + (startSize.current.width - newWidth);
                }
                if (resizeCorner.includes('t')) {
                    newY = startBoxPosition.current.y + (startSize.current.height - newHeight);
                }

                // Scale font size based on height ratio (Vertical Resize only)
                let newFontSize = box.fontSize;
                // Only scale font if resizing VERTICALLY explicitly (corners or top/bottom)
                // But if auto-height is active, vertical resize fights it?
                // The user said "adjust later by scaling horizontally".
                // If I allow vertical resize to change Font Size, does that conflict with Auto-Height?
                // Auto-Height changes Height based on Content.
                // Vertical Resize changes Height (and Font Size).
                // If I change Font Size -> Content Height changes -> Auto-Height corrects Height. This cycle works!

                // However, if I drag Corner, I change Height. 
                // Then I calculate Scale Ratio -> New Font Size.
                // Then onUpdate(Height, FontSize).
                // Then Effect runs: New FontSize -> New Content Height -> Update Height again.
                // This seems consistent.

                // EXCEPT: If I drag RIGHT (horizontal only), height stays same? No, corner drags both.
                // If I use 'r' handle: only Width changes. Height const.
                // Effect runs -> Height adjusts to text. Perfect.

                // Logic for Font Scaling: Only if dH is driven by user?
                if (resizeCorner.length === 2 || resizeCorner === 't' || resizeCorner === 'b') {
                    const scaleRatio = newHeight / startSize.current.height;
                    newFontSize = Math.max(12, startFontSize.current * scaleRatio);
                }

                onUpdate({
                    x: newX,
                    y: newY,
                    width: newWidth,
                    height: newHeight,
                    fontSize: newFontSize
                });
            }
        };

        const handleUp = () => {
            setIsDragging(false);
            setIsResizing(false);
        };

        window.addEventListener('mousemove', handleMove);
        window.addEventListener('mouseup', handleUp);
        return () => {
            window.removeEventListener('mousemove', handleMove);
            window.removeEventListener('mouseup', handleUp);
        };
    }, [isDragging, isResizing, resizeCorner, onUpdate]);

    return (
        <div
            className={`text-box-container ${isSelected ? 'selected' : ''}`}
            style={{ left: box.x, top: box.y, width: box.width, pointerEvents: isLaserActive ? 'none' : 'auto' }}
            onMouseDown={handleDragStart}
        >
            {/* Toolbar - only when selected */}
            {isSelected && (
                <div className="text-box-toolbar">
                    <div className="text-color-wrapper" style={{ position: 'relative' }}>
                        <button
                            className="text-toolbar-btn"
                            onClick={() => setShowColorPalette(!showColorPalette)}
                            title="Color"
                        >
                            <div className="color-indicator" style={{
                                background: box.color,
                                width: '16px',
                                height: '16px',
                                borderRadius: '50%',
                                border: box.color === '#ffffff' ? '1px solid #000000' : '1px solid rgba(0,0,0,0.1)'
                            }} />
                        </button>
                        {showColorPalette && (
                            <div className="text-color-palette">
                                {['#ffffff', '#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#000000'].map(c => (
                                    <button
                                        key={c}
                                        className="palette-color"
                                        style={{ background: c, border: c === box.color ? '2px solid white' : '1px solid rgba(255,255,255,0.2)' }}
                                        onClick={() => {
                                            onUpdate({ color: c });
                                            setShowColorPalette(false);
                                        }}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                    <button
                        className={`text-toolbar-btn ${box.bold ? 'active' : ''}`}
                        onClick={() => onUpdate({ bold: !box.bold })}
                        title="Bold"
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"></path>
                            <path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"></path>
                        </svg>
                    </button>
                    <button
                        className="text-toolbar-btn"
                        onClick={onDelete}
                        title="Delete"
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 6h18"></path>
                            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
                            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
                        </svg>
                    </button>
                    <button
                        className="text-toolbar-btn"
                        onClick={() => navigator.clipboard.writeText(box.text)}
                        title="Copy"
                    ><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                        </svg></button>
                </div>
            )}

            {/* Text Area */}
            <div className={`text-box-area ${isSelected ? '' : 'no-border'}`}>
                <textarea
                    ref={textareaRef}
                    value={box.text}
                    onChange={(e) => onUpdate({ text: e.target.value })}
                    onClick={(e) => { e.stopPropagation(); onSelect(); }}
                    placeholder="Type here..."
                    style={{
                        fontWeight: box.bold ? 'bold' : 'normal',
                        color: box.color,
                        height: box.height,
                        fontSize: box.fontSize || 16
                    }}
                />

                {/* Corner Handles - only when selected */}
                {isSelected && (
                    <>
                        <div className="text-box-handle tl" onMouseDown={(e) => handleResizeStart(e, 'tl')} />
                        <div className="text-box-handle tr" onMouseDown={(e) => handleResizeStart(e, 'tr')} />
                        <div className="text-box-handle bl" onMouseDown={(e) => handleResizeStart(e, 'bl')} />
                        <div className="text-box-handle br" onMouseDown={(e) => handleResizeStart(e, 'br')} />
                        {/* Horizontal Handles */}
                        <div className="text-box-handle l" onMouseDown={(e) => handleResizeStart(e, 'l')} />
                        <div className="text-box-handle r" onMouseDown={(e) => handleResizeStart(e, 'r')} />
                    </>
                )}
            </div>
        </div>
    );
}

// Image Component
function ImageComponent({ image, isSelected, onSelect, onUpdate, onDelete, isLaserActive }) {
    const [isDragging, setIsDragging] = useState(false);
    const [isResizing, setIsResizing] = useState(false);
    const [resizeCorner, setResizeCorner] = useState(null);
    const dragOffset = useRef({ x: 0, y: 0 });
    const startSize = useRef({ width: 0, height: 0 });
    const startPos = useRef({ x: 0, y: 0 });
    const startImagePos = useRef({ x: 0, y: 0 });

    const handleDragStart = (e) => {
        if (e.target.classList.contains('image-handle') || e.target.tagName === 'BUTTON') return;
        e.stopPropagation();
        setIsDragging(true);
        dragOffset.current = { x: e.clientX - image.x, y: e.clientY - image.y };
        onSelect();
    };

    const handleResizeStart = (e, corner) => {
        e.stopPropagation();
        setIsResizing(true);
        setResizeCorner(corner);
        startSize.current = { width: image.width, height: image.height };
        startImagePos.current = { x: image.x, y: image.y };
        startPos.current = { x: e.clientX, y: e.clientY };
        onSelect();
    };

    useEffect(() => {
        if (!isDragging && !isResizing) return;

        const handleMove = (e) => {
            if (isDragging) {
                const parent = document.querySelector('.canvas-area');
                const parentRect = parent.getBoundingClientRect();
                onUpdate({
                    x: e.clientX - parentRect.left - dragOffset.current.x + parentRect.left,
                    y: e.clientY - parentRect.top - dragOffset.current.y + parentRect.top
                });
            } else if (isResizing) {
                const dx = e.clientX - startPos.current.x;
                const dy = e.clientY - startPos.current.y;
                let newWidth = startSize.current.width;
                let newHeight = startSize.current.height;
                let newX = startImagePos.current.x;
                let newY = startImagePos.current.y;

                // Maintain aspect ratio
                const aspectRatio = image.originalWidth / image.originalHeight;

                if (resizeCorner === 'br') {
                    newWidth = Math.max(50, startSize.current.width + dx);
                    newHeight = newWidth / aspectRatio;
                } else if (resizeCorner === 'bl') {
                    newWidth = Math.max(50, startSize.current.width - dx);
                    newHeight = newWidth / aspectRatio;
                    newX = startImagePos.current.x + (startSize.current.width - newWidth);
                } else if (resizeCorner === 'tr') {
                    newWidth = Math.max(50, startSize.current.width + dx);
                    newHeight = newWidth / aspectRatio;
                    newY = startImagePos.current.y + (startSize.current.height - newHeight);
                } else if (resizeCorner === 'tl') {
                    newWidth = Math.max(50, startSize.current.width - dx);
                    newHeight = newWidth / aspectRatio;
                    newX = startImagePos.current.x + (startSize.current.width - newWidth);
                    newY = startImagePos.current.y + (startSize.current.height - newHeight);
                }

                onUpdate({ x: newX, y: newY, width: newWidth, height: newHeight });
            }
        };

        const handleUp = () => {
            setIsDragging(false);
            setIsResizing(false);
        };

        window.addEventListener('mousemove', handleMove);
        window.addEventListener('mouseup', handleUp);
        return () => {
            window.removeEventListener('mousemove', handleMove);
            window.removeEventListener('mouseup', handleUp);
        };
    }, [isDragging, isResizing, resizeCorner, onUpdate, image.originalWidth, image.originalHeight]);

    return (
        <div
            className={`image-container ${isSelected ? 'selected' : ''}`}
            style={{ left: image.x, top: image.y, width: image.width, height: image.height, pointerEvents: isLaserActive ? 'none' : 'auto' }}
            onMouseDown={handleDragStart}
        >
            <img src={image.src} alt="" draggable={false} width={image.width} height={image.height} loading="lazy" decoding="async" />

            {isSelected && (
                <>
                    <button className="image-delete-btn" onClick={onDelete} title="Delete">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M3 6h18" />
                            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                        </svg>
                    </button>
                    <div className="image-handle tl" onMouseDown={(e) => handleResizeStart(e, 'tl')} />
                    <div className="image-handle tr" onMouseDown={(e) => handleResizeStart(e, 'tr')} />
                    <div className="image-handle bl" onMouseDown={(e) => handleResizeStart(e, 'bl')} />
                    <div className="image-handle br" onMouseDown={(e) => handleResizeStart(e, 'br')} />
                </>
            )}
        </div>
    );
}

// Graph Component (Free-form nodes and edges)
function GraphComponent({ graph, onUpdate, onAddNode, onDeleteNode, onConnectNodes, onDelete, connectingNode, setConnectingNode, isLaserActive }) {
    const [isDragging, setIsDragging] = useState(false);
    const [isResizing, setIsResizing] = useState(false);
    const [position, setPosition] = useState({ x: graph.x, y: graph.y });
    const [scale, setScale] = useState(graph.scale || 1);
    const [draggingNodeId, setDraggingNodeId] = useState(null);
    const dragOffset = useRef({ x: 0, y: 0 });
    const nodeOffset = useRef({ x: 0, y: 0 });
    const startScale = useRef(1);
    const startMousePos = useRef({ x: 0, y: 0 });

    const handleContainerDragStart = (e) => {
        if (e.target.closest('.graph-node') || e.target.tagName === 'BUTTON' || e.target.classList.contains('resize-handle')) return;
        setIsDragging(true);
        const rect = e.currentTarget.getBoundingClientRect();
        dragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const handleResizeStart = (e) => {
        e.stopPropagation();
        setIsResizing(true);
        startScale.current = scale;
        startMousePos.current = { x: e.clientX, y: e.clientY };
    };

    const handleNodeDragStart = (e, nodeId) => {
        e.stopPropagation();
        const node = graph.nodes.find(n => n.id === nodeId);
        if (!node) return;
        setDraggingNodeId(nodeId);
        nodeOffset.current = { x: e.clientX - (position.x + node.x), y: e.clientY - (position.y + node.y) };
    };

    const handleNodeClick = (e, nodeId) => {
        e.stopPropagation();
        if (connectingNode === null) {
            setConnectingNode({ graphId: graph.id, nodeId });
        } else if (connectingNode.graphId === graph.id && connectingNode.nodeId !== nodeId) {
            onConnectNodes(connectingNode.nodeId, nodeId);
        } else {
            setConnectingNode(null);
        }
    };

    useEffect(() => {
        if (!isDragging && !draggingNodeId && !isResizing) return;

        const handleMove = (e) => {
            if (isDragging) {
                const parent = document.querySelector('.canvas-area');
                const parentRect = parent.getBoundingClientRect();
                const newPos = {
                    x: e.clientX - parentRect.left - dragOffset.current.x,
                    y: e.clientY - parentRect.top - dragOffset.current.y
                };
                setPosition(newPos);
                if (typeof onUpdate === 'function') onUpdate(newPos);
            } else if (draggingNodeId) {
                const parent = document.querySelector('.canvas-area');
                const parentRect = parent.getBoundingClientRect();
                const newX = e.clientX - parentRect.left - nodeOffset.current.x - position.x + parentRect.left;
                const newY = e.clientY - parentRect.top - nodeOffset.current.y - position.y + parentRect.top;

                const updatedNodes = graph.nodes.map(n =>
                    n.id === draggingNodeId ? { ...n, x: newX, y: newY } : n
                );
                onUpdate({ nodes: updatedNodes });
            } else if (isResizing) {
                const dx = e.clientX - startMousePos.current.x;
                const dy = e.clientY - startMousePos.current.y;
                const delta = (dx + dy) / 2;
                const newScale = Math.max(0.5, Math.min(2, startScale.current + delta / 200));
                setScale(newScale);
                if (typeof onUpdate === 'function') onUpdate({ scale: newScale });
            }
        };

        const handleUp = () => {
            setIsDragging(false);
            setDraggingNodeId(null);
            setIsResizing(false);
        };

        window.addEventListener('mousemove', handleMove);
        window.addEventListener('mouseup', handleUp);
        return () => {
            window.removeEventListener('mousemove', handleMove);
            window.removeEventListener('mouseup', handleUp);
        };
    }, [isDragging, draggingNodeId, isResizing, position, graph.nodes, onUpdate]);

    useEffect(() => {
        setPosition({ x: graph.x, y: graph.y });
    }, [graph.x, graph.y]);

    useEffect(() => {
        if (graph.scale !== undefined) setScale(graph.scale);
    }, [graph.scale]);

    return (
        <div
            className="graph-container"
            style={{
                left: position.x,
                top: position.y,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
                pointerEvents: isLaserActive ? 'none' : 'auto'
            }}
            onMouseDown={handleContainerDragStart}
        >
            <div className="graph-header">
                <span>Graph</span>
                <div className="graph-controls">
                    <button onClick={onAddNode} title="Add Node">+</button>
                    <button onClick={onDelete} title="Delete Graph">×</button>
                </div>
            </div>
            <svg className="graph-edges" width="250" height="200">
                {graph.edges.map((edge, idx) => {
                    const fromNode = graph.nodes.find(n => n.id === edge.from);
                    const toNode = graph.nodes.find(n => n.id === edge.to);
                    if (!fromNode || !toNode) return null;
                    return (
                        <line
                            key={idx}
                            x1={fromNode.x + 20}
                            y1={fromNode.y + 20}
                            x2={toNode.x + 20}
                            y2={toNode.y + 20}
                            stroke="#4ade80"
                            strokeWidth="2"
                        />
                    );
                })}
            </svg>
            <div className="graph-nodes">
                {graph.nodes.map(node => (
                    <div
                        key={node.id}
                        className={`graph-node ${connectingNode?.nodeId === node.id && connectingNode?.graphId === graph.id ? 'connecting' : ''}`}
                        style={{ left: node.x, top: node.y }}
                        onMouseDown={(e) => handleNodeDragStart(e, node.id)}
                        onClick={(e) => handleNodeClick(e, node.id)}
                    >
                        <span>{node.value}</span>
                        <button
                            className="node-delete"
                            onClick={(e) => { e.stopPropagation(); onDeleteNode(node.id); }}
                        >×</button>
                    </div>
                ))}
            </div>
            {connectingNode && connectingNode.graphId === graph.id && (
                <div className="connecting-hint">Click another node to connect</div>
            )}
            {/* Resize Handle */}
            <div
                className="resize-handle"
                onMouseDown={handleResizeStart}
                title="Drag to resize"
            />
        </div>
    );
}

// Binary Tree Component
function BinaryTreeComponent({ tree, onUpdate, onUpdateNode, onAddNode, onDeleteNode, onDelete, isLaserActive }) {
    const [isDragging, setIsDragging] = useState(false);
    const [isResizing, setIsResizing] = useState(false);
    const [position, setPosition] = useState({ x: tree.x, y: tree.y });
    const [scale, setScale] = useState(tree.scale || 1);
    const [hoveredNodeId, setHoveredNodeId] = useState(null);
    const dragOffset = useRef({ x: 0, y: 0 });
    const startScale = useRef(1);
    const startMousePos = useRef({ x: 0, y: 0 });

    const handleDragStart = (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON' || e.target.classList.contains('resize-handle')) return;
        setIsDragging(true);
        const rect = e.currentTarget.getBoundingClientRect();
        dragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const handleResizeStart = (e) => {
        e.stopPropagation();
        setIsResizing(true);
        startScale.current = scale;
        startMousePos.current = { x: e.clientX, y: e.clientY };
    };

    useEffect(() => {
        if (!isDragging && !isResizing) return;

        const handleMove = (e) => {
            if (isDragging) {
                const parent = document.querySelector('.canvas-area');
                const parentRect = parent.getBoundingClientRect();
                const newPos = {
                    x: e.clientX - parentRect.left - dragOffset.current.x,
                    y: e.clientY - parentRect.top - dragOffset.current.y
                };
                setPosition(newPos);
                if (typeof onUpdate === 'function') onUpdate(newPos);
            } else if (isResizing) {
                const dx = e.clientX - startMousePos.current.x;
                const dy = e.clientY - startMousePos.current.y;
                const delta = (dx + dy) / 2;
                const newScale = Math.max(0.5, Math.min(2, startScale.current + delta / 200));
                setScale(newScale);
                if (typeof onUpdate === 'function') onUpdate({ scale: newScale });
            }
        };

        const handleUp = () => {
            setIsDragging(false);
            setIsResizing(false);
        };

        window.addEventListener('mousemove', handleMove);
        window.addEventListener('mouseup', handleUp);
        return () => {
            window.removeEventListener('mousemove', handleMove);
            window.removeEventListener('mouseup', handleUp);
        };
    }, [isDragging, isResizing, onUpdate]);

    useEffect(() => {
        setPosition({ x: tree.x, y: tree.y });
    }, [tree.x, tree.y]);

    useEffect(() => {
        if (tree.scale !== undefined) setScale(tree.scale);
    }, [tree.scale]);

    // Check if a node has a child in the given direction
    const hasChild = (nodeId, direction) => {
        return tree.edges.some(e => e.from === nodeId && e.direction === direction);
    };

    // Check if the node can be deleted (not the root if it's the only node)
    const canDeleteNode = (nodeId) => {
        if (tree.nodes.length <= 1) return false; // Don't delete the only node
        return true;
    };

    const minX = tree.nodes.length > 0 ? Math.min(...tree.nodes.map(n => n.x)) : 0;
    const maxX = tree.nodes.length > 0 ? Math.max(...tree.nodes.map(n => n.x)) : 0;
    const maxY = tree.nodes.length > 0 ? Math.max(...tree.nodes.map(n => n.y)) : 0;
    const width = maxX - minX + 100;
    const height = maxY + 80;

    return (
        <div
            className="tree-container"
            style={{
                left: position.x,
                top: position.y,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
                pointerEvents: isLaserActive ? 'none' : 'auto'
            }}
            onMouseDown={handleDragStart}
        >
            <div className="tree-header">
                <span>Binary Tree</span>
                <button onClick={onDelete}>×</button>
            </div>
            <div className="tree-canvas" style={{ width: width, height: height, position: 'relative' }}>
                <svg className="tree-edges" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
                    {tree.edges.map((edge, idx) => {
                        const fromNode = tree.nodes.find(n => n.id === edge.from);
                        const toNode = tree.nodes.find(n => n.id === edge.to);
                        if (!fromNode || !toNode) return null;
                        return (
                            <line
                                key={idx}
                                x1={fromNode.x - minX + 20}
                                y1={fromNode.y + 20}
                                x2={toNode.x - minX + 20}
                                y2={toNode.y + 20}
                                stroke="#60a5fa"
                                strokeWidth="2"
                            />
                        );
                    })}
                </svg>
                {tree.nodes.map(node => (
                    <div
                        key={node.id}
                        className={`tree-node-wrapper ${hoveredNodeId === node.id ? 'hovered' : ''}`}
                        style={{ left: node.x - minX, top: node.y }}
                        onMouseEnter={() => setHoveredNodeId(node.id)}
                        onMouseLeave={() => setHoveredNodeId(null)}
                    >
                        <div className="tree-node">
                            <input
                                type="text"
                                value={node.value}
                                onChange={(e) => onUpdateNode(node.id, e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                            />
                        </div>

                        {/* Node actions on hover */}
                        {hoveredNodeId === node.id && (
                            <div className="tree-node-actions">
                                {/* Add left child button */}
                                {!hasChild(node.id, 'left') && (
                                    <button
                                        className="tree-node-add left"
                                        onClick={(e) => { e.stopPropagation(); onAddNode(node.id, 'left'); }}
                                        title="Add left child"
                                    >
                                        <span className="add-icon">+</span>
                                    </button>
                                )}

                                {/* Add right child button */}
                                {!hasChild(node.id, 'right') && (
                                    <button
                                        className="tree-node-add right"
                                        onClick={(e) => { e.stopPropagation(); onAddNode(node.id, 'right'); }}
                                        title="Add right child"
                                    >
                                        <span className="add-icon">+</span>
                                    </button>
                                )}

                                {/* Delete node button */}
                                {canDeleteNode(node.id) && (
                                    <button
                                        className="tree-node-delete"
                                        onClick={(e) => { e.stopPropagation(); onDeleteNode(node.id); }}
                                        title="Delete node (and subtree)"
                                    >
                                        ×
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                ))}
            </div>
            {/* Resize Handle */}
            <div
                className="resize-handle"
                onMouseDown={handleResizeStart}
                title="Drag to resize"
            />
        </div>
    );
}

// Stack Component
function StackComponent({ stack, onPush, onPop, onUpdateValue, onDelete, onUpdate, onMoveTop, isLaserActive }) {
    const [isDragging, setIsDragging] = useState(false);
    const [isResizing, setIsResizing] = useState(false);
    const [position, setPosition] = useState({ x: stack.x, y: stack.y });
    const [scale, setScale] = useState(stack.scale || 1);
    const dragOffset = useRef({ x: 0, y: 0 });
    const startScale = useRef(1);
    const startMousePos = useRef({ x: 0, y: 0 });

    const handleDragStart = (e) => {
        if (e.target.classList.contains('resize-handle')) return;
        setIsDragging(true);
        const rect = e.currentTarget.getBoundingClientRect();
        dragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const handleResizeStart = (e) => {
        e.stopPropagation();
        setIsResizing(true);
        startScale.current = scale;
        startMousePos.current = { x: e.clientX, y: e.clientY };
    };

    useEffect(() => {
        if (!isDragging && !isResizing) return;

        const handleMove = (e) => {
            if (isDragging) {
                const parent = document.querySelector('.canvas-area');
                const parentRect = parent.getBoundingClientRect();
                const newPos = {
                    x: e.clientX - parentRect.left - dragOffset.current.x,
                    y: e.clientY - parentRect.top - dragOffset.current.y
                };
                setPosition(newPos);
                if (typeof onUpdate === 'function') onUpdate(newPos);
            } else if (isResizing) {
                const dx = e.clientX - startMousePos.current.x;
                const dy = e.clientY - startMousePos.current.y;
                const delta = (dx + dy) / 2;
                const newScale = Math.max(0.5, Math.min(2, startScale.current + delta / 200));
                setScale(newScale);
                if (typeof onUpdate === 'function') onUpdate({ scale: newScale });
            }
        };

        const handleUp = () => {
            setIsDragging(false);
            setIsResizing(false);
        };

        window.addEventListener('mousemove', handleMove);
        window.addEventListener('mouseup', handleUp);
        return () => {
            window.removeEventListener('mousemove', handleMove);
            window.removeEventListener('mouseup', handleUp);
        };
    }, [isDragging, isResizing, onUpdate]);

    useEffect(() => {
        setPosition({ x: stack.x, y: stack.y });
    }, [stack.x, stack.y]);

    useEffect(() => {
        if (stack.scale !== undefined) setScale(stack.scale);
    }, [stack.scale]);

    const cellHeight = 40;
    const stackWidth = 80;
    const totalHeight = stack.maxSize * cellHeight;

    return (
        <div
            className="stack-container"
            style={{
                left: position.x,
                top: position.y,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
                pointerEvents: isLaserActive ? 'none' : 'auto'
            }}
        >
            <div className="stack-header" onMouseDown={handleDragStart}>
                <span>Stack</span>
                <button onClick={() => onDelete(stack.id)}>×</button>
            </div>
            <div className="stack-content">
                <div className="stack-cells" style={{ height: totalHeight, width: stackWidth }}>
                    {/* Render cells from top (maxSize-1) to bottom (0) */}
                    {Array.from({ length: stack.maxSize }, (_, i) => {
                        const cellIndex = stack.maxSize - 1 - i; // Reverse order so top is visual top
                        const isAboveTop = cellIndex > stack.topIndex;
                        const isTop = cellIndex === stack.topIndex;
                        return (
                            <div
                                key={cellIndex}
                                className={`stack-cell ${isAboveTop ? 'empty' : 'filled'} ${isTop ? 'is-top' : ''}`}
                                style={{ height: cellHeight }}
                            >
                                <input
                                    type="text"
                                    value={stack.cells[cellIndex] || ''}
                                    onChange={(e) => onUpdateValue(stack.id, cellIndex, e.target.value)}
                                    disabled={isAboveTop}
                                    placeholder={isAboveTop ? '' : '·'}
                                />
                                <span className="stack-cell-index">{cellIndex}</span>
                            </div>
                        );
                    })}
                </div>
                {/* Top Pointer */}
                <div className="stack-top-pointer" style={{ height: totalHeight + cellHeight }}>
                    <div className="top-pointer-track" style={{ height: totalHeight + cellHeight }}>
                        <div
                            className="top-pointer-indicator"
                            style={{
                                bottom: (stack.topIndex + 1) * cellHeight + (cellHeight / 2) - 12,
                            }}
                        >
                            <span className="top-arrow">→</span>
                            <span className="top-label">top = {stack.topIndex}</span>
                        </div>
                    </div>
                </div>
            </div>
            <div className="stack-actions">
                <button
                    className="stack-push"
                    onClick={() => onPush(stack.id)}
                    disabled={stack.topIndex >= stack.maxSize - 1}
                >
                    Push
                </button>
                <button
                    className="stack-pop"
                    onClick={() => onPop(stack.id)}
                    disabled={stack.topIndex < 0}
                >
                    Pop
                </button>
            </div>
            <div className="stack-top-controls">
                <span>Move top:</span>
                <button
                    onClick={() => onMoveTop(stack.id, 1)}
                    disabled={stack.topIndex >= stack.maxSize - 1}
                    title="Move top up"
                >▲</button>
                <button
                    onClick={() => onMoveTop(stack.id, -1)}
                    disabled={stack.topIndex < -1}
                    title="Move top down"
                >▼</button>
            </div>
            {/* Resize Handle */}
            <div
                className="resize-handle"
                onMouseDown={handleResizeStart}
                title="Drag to resize"
            />
        </div>
    );
}

// Queue Component - Horizontal with Front and Rear pointers
function QueueComponent({ queue, onEnqueue, onDequeue, onUpdateValue, onDelete, onUpdate, onMoveFront, onMoveRear, onReset, isLaserActive }) {
    const [isDragging, setIsDragging] = useState(false);
    const [isResizing, setIsResizing] = useState(false);
    const [position, setPosition] = useState({ x: queue.x, y: queue.y });
    const [scale, setScale] = useState(queue.scale || 1);
    const dragOffset = useRef({ x: 0, y: 0 });
    const startScale = useRef(1);
    const startMousePos = useRef({ x: 0, y: 0 });

    const handleDragStart = (e) => {
        if (e.target.classList.contains('resize-handle')) return;
        setIsDragging(true);
        const rect = e.currentTarget.getBoundingClientRect();
        dragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const handleResizeStart = (e) => {
        e.stopPropagation();
        setIsResizing(true);
        startScale.current = scale;
        startMousePos.current = { x: e.clientX, y: e.clientY };
    };

    useEffect(() => {
        if (!isDragging && !isResizing) return;

        const handleMove = (e) => {
            if (isDragging) {
                const parent = document.querySelector('.canvas-area');
                const parentRect = parent.getBoundingClientRect();
                const newPos = {
                    x: e.clientX - parentRect.left - dragOffset.current.x,
                    y: e.clientY - parentRect.top - dragOffset.current.y
                };
                setPosition(newPos);
                if (typeof onUpdate === 'function') onUpdate(newPos);
            } else if (isResizing) {
                const dx = e.clientX - startMousePos.current.x;
                const dy = e.clientY - startMousePos.current.y;
                const delta = (dx + dy) / 2;
                const newScale = Math.max(0.5, Math.min(2, startScale.current + delta / 200));
                setScale(newScale);
                if (typeof onUpdate === 'function') onUpdate({ scale: newScale });
            }
        };

        const handleUp = () => {
            setIsDragging(false);
            setIsResizing(false);
        };

        window.addEventListener('mousemove', handleMove);
        window.addEventListener('mouseup', handleUp);
        return () => {
            window.removeEventListener('mousemove', handleMove);
            window.removeEventListener('mouseup', handleUp);
        };
    }, [isDragging, isResizing, onUpdate]);

    useEffect(() => {
        setPosition({ x: queue.x, y: queue.y });
    }, [queue.x, queue.y]);

    useEffect(() => {
        if (queue.scale !== undefined) setScale(queue.scale);
    }, [queue.scale]);

    const cellWidth = 75;
    const cellHeight = 50;

    // Determine if a cell is within the queue range (linear queue - no wrapping)
    const isInQueue = (index) => {
        if (queue.front === -1) return false;
        return index >= queue.front && index <= queue.rear;
    };

    // Check if queue is full (linear queue - rear at last index)
    const isFull = () => {
        return queue.rear >= queue.maxSize - 1;
    };

    return (
        <div
            className="queue-container"
            style={{
                left: position.x,
                top: position.y,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
                pointerEvents: isLaserActive ? 'none' : 'auto'
            }}
        >
            <div className="queue-header" onMouseDown={handleDragStart}>
                <span>Queue</span>
                <button onClick={() => onDelete(queue.id)}>×</button>
            </div>

            {/* Front Pointer */}
            <div className="queue-pointers-row">
                <div
                    className={`queue-pointer front-pointer ${queue.front === -1 ? 'align-left' : queue.front >= queue.maxSize - 1 ? 'align-right' : ''}`}
                    style={{
                        left: queue.front >= 0
                            ? queue.front * cellWidth + cellWidth / 2 - 12
                            : -45 /* Position in the -1 space */
                    }}
                >
                    <span className="pointer-label">front = {queue.front}</span>
                    <span className="pointer-arrow">↓</span>
                </div>
            </div>

            <div className="queue-content">
                <div className="queue-cells">
                    {Array.from({ length: queue.maxSize }, (_, index) => {
                        const inQueue = isInQueue(index);
                        const isFront = index === queue.front;
                        const isRear = index === queue.rear;
                        return (
                            <div
                                key={index}
                                className={`queue-cell ${inQueue ? 'in-queue' : 'empty'} ${isFront ? 'is-front' : ''} ${isRear ? 'is-rear' : ''}`}
                                style={{ width: cellWidth, height: cellHeight }}
                            >
                                <input
                                    type="text"
                                    value={queue.cells[index] || ''}
                                    onChange={(e) => onUpdateValue(queue.id, index, e.target.value)}
                                    disabled={!inQueue}
                                    placeholder={inQueue ? '·' : ''}
                                />
                                <span className="queue-cell-index">{index}</span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Rear Pointer */}
            <div className="queue-pointers-row bottom">
                <div
                    className={`queue-pointer rear-pointer ${queue.rear === -1 ? 'align-left' : queue.rear >= queue.maxSize - 1 ? 'align-right' : ''}`}
                    style={{
                        left: queue.rear >= 0
                            ? queue.rear * cellWidth + cellWidth / 2 - 12
                            : -45 /* Position in the -1 space */
                    }}
                >
                    <span className="pointer-label">rear = {queue.rear}</span>
                    <span className="pointer-arrow">↑</span>
                </div>
            </div>

            <div className="queue-actions">
                <button
                    className="queue-enqueue"
                    onClick={() => onEnqueue(queue.id)}
                    disabled={isFull()}
                >
                    Enqueue
                </button>
                <button
                    className="queue-dequeue"
                    onClick={() => onDequeue(queue.id)}
                    disabled={queue.front === -1}
                >
                    Dequeue
                </button>
            </div>

            <div className="queue-pointer-controls">
                <div className="pointer-control-group">
                    <span className="control-label front">Front:</span>
                    <button onClick={() => onMoveFront(queue.id, -1)} disabled={queue.front <= -1}>◄</button>
                    <button onClick={() => onMoveFront(queue.id, 1)} disabled={queue.front >= queue.maxSize - 1}>►</button>
                </div>
                <div className="pointer-control-group">
                    <span className="control-label rear">Rear:</span>
                    <button onClick={() => onMoveRear(queue.id, -1)} disabled={queue.rear <= -1}>◄</button>
                    <button onClick={() => onMoveRear(queue.id, 1)} disabled={queue.rear >= queue.maxSize - 1}>►</button>
                </div>
                <button className="queue-reset-btn" onClick={() => onReset(queue.id)} title="Reset queue">
                    Reset
                </button>
            </div>
            {/* Resize Handle */}
            <div
                className="resize-handle"
                onMouseDown={handleResizeStart}
                title="Drag to resize"
            />
        </div>
    );
}

export default Whiteboard;
