const express = require('express');
const session = require('express-session');
const path = require('node:path');
const cors = require('cors');

const app = express();
const mode = process.env.APP_MODE || 'studio';
const hosted = mode === 'hosted-studio';
const port = Number(process.env.PORT || process.env.port || 3001);
const exportsRoot = path.resolve(process.env.EXPORTS_DIR || path.join(__dirname, 'exportedGames'));
const loopback = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
if (!['studio', 'legacy', 'playback', 'hosted-studio'].includes(mode)) throw new Error('Invalid APP_MODE');

if (hosted) {
    app.get('/health', (_req, res) => res.sendStatus(200));
    const requireStudioLogin = require('./hostedStudio');
    app.use(requireStudioLogin(process.env.STUDIO_USER, process.env.STUDIO_PASSWORD));
} else {
    app.use('/exports', express.static(exportsRoot));
}
if (!hosted && mode !== 'playback') {
    const localOrigin = origin => {
        try { return loopback.has(new URL(origin).hostname); } catch { return false; }
    };
    app.use((req, res, next) => {
        const origin = req.get('Origin');
        if (!loopback.has(req.hostname) || (origin && !localOrigin(origin))) return res.sendStatus(403);
        next();
    });
    app.use(cors({ origin: (origin, done) => done(null, Boolean(origin && localOrigin(origin))) }));
}
if (mode !== 'playback') app.use(express.json({ limit: '8mb' }));

let ready = Promise.resolve();
if (mode === 'studio' || hosted) {
    const store = require('./models/studioStore');
    ready = store.setup({ initializeGames: hosted });
    app.use('/studio', require('./routes/studioRouter'));
} else if (mode === 'legacy') {
    if (!process.env.SESSION_SECRET) throw new Error('Missing environment variable SESSION_SECRET');
    app.use(session({ secret: process.env.SESSION_SECRET, resave: false, saveUninitialized: false }));
    app.use('/game', require('./routes/gameRouter'));
    app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'views/create_game.html')));
}
if (hosted) {
    const ui = path.join(__dirname, '../UI/dist');
    app.use('/studio', (_req, res) => res.sendStatus(404));
    app.use(express.static(ui, { cacheControl: false }));
    app.get(['/', '/about/engine'], (_req, res) => res.sendFile(path.join(ui, 'index.html'), { cacheControl: false }));
}

ready.then(() => {
    if (hosted) app.listen(port, '0.0.0.0');
    else if (mode === 'playback') app.listen(port);
    else app.listen(port, '127.0.0.1');
}).catch(error => {
    console.error('Could not start the studio:', error.code || error.message);
    process.exit(1);
});
