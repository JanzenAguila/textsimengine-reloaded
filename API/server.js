const express = require('express');
const session = require('express-session');
const path = require('node:path');
const cors = require('cors');

const app = express();
const mode = process.env.APP_MODE || 'studio';
const port = Number(process.env.PORT || process.env.port || 3001);
const exportsRoot = path.resolve(process.env.EXPORTS_DIR || path.join(__dirname, 'exportedGames'));
const loopback = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
if (!['studio', 'legacy', 'playback'].includes(mode)) throw new Error('Invalid APP_MODE');

app.use('/exports', express.static(exportsRoot));
if (mode !== 'playback') {
    const localOrigin = origin => {
        try { return loopback.has(new URL(origin).hostname); } catch { return false; }
    };
    app.use((req, res, next) => {
        const origin = req.get('Origin');
        if (!loopback.has(req.hostname) || (origin && !localOrigin(origin))) return res.sendStatus(403);
        next();
    });
    app.use(cors({ origin: (origin, done) => done(null, Boolean(origin && localOrigin(origin))) }));
    app.use(express.json({ limit: '8mb' }));
}

let ready = Promise.resolve();
if (mode === 'studio') {
    const store = require('./models/studioStore');
    ready = store.setup();
    app.use('/studio', require('./routes/studioRouter'));
} else if (mode === 'legacy') {
    if (!process.env.SESSION_SECRET) throw new Error('Missing environment variable SESSION_SECRET');
    app.use(session({ secret: process.env.SESSION_SECRET, resave: false, saveUninitialized: false }));
    app.use('/game', require('./routes/gameRouter'));
    app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'views/create_game.html')));
}

ready.then(() => {
    if (mode === 'playback') app.listen(port);
    else app.listen(port, '127.0.0.1');
}).catch(error => {
    console.error('Could not start the studio:', error.code || error.message);
    process.exit(1);
});
