const { randomBytes } = require('node:crypto');
const express = require('express');
const session = require('express-session');

const sessionLifetime = 12 * 60 * 60 * 1000;
module.exports = function studioSession(store, { hosted }) {
    const router = express.Router();
    const cookieName = hosted ? '__Host-textsim-studio' : 'textsim-studio-local';
    const cookieOptions = { httpOnly: true, secure: hosted, sameSite: 'strict', path: '/' };
    const protocol = hosted ? 'https' : 'http';

    router.use((req, res, next) => {
        res.set('Cache-Control', 'no-store');
        const origin = req.get('Origin');
        if (origin && origin !== `${protocol}://${req.get('Host')}`) return res.sendStatus(403);
        next();
    });
    router.use(session({
        name: cookieName,
        secret: randomBytes(32).toString('hex'),
        resave: false,
        saveUninitialized: false,
        proxy: hosted,
        cookie: { ...cookieOptions, maxAge: sessionLifetime }
    }));

    const sessionAlias = req => req.session.expiresAt > Date.now() ? req.session.alias : null;

    function startSession(req, res, next, alias, status) {
        req.session.regenerate(error => {
            if (error) return next(error);
            req.session.alias = alias;
            req.session.expiresAt = Date.now() + sessionLifetime;
            res.status(status).json({ alias });
        });
    }

    router.get('/session', (req, res) => res.json({ alias: sessionAlias(req) }));
    router.post('/session', express.json({ limit: '4kb' }), async (req, res, next) => {
        const { alias, password } = req.body ?? {};
        if (typeof alias !== 'string' || !alias || alias.length > 255 || typeof password !== 'string' || !password) {
            return res.status(400).json({ error: 'Enter your game alias and password.' });
        }
        try {
            const canonicalAlias = await store.authenticate(alias, password);
            if (canonicalAlias === null) return res.status(401).json({ error: 'Incorrect game alias or password.' });
            startSession(req, res, next, canonicalAlias, 200);
        } catch (error) {
            next(error);
        }
    });
    router.post('/register', express.json({ limit: '8mb' }), async (req, res, next) => {
        const { alias, name, password, story } = req.body ?? {};
        if (typeof password !== 'string' || !password.trim() || Buffer.byteLength(password) > 72) {
            return res.status(400).json({ error: 'Enter a password of up to 72 bytes for your game.' });
        }
        try {
            const project = await store.create({ alias, name, story, password });
            startSession(req, res, next, project.alias, 201);
        } catch (error) {
            next(error);
        }
    });
    router.delete('/session', (req, res, next) => {
        req.session.destroy(error => {
            if (error) return next(error);
            res.clearCookie(cookieName, cookieOptions).sendStatus(204);
        });
    });
    router.use((req, res, next) => {
        const alias = sessionAlias(req);
        if (alias === null) return res.status(401).json({ error: 'Log in with your game alias and password.' });
        res.locals.studioAlias = alias;
        next();
    });
    router.use((error, _req, res, _next) => {
        const status = error.status ?? 500;
        if (status >= 500) console.error('Studio login failed:', error.code || error.name);
        res.status(status).json({ error: status >= 500 ? 'Studio could not open your game. Try again.' : error.message });
    });
    return router;
};
