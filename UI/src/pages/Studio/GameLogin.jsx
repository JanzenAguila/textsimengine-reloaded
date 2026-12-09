import React, { useState, useEffect } from 'react';
import logo from '../../Assets/InitLogo.png';
import { ThemeSelect } from '../../theme';
import Studio, { readProjectBackup, request, starterStory } from './Studio';

const tutorial = () => request('/tutorial');
const directory = user => user?.verified ? request('/projects') : Promise.resolve([]);
const memberPath = (op, alias) => '/project/' + op + '?game=' + encodeURIComponent(alias);

export default function GameLogin() {
    const [user, setUser] = useState(null);
    const [projects, setProjects] = useState([]);
    const [project, setProject] = useState(null);
    const [sharing, setSharing] = useState('');
    const [members, setMembers] = useState([]);
    const [mode, setMode] = useState('login');
    const [link, setLink] = useState(() => new URLSearchParams(location.hash.slice(1)));
    const [backup, setBackup] = useState(null);
    const [busy, setBusy] = useState(true);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    async function task(fn) {
        setBusy(true); setError(''); setNotice('');
        try { await fn(); } catch (e) { setError(e.message); } finally { setBusy(false); }
    }
    async function refresh() {
        const {user: current} = await request('/session');
        setUser(current);
        setProjects(await directory(current));
    }
    useEffect(() => {
        if (link.has('verify') || link.has('reset')) history.replaceState(null,'',location.pathname);
        task(refresh);
    }, []);
    function form(fn) {
        return event => {
            event.preventDefault();
            const fields = Object.fromEntries(new FormData(event.currentTarget));
            task(() => fn(fields));
        };
    }
    async function signOut() {
        await request('/session','DELETE');
        setUser(null); setProject(null); setProjects([]); setSharing(''); setBackup(null); setMode('login');
    }
    async function showMembers(alias) {
        setMembers(await request(memberPath('members',alias)));
        setSharing(alias);
    }
    async function copyTutorial() {
        const sample = await tutorial();
        setBackup({alias:'tutorial-copy',name:sample.story.name,story:sample.story});
    }
    if (project) return <Studio initialProject={project} key={project.alias} onSignOut={signOut}
        onLibrary={() => {setProject(null); task(refresh);}} />;

    return <main className="studio studio-library"><header className="studio-header">
        <img className="studio-brand" src={logo} alt="TextSimEngine" /><ThemeSelect />
        {user && <button disabled={busy} onClick={() => task(signOut)}>Sign out ({user.username})</button>}
    </header>
    {error && <p role="alert" className="studio-error">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    <fieldset disabled={busy} className="studio-card">
    {link.has('verify') || link.has('reset') ? <form method="post" onSubmit={form(async fields => {
        const purpose = link.has('verify') ? 'verify' : 'reset';
        await request('/'+purpose,'POST',{...fields,token:link.get(purpose)});
        setLink(new URLSearchParams()); await refresh();
        setNotice(purpose === 'reset' ? 'Password changed. Log in with your new password.' : 'Email verified.');
    })}>
        <h1>{link.has('verify') ? 'Verify your email' : 'Reset your password'}</h1>
        {link.has('reset') && <label>New password <input name="password" type="password" minLength="8" autoComplete="new-password" required /></label>}
        <button>Confirm</button> <button type="button" onClick={() => setLink(new URLSearchParams())}>Cancel</button>
    </form> : !user ? <>
        <h1>{ {login:'Log in to Studio',register:'Create an account',forgot:'Reset your password'}[mode] }</h1>
        <form method="post" key={mode} onSubmit={form(async fields => {
            if (mode === 'forgot') {
                await request('/forgot','POST',fields); setNotice('If your email is verified, check your inbox for a reset link.'); return;
            }
            const result = await request(mode === 'register' ? '/register' : '/session','POST',fields);
            setUser(result.user); setProjects(await directory(result.user));
            if (result.deliveryError) setError(result.deliveryError);
        })}>
        {mode !== 'forgot' && <label>Username <input name="username" autoComplete="username" required /></label>}
        {mode !== 'login' && <label>Email <input name="email" type="email" autoComplete="email" required /></label>}
        {mode !== 'forgot' && <label>Password <input name="password" type="password" minLength={mode === 'register' ? 8 : 1}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required /></label>}
        <button>{ {login:'Log in',register:'Sign up',forgot:'Send reset link'}[mode] }</button></form>
        <div className="studio-row">{Object.entries({login:'Log in',register:'Create account',forgot:'Forgot password?'}).filter(([key])=>key!==mode)
            .map(([key,label])=><button key={key} onClick={()=>{setMode(key);setError('');setNotice('');}}>{label}</button>)}</div>
    </> : <>
        <h1>Projects</h1>
        <section><h2>TextSimEngine tutorial</h2>
            <button onClick={() => task(async () => setProject(await tutorial()))}>Open read-only tutorial</button>
            {user.verified && <button onClick={() => task(copyTutorial)}>Make a copy</button>}
        </section>
        {!user.verified ? <section><p>Verify your email to create projects and collaborate.</p>
            <button onClick={() => task(async () => {await request('/resend','POST',{});setNotice('Check your inbox for a verification link.');})}>Resend verification</button>
            <button onClick={() => task(refresh)}>Check verification</button></section> : <>
        <ul>{projects.map(item => <li key={item.alias}><strong>{item.name}</strong> ({item.alias}) {item.accepted ? <>
            <button onClick={()=>task(async()=>setProject(await request('/project?game='+encodeURIComponent(item.alias))))}>Open</button>
            <button onClick={()=>task(()=>showMembers(item.alias))}>Manage owners</button></> :
            <button onClick={()=>task(async()=>{await request(memberPath('accept',item.alias),'POST',{});await refresh();})}>Accept invitation</button>}
        </li>)}</ul>
        {sharing && <section><h2>Owners of {sharing}</h2><ul>{members.map(m=><li key={m.username}>{m.username} {m.accepted ? '(owner)' : '(invited)'}
            <button onClick={()=>task(async()=>{
                if (!window.confirm('Remove '+m.username+' from this project?')) return;
                await request(memberPath('remove',sharing),'POST',{username:m.username});
                setSharing(''); await refresh();
            })}>Remove</button></li>)}</ul>
            <form method="post" onSubmit={form(async fields=>{await request(memberPath('invite',sharing),'POST',fields);await showMembers(sharing);})}>
                <label>Invite by username <input name="username" required /></label>
                <p>Accepted owners can edit the project and remove other owners, including you.</p><button>Invite co-owner</button>
            </form><button onClick={()=>setSharing('')}>Close</button></section>}
        <section><h2>{backup ? 'Create a project from a copy' : 'New project'}</h2>
        <form method="post" key={backup?.alias || 'new'} onSubmit={form(async fields=>{
            const story = backup ? {...backup.story,name:fields.name} : fields.example ? starterStory(fields.name) : undefined;
            const opened=await request('/projects','POST',{alias:fields.alias,name:fields.name,story});
            setBackup(null);setProject(opened);
        })}>
            <label>Project name <input name="name" defaultValue={backup?.name} required /></label>
            <label>Project alias <input name="alias" defaultValue={backup?.alias} required /></label>
            {!backup && <label><input type="checkbox" name="example" /> Start with the key-and-door example</label>}
            <button>Create project</button>
            {backup && <button type="button" onClick={()=>setBackup(null)}>Cancel copy</button>}
        </form><label>Import backup <input type="file" accept=".json" onChange={event=>{
            const file=event.target.files[0];event.target.value='';if(file) task(async()=>setBackup(await readProjectBackup(file)));
        }} /></label></section></>}
    </>}
    </fieldset><a href="/about/engine">About TextSimEngine</a></main>;
}
