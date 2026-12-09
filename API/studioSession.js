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

    const handle = fn => (req,res,next) => Promise.resolve().then(() => fn(req,res,next)).catch(next);
    const payload = user => ({user: user ? {username:user.username, verified:Boolean(user.verified_at)} : null});
    router.use(['/session','/register','/forgot','/verify','/reset','/resend'], express.json({limit:'4kb'}));
    router.use(handle(async (req,res,next) => {
        if (req.session.expiresAt > Date.now()) {
            const user = await store.getUser(req.session.userId);
            if (user && user.session_version === req.session.version) res.locals.user = user;
        }
        next();
    }));
    router.get('/session',(req,res) => res.json(payload(res.locals.user)));
    for (const route of ['session','register']) {
        router.post('/'+route,handle(async (req,res,next) => {
            const signup = route === 'register';
            const user = await store[signup ? 'register' : 'login'](req.body || {});
            if (!user) return res.status(401).json({error:'Incorrect username or password.'});
            let deliveryError;
            if (signup) {
                try { await store.sendLink(user.id,'verify'); }
                catch { deliveryError = 'Account created. Email delivery failed. Use Resend verification to retry.'; }
            }
            req.session.regenerate(err => {
                if (err) return next(err);
                req.session.userId=user.id;
                req.session.version=user.session_version;
                req.session.expiresAt=Date.now()+sessionLifetime;
                res.status(signup ? 201 : 200).json({...payload(user),deliveryError});
            });
        }));
    }
    router.post('/forgot',handle(async (req,res) => {
        try { await store.requestReset(req.body?.email); }
        catch (error) { console.error('Reset delivery failed:',error.code || error.name); }
        res.sendStatus(204);
    }));
    for (const purpose of ['reset','verify']) {
        router.post('/'+purpose,handle(async (req,res) => {
            await store.consume(purpose,req.body?.token,req.body?.password);
            res.sendStatus(204);
        }));
    }
    router.delete('/session', (req, res, next) => {
        req.session.destroy(error => {
            if (error) return next(error);
            res.clearCookie(cookieName, cookieOptions).sendStatus(204);
        });
    });
    router.use((req,res,next) => res.locals.user ? next() : res.status(401).json({error:'Log in to Studio.'}));
    router.post('/resend',handle(async (_req,res) => {
        await store.sendLink(res.locals.user.id,'verify');
        res.sendStatus(204);
    }));
    router.use((error, _req, res, _next) => {
        const status = error.status ?? 500;
        if (status >= 500) console.error('Studio login failed:', error.code || error.name);
        res.status(status).json({ error: status === 500 ? 'Studio could not access the account database.' : error.message });
    });
    return router;
};
