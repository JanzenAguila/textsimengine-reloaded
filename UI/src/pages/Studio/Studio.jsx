
import React, { useEffect, useRef, useState } from 'react';
import logo from '../../Assets/InitLogo.png';
import StoryMap from './StoryMap';
import Playtest, { PlaytestDialog } from './Playtest';
import { renderPlayerDocument } from '../../../../API/player/document.mjs';
import runtimeSource from '../../../../API/player/runtime.mjs?raw';
import { playerStory } from '../../../../API/player/story-data.mjs';
import { SERVER } from '../../config';
import SceneEditor, { SceneLinks, sceneName } from './SceneEditor';
import './studio.css';
import { ThemeSelect, useTheme } from '../../theme';

export async function request(path, method = 'GET', data) {
    const response = await fetch(SERVER + '/studio' + path, {
        method,
        ...(data === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
    });
    if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || 'The studio request failed (' + response.status + ').');
    }
    return response.status === 204 ? undefined : response.json();
}

const projectPath = alias => '/projects/' + encodeURIComponent(alias);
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

export default function Studio({ initialProject, onSignOut }) {
    const { preference } = useTheme();
    const hosted = Boolean(initialProject);
    const [library, setLibrary] = useState({ projects: [], pendingMigration: [] });
    const [project, setProject] = useState(initialProject ?? null);
    const [story, setStory] = useState(initialProject?.story ?? null);
    const [sceneId, setSceneId] = useState(initialProject?.story.start ?? null);
    const [search, setSearch] = useState('');
    const [history, setHistory] = useState({ past: [], future: [] });
    const [preview, setPreview] = useState('');
    const [choosePlayLocation, setChoosePlayLocation] = useState(false);
    const [status, setStatus] = useState(hosted ? 'Opened revision ' + initialProject.revision + '.' : '');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(!hosted);
    const [showLibrary, setShowLibrary] = useState(!hosted);
    const [form, setForm] = useState(null);
    const fileInput = useRef(null);
    const sceneTitle = useRef(null);
    const dirty = Boolean(project && story !== project.story);

    async function task(action) {
        setBusy(true);
        setError('');
        try { await action(); } catch (failure) {
            setError(failure instanceof TypeError ? 'Could not reach the Studio API. Try again.' : failure.message);
        } finally { setBusy(false); }
    }

    useEffect(() => {
        if (!hosted) task(async () => setLibrary(await request('/projects')));
    }, [hosted]);

    useEffect(() => {
        if (!dirty) return;
        const warn = event => { event.preventDefault(); event.returnValue = ''; };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);

    function useProject(next) {
        setProject(next);
        setStory(next.story);
        setSceneId(next.story.start);
        setShowLibrary(false);
        setHistory({ past: [], future: [] });
        setSearch('');
        setPreview('');
        setForm(null);
        setStatus('Opened revision ' + next.revision + '.');
    }

    function revise(next) {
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

    function open(alias) {
        if (dirty && !window.confirm('Discard unsaved edits and open this project?')) return;
        task(async () => useProject(await request(projectPath(alias))));
    }

    async function readBackup(event) {
        const file = event.target.files[0];
        event.target.value = '';
        if (!file) return;
        try {
            setForm(await readProjectBackup(file));
            setError('');
        } catch (failure) {
            setError(failure.message);
        }
    }

    function create(event) {
        event.preventDefault();
        if (dirty && !window.confirm('Discard unsaved edits and open the new project?')) return;
        task(async () => {
            const document = form.story ?? (form.example ? starterStory(form.name.trim()) : undefined);
            const next = await request('/projects', 'POST', { alias: form.alias.trim(), name: form.name.trim(), story: document });
            useProject(next);
            setLibrary(await request('/projects'));
        });
    }

    function save() {
        task(async () => {
            const path = hosted ? '/project?game=' + encodeURIComponent(project.alias) : projectPath(project.alias);
            const next = await request(path, 'PUT', { story, revision: project.revision });
            setProject(next);
            setStory(next.story);
            setLibrary(old => ({ ...old, projects: old.projects.map(item =>
                item.alias === next.alias ? { alias: next.alias, name: next.story.name, revision: next.revision } : item) }));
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

    const scene = story?.scenes.find(item => item.id === sceneId) ?? story?.scenes.find(item => item.id === story.start);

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

    const unreachable = story ? unreachableScenes(story) : new Set();
    const canDownload = project && !dirty && !busy;
    const inLibrary = showLibrary || !story;
    useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [inLibrary]);

    return <main className={inLibrary ? "studio studio-home" : "studio"}>
        <header className="studio-header">
            {!inLibrary && <img className="studio-brand" src={logo} alt="TextSimEngine" />}
            <div className="studio-row">
                {!hosted && project && <button type="button" onClick={() => setShowLibrary(!showLibrary)} disabled={busy}>
                    {inLibrary ? 'Return to editor' : 'Project library'}
                </button>}
                <a href="/about/engine#help" target="_blank" rel="noreferrer">Help</a>
                <ThemeSelect />
                {onSignOut && <button type="button" disabled={busy} onClick={() => {
                    if (!dirty || window.confirm('Discard unsaved edits and sign out?')) task(onSignOut);
                }}>Sign out</button>}
            </div>
        </header>
        {error && <p className="studio-error" role="alert">{error}</p>}
        <p role="status" className="studio-status">{busy ? 'Working…' : dirty ? 'Unsaved changes' : status}</p>

        {inLibrary ? <section className="studio-library">
            <img className="studio-home-logo" src={logo} alt="TextSimEngine" />
            <div className="studio-row studio-between">
                <h1>Project library</h1>
                <div className="studio-row">
                    <button type="button" className="studio-primary" disabled={busy} onClick={() => setForm({ alias: '', name: '' })}>New project</button>
                    <button type="button" disabled={busy} onClick={() => fileInput.current.click()}>Import backup</button>
                    <input type="file" accept=".json,application/json" hidden ref={fileInput} onChange={readBackup} />
                </div>
            </div>
            {form && <form className="studio-card studio-library-form" onSubmit={create}>
                <h2>{form.story ? 'Restore project' : 'New project'}</h2>
                {form.story ? <p>{form.name}</p> : <label>Project name <input required autoFocus value={form.name}
                    onChange={event => setForm({ ...form, name: event.target.value })} /></label>}
                <label>Project alias <input required pattern="[A-Za-z0-9][A-Za-z0-9_\-]{0,79}" value={form.alias}
                    onChange={event => setForm({ ...form, alias: event.target.value })} /></label>
                {!form.story && <label className="studio-check"><input type="checkbox" checked={Boolean(form.example)}
                    onChange={event => setForm({ ...form, example: event.target.checked })} /> Start with the key-and-door example</label>}
                <div className="studio-row"><button className="studio-primary" disabled={busy}>{form.story ? 'Restore' : 'Create project'}</button>
                    <button type="button" disabled={busy} onClick={() => setForm(null)}>Cancel</button></div>
            </form>}
            {library.pendingMigration.length > 0 && <p className="studio-notice">{library.pendingMigration.length} legacy project(s) await migration. Run <code>npm --prefix API run migrate:stories</code> from the repository after backing up the source database.</p>}
            <div className="studio-projects">
                {library.projects.map(item => <div className="studio-card studio-project" key={item.alias}>
                    <div><h2>{item.name}</h2><p>{item.alias} · Revision {item.revision}</p></div>
                    <div className="studio-row">
                        <button type="button" disabled={busy} aria-label={'Open ' + item.name} onClick={() => open(item.alias)}>Open</button>
                        <button type="button" disabled={busy} onClick={() => task(async () => {
                            const source = await request(projectPath(item.alias));
                            const alias = item.alias.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/^[^a-zA-Z0-9]+/, '').slice(0, 75) || 'story';
                            setForm({ alias: alias + '-copy', name: source.story.name, story: source.story });
                        })}>Duplicate</button>
                    </div>
                </div>)}
                {!library.projects.length && !busy && !error && <p className="studio-muted">Your projects will appear here.</p>}
            </div>
            <button type="button" disabled={busy} onClick={() => task(async () => setLibrary(await request('/projects')))}>Refresh projects</button>
            <footer><a href="/about/engine">About TextSimEngine</a><span>Janzen Christian Aguila</span></footer>
        </section> : <>
            <div className="studio-toolbar">
                <label>Project name <input disabled={busy} value={story.name}
                    onChange={event => revise({ ...story, name: event.target.value })} /></label>
                <div className="studio-row">
                    <button type="button" disabled={busy || !history.past.length} onClick={undo}>Undo</button>
                    <button type="button" disabled={busy || !history.future.length} onClick={redo}>Redo</button>
                    <button type="button" disabled={busy} onClick={() => setChoosePlayLocation(true)}>Play from start</button>
                    <button type="button" disabled={busy} onClick={() => downloadBackup(project.alias, story)}>Back up project</button>
                    <button type="button" disabled={!canDownload} title={dirty ? 'Save changes before downloading HTML' : undefined}
                        onClick={() => {
                            const route = hosted ? '/project' : projectPath(project.alias);
                            const params = new URLSearchParams({ revision: project.revision });
                            if (hosted) params.set('game', project.alias);
                            window.location.assign(SERVER + '/studio' + route + '/playable?' + params);
                        }}>Download HTML</button>
                    <button type="button" className="studio-primary" disabled={busy || !dirty} onClick={save}>Save</button>
                </div>
                {story.scenes.some(item => item.audio) && <p className="studio-hint">Audio URLs need a network connection during playback.</p>}
            </div>

            <StoryMap key={project.alias} story={story} scene={scene} openScene={setSceneId}
                addScene={() => addScene()} disabled={busy} />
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
                    <fieldset disabled={busy} className="studio-scene-fields" ref={sceneTitle}>
                        <SceneEditor story={story} scene={scene} update={changes => revise({ ...story,
                            scenes: story.scenes.map(item => item.id === scene.id ? { ...item, ...changes } : item) })}
                            makeStart={() => revise({ ...story, start: scene.id })}
                            duplicate={() => addScene(scene)} remove={deleteScene} />
                    </fieldset>
                </div>
            </div>
        </>}
        <PlaytestDialog open={choosePlayLocation} onClose={() => setChoosePlayLocation(false)}
            onInline={() => play()} onNewTab={() => playInNewTab(story)} />
    </main>;
}
