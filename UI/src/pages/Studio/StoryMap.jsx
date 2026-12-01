import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import nodeMark from '../../Assets/InitLogo_LetterOnly.png';
import { sceneName } from './SceneEditor';

const columnWidth = 194;
const rowHeight = 90;
const filters = [['all', 'All links'], ['choice', 'Choices'], ['skip', 'Skips'], ['continue', 'Conditional next']];

function placeScenes(story) {
    const byId = new Map(story.scenes.map(scene => [scene.id, scene]));
    const columnById = new Map();
    const columns = [];

    function place(root, firstColumn) {
        const queue = [root];
        columnById.set(root, firstColumn);
        for (let index = 0; index < queue.length; index++) {
            const id = queue[index];
            const column = columnById.get(id);
            const scene = byId.get(id);
            (columns[column] ??= []).push(scene);
            for (const link of scene.choices) {
                if (!byId.has(link.target) || columnById.has(link.target)) continue;
                columnById.set(link.target, column + 1);
                queue.push(link.target);
            }
        }
    }

    place(story.start, 0);
    const connectedColumns = columns.length;
    for (const scene of story.scenes) {
        if (!columnById.has(scene.id)) place(scene.id, connectedColumns);
    }

    const rows = Math.max(...columns.map(column => column.length));
    const points = new Map();
    columns.forEach((column, index) => column.forEach((scene, row) => {
        points.set(scene.id, {
            x: 96 + index * columnWidth,
            y: 55 + (row + (rows - column.length) / 2) * rowHeight
        });
    }));
    return { points, width: columns.length * columnWidth, height: rows * rowHeight + 30 };
}

function edgePath(from, to) {
    if (from === to) {
        return 'M ' + (from.x + 30) + ' ' + from.y + ' c 62 -55 62 55 0 0';
    }
    const direction = to.x < from.x ? -1 : 1;
    const start = from.x + direction * 27;
    const end = to.x - direction * 27;
    const middle = (start + end) / 2;
    const lane = from.x === to.x ? start + 47 : middle;
    return 'M ' + start + ' ' + from.y + ' C ' + lane + ' ' + from.y + ', ' + lane + ' ' + to.y + ', ' + end + ' ' + to.y;
}

export default function StoryMap({ story, scene, openScene, addScene, disabled }) {
    const { width, height, points } = useMemo(() => placeScenes(story), [story]);
    const [filter, setFilter] = useState('all');
    const [zoom, setZoom] = useState(1);
    const viewport = useRef(null);
    const drag = useRef(null);
    const selected = points.get(scene.id);

    const endPan = useCallback(() => {
        const active = drag.current;
        if (!active) return;
        drag.current = null;
        delete active.view.dataset.panning;
        if (active.view.hasPointerCapture(active.pointerId)) active.view.releasePointerCapture(active.pointerId);
    }, []);

    useEffect(() => {
        window.addEventListener('blur', endPan);
        return () => {
            window.removeEventListener('blur', endPan);
            endPan();
        };
    }, [endPan]);

    useEffect(() => {
        const view = viewport.current;
        if (!view || !selected) return;
        const x = selected.x * zoom;
        const y = selected.y * zoom;
        if (x < view.scrollLeft + 72 || x > view.scrollLeft + view.clientWidth - 72 ||
            y < view.scrollTop + 40 || y > view.scrollTop + view.clientHeight - 56) {
            view.scrollTo(Math.max(0, x - view.clientWidth / 2), Math.max(0, y - view.clientHeight / 2));
        }
    }, [selected, zoom]);

    function startPan(event) {
        if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('button')) return;
        const view = event.currentTarget;
        if (event.target === view || (view.scrollWidth <= view.clientWidth && view.scrollHeight <= view.clientHeight)) return;
        const bounds = view.getBoundingClientRect();
        if (event.clientX >= bounds.left + view.clientLeft + view.clientWidth ||
            event.clientY >= bounds.top + view.clientTop + view.clientHeight) return;
        const { pointerId, clientX: x, clientY: y } = event;
        view.setPointerCapture(pointerId);
        drag.current = { view, pointerId, x, y, left: view.scrollLeft, top: view.scrollTop };
        view.dataset.panning = 'true';
    }

    function pan(event) {
        const active = drag.current;
        if (active?.pointerId !== event.pointerId) return;
        if (!(event.buttons & 1)) {
            endPan();
            return;
        }
        const { view, x, y, left, top } = active;
        view.scrollTo(left + x - event.clientX, top + y - event.clientY);
    }

    function finishPointerPan(event) {
        if (drag.current?.pointerId === event.pointerId) endPan();
    }

    return <section className="studio-story-map" aria-label="Story map">
        <div className="studio-row studio-between studio-map-bar">
            <h2>Story map</h2>
            <div className="studio-row">
                <button type="button" onClick={() => setZoom(value => Math.max(.6, value - .2))}
                    disabled={zoom <= .6} aria-label="Zoom out">−</button>
                <button type="button" onClick={() => setZoom(value => Math.min(1.4, value + .2))}
                    disabled={zoom >= 1.4} aria-label="Zoom in">+</button>
                <label className="studio-map-filter">Show
                    <select value={filter} onChange={event => setFilter(event.target.value)}>
                        {filters.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                    </select>
                </label>
                <button type="button" onClick={addScene} disabled={disabled}>Add scene</button>
            </div>
        </div>
        <div className="studio-map-viewport" ref={viewport} tabIndex={0} aria-label="Map canvas"
            onPointerDown={startPan} onPointerMove={pan}
            onPointerUp={finishPointerPan} onPointerCancel={finishPointerPan} onLostPointerCapture={finishPointerPan}>
            <div className="studio-map-size" style={{ width: Math.ceil(width * zoom), height: Math.ceil(height * zoom) }}>
                <div className="studio-map-plane" style={{ width, height, transform: 'scale(' + zoom + ')' }}>
                    <svg className="studio-map-edges" width={width} height={height} aria-hidden="true">
                        <defs><marker id="studio-map-arrow" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
                            <path d="M 0 0 L 8 4 L 0 8 Z" />
                        </marker></defs>
                        {story.scenes.flatMap(source => source.choices.filter(link => filter === 'all' || link.kind === filter)
                            .map(link => <path key={link.id} data-kind={link.kind} markerEnd="url(#studio-map-arrow)"
                                d={edgePath(points.get(source.id), points.get(link.target))} />))}
                    </svg>
                    {story.scenes.map(item => {
                        const point = points.get(item.id);
                        return <button type="button" key={item.id} className="studio-map-node"
                            style={{ left: point.x, top: point.y }}
                            aria-current={scene.id === item.id ? 'true' : undefined} title={sceneName(item)}
                            onClick={() => openScene(item.id)}>
                            <img src={nodeMark} alt="" draggable="false" />
                            <strong>{sceneName(item)}</strong>
                        </button>;
                    })}
                </div>
            </div>
        </div>
    </section>;
}
