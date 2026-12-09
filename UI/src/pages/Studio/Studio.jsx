
import React, { useEffect, useRef, useState } from 'react';
import logo from '../../Assets/InitLogo.png';
import StoryMap from './StoryMap';
import Playtest, { PlaytestDialog } from './Playtest';
import { renderPlayerDocument } from '../../../../API/player/document.mjs';
import runtimeSource from '../../../../API/player/runtime.mjs?raw';
import { playerStory } from '../../../../API/player/story-data.mjs';
import SceneEditor, { SceneLinks, sceneName } from './SceneEditor';
import './studio.css';
import { ThemeSelect, useTheme } from '../../theme';

export async function request(path, method = 'GET', data) {
    const response = await fetch('/studio' + path, {
        method,
        ...(data === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
    });
    if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || 'The studio request failed (' + response.status + ').');
    }
    return response.status === 204 ? undefined : response.json();
}

const backupFormat = 'textsimengine-project';
const newScene = title => ({ id: crypto.randomUUID(), title, text: '', format: 'text', audio: '', effects: [], choices: [] });

export function starterStory(name) {
    const start = newScene('At the gate');
    const key = newScene('You have the key');
    const noKey = newScene('You left the key');
    const door = newScene('Beyond the door');
    const end = newScene('The road home');
    const link = (label, target, when = []) => ({ id: crypto.randomUUID(), label, target: target.id, kind: 'choice', when, hiddenWhen: [] });
    start.text = 'A brass key lies beside the locked gate.';
    key.text = 'The key fits the lock.';
    noKey.text = 'The gate stays shut.';
    door.text = 'You step into the quiet garden.';
    end.text = 'You turn back toward home.';
    start.choices = [link('Pick up the key', key), link('Leave the key', noKey)];
    key.effects = [{ variable: 'hasKey', operation: 'set', value: true }];
    for (const scene of [key, noKey]) {
        scene.choices = [link('Unlock the door', door, [{ variable: 'hasKey', operator: '=', value: true }]), link('Go home', end)];
    }
    return { version: 1, name, start: start.id, scenes: [start, key, noKey, door, end] };
}

export async function readProjectBackup(file) {
    let data;
    try {
        data = JSON.parse(await file.text());
    } catch (error) {
        if (error instanceof SyntaxError) throw new Error('The backup file could not be read as JSON.');
        throw error;
    }
    if (data?.format !== backupFormat || typeof data.alias !== 'string' || data.story?.version !== 1 || typeof data.story.name !== 'string') {
        throw new Error('Choose a version 1 TextSimEngine project backup.');
    }
    const alias = data.alias.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/^[^a-zA-Z0-9]+/, '').slice(0, 75) || 'story';
    return { alias: alias + '-copy', name: data.story.name, story: data.story };
}

function downloadBackup(alias, story) {
    const blob = new Blob([JSON.stringify({ format: backupFormat, alias, story }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = alias.replace(/[^a-zA-Z0-9_-]/g, '_') + '.textsim.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function unreachableScenes(story) {
    const byId = new Map(story.scenes.map(scene => [scene.id, scene]));
    const seen = new Set();
    const pending = [story.start];
    while (pending.length) {
        const id = pending.pop();
        if (seen.has(id)) continue;
        seen.add(id);
        for (const link of byId.get(id)?.choices ?? []) if (!link.concealed) pending.push(link.target);
    }
    return new Set(story.scenes.filter(scene => !seen.has(scene.id)).map(scene => scene.id));
}

export default function Studio({ initialProject, onSignOut, onLibrary }) {
    const { preference } = useTheme();
    const [project, setProject] = useState(initialProject);
    const [story, setStory] = useState(initialProject.story);
    const [sceneId, setSceneId] = useState(initialProject.story.start);
    const [search, setSearch] = useState('');
    const [history, setHistory] = useState({ past: [], future: [] });
    const [preview, setPreview] = useState('');
    const [choosePlayLocation, setChoosePlayLocation] = useState(false);
    const [status, setStatus] = useState('Opened revision ' + initialProject.revision + '.');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const sceneTitle = useRef(null);
    const dirty = story !== project.story;

    async function task(action) {
        setBusy(true);
        setError('');
        try { await action(); } catch (failure) {
            setError(failure instanceof TypeError ? 'Could not reach the Studio API. Try again.' : failure.message);
        } finally { setBusy(false); }
    }

    useEffect(() => {
        if (!dirty) return;
        const warn = event => { event.preventDefault(); event.returnValue = ''; };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);

    function revise(next) {
        if (project.readOnly) return;
        setHistory({ past: [...history.past.slice(-99), story], future: [] });
        setStory(next);
        setPreview('');
        setError('');
    }

    function undo() {
        setStory(history.past[history.past.length - 1]);
        setHistory({ past: history.past.slice(0, -1), future: [story, ...history.future] });
        setPreview('');
    }

    function redo() {
        setStory(history.future[0]);
        setHistory({ past: [...history.past, story], future: history.future.slice(1) });
        setPreview('');
    }

    function save() {
        task(async () => {
            const path = '/project?game=' + encodeURIComponent(project.alias);
            const next = await request(path, 'PUT', { story, revision: project.revision });
            setProject(next);
            setStory(next.story);
            setStatus('Saved revision ' + next.revision + '.');
        });
    }

    function play(start) {
        setChoosePlayLocation(false);
        setError('');
        try {
            setPreview(playerStory(story, start));
        } catch (failure) {
            setError(failure.message);
        }
    }

    function playInNewTab(draft, start) {
        setChoosePlayLocation(false);
        setError('');
        try {
            const html = renderPlayerDocument(playerStory(draft, start), runtimeSource, { debug: true, theme: preference });
            const tab = window.open('', '_blank');
            if (!tab) throw new Error('The browser blocked the playtest tab. Allow pop-ups for this editor and try again.');
            tab.opener = null;
            const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
            tab.location.replace(url);
            const timer = window.setInterval(() => {
                if (!tab.closed) return;
                URL.revokeObjectURL(url);
                window.clearInterval(timer);
            }, 1000);
        } catch (failure) {
            setError(failure.message);
        }
    }

    const scene = story.scenes.find(item => item.id === sceneId) ?? story.scenes.find(item => item.id === story.start);

    function addScene(source) {
        const added = source ? { ...source, id: crypto.randomUUID(), title: sceneName(source) + ' copy',
            choices: source.choices.map(choice => ({ ...choice, id: crypto.randomUUID() })) } : newScene('Untitled scene');
        delete added.legacyPage;
        for (const choice of added.choices) if (choice.target === source?.id) choice.target = added.id;
        revise({ ...story, scenes: [...story.scenes, added] });
        setSceneId(added.id);
        requestAnimationFrame(() => sceneTitle.current?.querySelector('input')?.focus());
    }

    function deleteScene() {
        const inputs = story.scenes.filter(item => item.id !== scene.id).flatMap(item => item.choices.filter(choice => choice.target === scene.id));
        const message = 'Delete “' + sceneName(scene) + '”' + (inputs.length ? ' and remove ' + inputs.length + ' incoming link(s)' : '') + '?';
        if (!window.confirm(message)) return;
        const scenes = story.scenes.filter(item => item.id !== scene.id).map(item =>
            ({ ...item, choices: item.choices.filter(choice => choice.target !== scene.id) }));
        const start = story.start === scene.id ? scenes[0].id : story.start;
        revise({ ...story, scenes, start });
        setSceneId(start);
    }

    const unreachable = unreachableScenes(story);
    const canDownload = !dirty && !busy && !project.readOnly;
    useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, []);

    return <main className="studio">
        <header className="studio-header">
            <img className="studio-brand" src={logo} alt="TextSimEngine" />
            <div className="studio-row">
                <a href="/about/engine#help" target="_blank" rel="noreferrer">Help</a>
                <ThemeSelect />
                <button disabled={busy} onClick={() => { if (!dirty || window.confirm('Discard unsaved edits and return to projects?')) onLibrary(); }}>Projects</button>
                {onSignOut && <button type="button" disabled={busy} onClick={() => {
                    if (!dirty || window.confirm('Discard unsaved edits and sign out?')) task(onSignOut);
                }}>Sign out</button>}
            </div>
        </header>
        {error && <p className="studio-error" role="alert">{error}</p>}
        <p role="status" className="studio-status">{busy ? 'Working…' : dirty ? 'Unsaved changes' : status}</p>

        <div className="studio-toolbar">
            <label>Project name <input disabled={busy || project.readOnly} value={story.name}
                onChange={event => revise({ ...story, name: event.target.value })} /></label>
            <div className="studio-row">
                <button type="button" disabled={busy || !history.past.length} onClick={undo}>Undo</button>
                <button type="button" disabled={busy || !history.future.length} onClick={redo}>Redo</button>
                <button type="button" disabled={busy} onClick={() => setChoosePlayLocation(true)}>Play from start</button>
                <button type="button" disabled={busy} onClick={() => downloadBackup(project.alias, story)}>Back up project</button>
                <button type="button" disabled={!canDownload} title={dirty ? 'Save changes before downloading HTML' : undefined}
                    onClick={() => {
                        const params = new URLSearchParams({ game: project.alias, revision: project.revision });
                        window.location.assign('/studio/project/playable?' + params);
                    }}>Download HTML</button>
                <button type="button" className="studio-primary" disabled={busy || !dirty} onClick={save}>Save</button>
            </div>
            {story.scenes.some(item => item.audio) && <p className="studio-hint">Audio URLs need a network connection during playback.</p>}
        </div>

        <StoryMap key={project.alias} story={story} scene={scene} openScene={setSceneId}
            addScene={() => addScene()} disabled={busy || project.readOnly} />
        <div className="studio-workspace">
            <aside className="studio-card studio-outline">
                <h2>Scenes</h2>
                <label>Find a scene <input type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
                <nav aria-label="Scene outline">{story.scenes.filter(item =>
                    (item.title + '\n' + item.text).toLowerCase().includes(search.toLowerCase())).map(item =>
                    <button type="button" key={item.id} aria-current={scene.id === item.id ? 'true' : undefined}
                        onClick={() => setSceneId(item.id)}>
                        <strong>{sceneName(item)}</strong>
                        {item.id === story.start && <small>Start</small>}
                        {unreachable.has(item.id) && <small>Unlinked</small>}
                    </button>)}</nav>
            </aside>
            <div className="studio-edit">
                {preview && <Playtest preview={preview} busy={busy}
                    onNewTab={() => playInNewTab(preview.story, preview.start)} onClose={() => setPreview('')} />}
                <SceneLinks story={story} scene={scene} openScene={setSceneId} />
                <div className="studio-row">
                    <button type="button" disabled={busy} onClick={() => play(scene.id)}>Play this scene</button>
                </div>
                {story.legacy?.warnings?.length > 0 && <details className="studio-notice">
                    <summary>Legacy migration notes ({story.legacy.warnings.length})</summary>
                    <ul>{story.legacy.warnings.map((warning, index) => <li key={index}>{warning.code}{warning.page ? ' · Page ' + warning.page : ''}{warning.rowId ? ' · Row ' + warning.rowId : ''}</li>)}</ul>
                </details>}
                <fieldset disabled={busy || project.readOnly} className="studio-scene-fields" ref={sceneTitle}>
                    <SceneEditor story={story} scene={scene} update={changes => revise({ ...story,
                        scenes: story.scenes.map(item => item.id === scene.id ? { ...item, ...changes } : item) })}
                        makeStart={() => revise({ ...story, start: scene.id })}
                        duplicate={() => addScene(scene)} remove={deleteScene} />
                </fieldset>
            </div>
        </div>
        <PlaytestDialog open={choosePlayLocation} onClose={() => setChoosePlayLocation(false)}
            onInline={() => play()} onNewTab={() => playInNewTab(story)} />
    </main>;
}
