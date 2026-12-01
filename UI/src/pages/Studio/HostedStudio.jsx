import React, { useEffect, useRef, useState } from 'react';
import { AiFillEye, AiFillEyeInvisible } from 'react-icons/ai';
import logo from '../../Assets/InitLogo.png';
import { ThemeSelect } from '../../theme';
import Studio, { readProjectBackup, request, starterStory } from './Studio';
import '../../style.css';

const recentKey = 'textsimengine.recent-games';
const recentLimit = 8;

function readRecents() {
    try {
        const saved = JSON.parse(localStorage.getItem(recentKey));
        return Array.isArray(saved) ? saved.filter(alias => typeof alias === 'string').slice(0, recentLimit) : [];
    } catch {
        return [];
    }
}

function CredentialField({ label, type = 'text', inputRef, ...props }) {
    const [revealed, setRevealed] = useState(false);
    return <div className="game-credential">
        <label className="inp">
            <input {...props} ref={inputRef} type={revealed ? 'text' : type} placeholder=" " required />
            <span className="label">{label}</span>
            <span className="focus-bg" />
        </label>
        {type === 'password' && <button type="button" className="eye" onClick={() => setRevealed(!revealed)}
            aria-label={revealed ? 'Hide password' : 'Show password'}>
            {revealed ? <AiFillEyeInvisible /> : <AiFillEye />}
        </button>}
    </div>;
}

export default function HostedStudio() {
    const [project, setProject] = useState(null);
    const [checking, setChecking] = useState(true);
    const [checkError, setCheckError] = useState('');
    const [busyForm, setBusyForm] = useState('');
    const [loginError, setLoginError] = useState('');
    const [createError, setCreateError] = useState('');
    const [loginAlias, setLoginAlias] = useState('');
    const [newAlias, setNewAlias] = useState('');
    const [name, setName] = useState('');
    const [backup, setBackup] = useState(null);
    const [recents, setRecents] = useState(readRecents);
    const passwordInput = useRef(null);

    async function openGame(alias) {
        const opened = await request('/project?game=' + encodeURIComponent(alias));
        const next = [opened.alias, ...readRecents().filter(item => item !== opened.alias)].slice(0, recentLimit);
        try { localStorage.setItem(recentKey, JSON.stringify(next)); } catch {}
        setRecents(next);
        setProject(opened);
    }

    async function checkSession() {
        setChecking(true);
        setCheckError('');
        try {
            const { alias } = await request('/session');
            if (alias !== null) await openGame(alias);
        } catch (failure) {
            setCheckError(failure instanceof TypeError ? 'Could not reach Studio. Try again.' : failure.message);
        } finally {
            setChecking(false);
        }
    }

    useEffect(() => { checkSession(); }, []);

    async function submit(event, creating) {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const password = fields.get('password');
        const setError = creating ? setCreateError : setLoginError;
        setBusyForm(creating ? 'create' : 'login');
        setError('');
        try {
            const game = creating
                ? await request('/register', 'POST', {
                    alias: newAlias.trim(),
                    name: name.trim(),
                    password,
                    story: backup?.story ?? (fields.has('example') ? starterStory(name.trim()) : undefined)
                })
                : await request('/session', 'POST', { alias: loginAlias, password });
            await openGame(game.alias);
            setLoginAlias('');
            setNewAlias('');
            setName('');
            setBackup(null);
            setLoginError('');
            setCreateError('');
        } catch (failure) {
            setError(failure instanceof TypeError ? 'Could not reach Studio. Try again.' : failure.message);
        } finally {
            setBusyForm('');
        }
    }

    async function importBackup(event) {
        const file = event.target.files[0];
        event.target.value = '';
        if (!file) return;
        setCreateError('');
        try {
            const data = await readProjectBackup(file);
            setBackup(data);
            setNewAlias(data.alias);
            setName(data.name);
        } catch (failure) {
            setCreateError(failure.message);
        }
    }

    async function signOut() {
        await request('/session', 'DELETE');
        setProject(null);
        setRecents(readRecents());
    }

    if (project) return <Studio key={project.alias} initialProject={project} onSignOut={signOut} />;

    return <main className="start hosted-entry">
        <div className="legacy-start-theme"><ThemeSelect /></div>
        <div className="startItems hosted-entry-content">
            <img className="hosted-entry-logo" src={logo} alt="TextSimEngine" />
            {checking ? <p role="status">Checking your game session…</p> : <>
                {checkError && <p role="alert">{checkError} <button type="button" onClick={checkSession}>Try again</button></p>}
                <div className="hosted-entry-forms">
                    <section>
                        <h1>Create a new game</h1>
                        <form method="post" onSubmit={event => submit(event, true)}>
                            <CredentialField label="Alias" name="alias" value={newAlias} onChange={event => setNewAlias(event.target.value)}
                                autoComplete="username" maxLength={80} />
                            {backup ? <p>{backup.name}</p> : <CredentialField label="Name" name="name" value={name}
                                onChange={event => setName(event.target.value)} autoComplete="off" />}
                            <CredentialField label="Password" name="password" type="password" autoComplete="new-password" />
                            {backup ? <button type="button" onClick={() => setBackup(null)}>Remove backup</button> :
                                <label><input type="checkbox" name="example" /> Start with the key-and-door example</label>}
                            {createError && <p role="alert">{createError}</p>}
                            <button className="btn btn-sm animated-button thar-one" disabled={Boolean(busyForm)}>
                                {busyForm === 'create' ? 'Creating…' : backup ? 'Restore game' : 'Create game'}
                            </button>
                            <label className="hosted-import">Import backup <input type="file" accept=".json,application/json"
                                disabled={Boolean(busyForm)} onChange={importBackup} /></label>
                        </form>
                    </section>
                    <section>
                        <h1>Log in to an existing game</h1>
                        <form method="post" onSubmit={event => submit(event, false)}>
                            <CredentialField label="Alias" name="alias" value={loginAlias}
                                onChange={event => setLoginAlias(event.target.value)} autoComplete="username" maxLength={255} />
                            <CredentialField label="Password" name="password" type="password"
                                inputRef={passwordInput} autoComplete="current-password" />
                            {loginError && <p role="alert">{loginError}</p>}
                            <button className="btn btn-sm animated-button thar-one" disabled={Boolean(busyForm)}>
                                {busyForm === 'login' ? 'Logging in…' : 'Log in'}
                            </button>
                        </form>
                        {recents.length > 0 && <section className="hosted-recents">
                            <h2>Recent games</h2>
                            <ul>{recents.map(alias => <li key={alias}>
                                <button type="button" disabled={Boolean(busyForm)} onClick={() => {
                                    setLoginAlias(alias);
                                    passwordInput.current.value = '';
                                    passwordInput.current.focus();
                                    setLoginError('');
                                }}>{alias}</button>
                            </li>)}</ul>
                        </section>}
                    </section>
                </div>
            </>}
        </div>
        <footer><a href="/about/engine">About TextSimEngine</a></footer>
    </main>;
}
