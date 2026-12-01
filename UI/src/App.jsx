import React, { lazy, Suspense } from 'react';
import logo from './Assets/InitLogo.png';
import { Route, Switch } from 'react-router-dom';
import Studio from './pages/Studio/Studio';
import HostedStudio from './pages/Studio/HostedStudio';
import NotFound from './pages/NotFound/NotFound';
import Embed from './pages/Embed/Embed';
import About from './pages/About/About';
import { ThemeSelect } from './theme';

const LegacyApp = lazy(() => import('./LegacyApp'));

export default function App() {
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
    if (local && import.meta.env.VITE_EDITOR_MODE === 'legacy') {
        return <Suspense fallback={<p>Loading editor…</p>}><LegacyApp /></Suspense>;
    }
    return (
        <Switch>
            <Route exact path="/about/engine"><About /></Route>
            <Route exact path="/:id"><Embed /></Route>
            <Route exact path="/">
                {import.meta.env.VITE_EDITOR_MODE === 'hosted-studio' ? <HostedStudio /> : local ? <Studio /> : <main className="studio-public">
                    <img src={logo} alt="TextSimEngine" />
                    <a href="/about/engine">About TextSimEngine</a>
                    <ThemeSelect />
                </main>}
            </Route>
            <Route component={NotFound} />
        </Switch>
    );
}
