const express = require('express');
const { playableHtml, playerStory } = require('../models/player');

const action = handler => (req, res, next) => Promise.resolve().then(() => handler(req, res)).catch(next);

module.exports = function studioRouter(store) {
    const router = express.Router();

    router.use((req, res, next) => {
        if (['POST', 'PUT'].includes(req.method) && !req.is('application/json')) {
            return res.status(415).json({ error: 'Send an application/json request.' });
        }
        next();
    });

    const requireCurrentGame = (req, res, next) => {
        if (req.query.game !== res.locals.studioAlias) {
            return res.status(404).json({ error: 'Log in again to open this game.' });
        }
        next();
    };
    router.get('/project', requireCurrentGame, action(async (_req, res) => res.json(await store.open(res.locals.studioAlias))));
    router.put('/project', requireCurrentGame, action(async (req, res) => res.json(await store.save(res.locals.studioAlias, req.body))));
    router.get('/project/playable', requireCurrentGame, action(async (req, res) => {
        const revision = req.query.revision;
        if (typeof revision !== 'string' || !/^[1-9]\d{0,9}$/.test(revision)) {
            return res.status(400).json({ error: 'Choose a saved revision to download.' });
        }
        const opened = await store.open(res.locals.studioAlias, Number(revision));
        res.attachment(opened.alias.replace(/[^a-zA-Z0-9_-]/g, '_') + '.html')
            .type('text/html').send(playableHtml(opened.story));
    }));
    router.post('/preview', action((req, res) => {
        const { story, start } = req.body;
        res.vary('Accept');
        if (req.accepts(['json', 'html']) === 'html') return res.type('html').send(playableHtml(story, start, { debug: true }));
        res.json(playerStory(story, start));
    }));

    router.use((error, _req, res, _next) => {
        const status = error.status ?? 500;
        if (status === 500) console.error('Studio request failed:', error.code || error.name);
        res.status(status).json({ error: status === 500 ? 'The studio could not access the project database.' : error.message });
    });

    return router;
};
