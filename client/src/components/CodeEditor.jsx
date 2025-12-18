/**
 * CodeEditor - Clean & Simple
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { socket } from '../socket';
import './CodeEditor.css';

const TEMPLATES = {
    'Two Pointers': `function twoPointers(arr, target) {
    let left = 0, right = arr.length - 1;
    while (left < right) {
        const sum = arr[left] + arr[right];
        if (sum === target) return [left, right];
        sum < target ? left++ : right--;
    }
    return [-1, -1];
}`,
    'Binary Search': `function binarySearch(arr, target) {
    let left = 0, right = arr.length - 1;
    while (left <= right) {
        const mid = Math.floor((left + right) / 2);
        if (arr[mid] === target) return mid;
        arr[mid] < target ? left = mid + 1 : right = mid - 1;
    }
    return -1;
}`,
    'DFS': `function dfs(node, visited = new Set()) {
    if (!node || visited.has(node)) return;
    visited.add(node);
    for (const child of node.children || []) dfs(child, visited);
}`,
    'BFS': `function bfs(start) {
    const queue = [start], visited = new Set([start]);
    while (queue.length) {
        const node = queue.shift();
        for (const n of node.neighbors || []) {
            if (!visited.has(n)) { visited.add(n); queue.push(n); }
        }
    }
}`
};

function CodeEditor({ roomId }) {
    const [code, setCode] = useState('// Write your code here\n');
    const [showTemplates, setShowTemplates] = useState(false);
    const textareaRef = useRef(null);
    const isRemoteRef = useRef(false);

    useEffect(() => {
        const onRoomState = (s) => { if (s.code) { isRemoteRef.current = true; setCode(s.code); isRemoteRef.current = false; } };
        const onCodeChange = (d) => { isRemoteRef.current = true; setCode(d.code); isRemoteRef.current = false; };
        socket.on('room-state', onRoomState);
        socket.on('code-change', onCodeChange);
        return () => { socket.off('room-state', onRoomState); socket.off('code-change', onCodeChange); };
    }, []);

    useEffect(() => {
        const onClick = (e) => { if (!e.target.closest('.tpl-wrap')) setShowTemplates(false); };
        document.addEventListener('click', onClick);
        return () => document.removeEventListener('click', onClick);
    }, []);

    const handleChange = useCallback((e) => {
        setCode(e.target.value);
        if (!isRemoteRef.current) socket.emit('code-change', { code: e.target.value });
    }, []);

    const handleKey = useCallback((e) => {
        if (e.key === 'Tab') {
            e.preventDefault();
            const t = textareaRef.current, s = t.selectionStart;
            const nc = code.substring(0, s) + '  ' + code.substring(t.selectionEnd);
            setCode(nc); socket.emit('code-change', { code: nc });
            setTimeout(() => { t.selectionStart = t.selectionEnd = s + 2; }, 0);
        }
    }, [code]);

    const handleScroll = useCallback((e) => {
        const ln = document.querySelector('.line-nums');
        if (ln) ln.scrollTop = e.target.scrollTop;
    }, []);

    const insert = useCallback((n) => {
        const nc = code + '\n\n' + TEMPLATES[n];
        setCode(nc); socket.emit('code-change', { code: nc }); setShowTemplates(false);
    }, [code]);

    const clear = useCallback(() => {
        const nc = '// Write your code here\n';
        setCode(nc); socket.emit('code-change', { code: nc });
    }, []);



    const lines = Math.max(code.split('\n').length, 20);

    return (
        <div className="editor">
            <div className="editor-bar">
                <div className="tpl-wrap">
                    <button className="bar-btn primary" onClick={(e) => { e.stopPropagation(); setShowTemplates(!showTemplates); }}>Templates</button>
                    {showTemplates && (
                        <div className="tpl-menu">
                            {Object.keys(TEMPLATES).map(n => <button key={n} onClick={() => insert(n)}>{n}</button>)}
                        </div>
                    )}
                </div>
                <button className="bar-btn" onClick={clear}>Clear</button>
            </div>
            <div className="editor-main">
                <div className="line-nums">{Array.from({ length: lines }, (_, i) => <div key={i} className="ln">{i + 1}</div>)}</div>
                <textarea ref={textareaRef} className="code-area" value={code} onChange={handleChange} onKeyDown={handleKey} onScroll={handleScroll} spellCheck={false} />
            </div>

        </div>
    );
}

export default CodeEditor;
