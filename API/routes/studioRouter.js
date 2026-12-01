
const express = require('express');
const store = require('../models/studioStore');
const { playableHtml, playerStory } = require('../models/player');

const router = express.Router();

router.use((req, res, next) => {
    if (['POST', 'PUT'].includes(req.method) && !req.is('application/json')) {
        return res.status(415).json({ error: 'Send an application/json request.' });
    }
    next();
});

const action = handler => (req, res, next) => Promise.resolve().then(() => handler(req, res)).catch(next);

router.get('/projects', action(async (_req, res) => res.json(await store.list())));
router.post('/projects', action(async (req, res) => res.status(201).json(await store.create(req.body))));
router.get('/projects/:alias', action(async (req, res) => res.json(await store.open(req.params.alias))));
router.put('/projects/:alias', action(async (req, res) => res.json(await store.save(req.params.alias, req.body))));
router.get('/projects/:alias/playable', action(async (req, res) => {
    const revision = req.query.revision;
    if (typeof revision !== 'string' || !/^[1-9]\d{0,9}$/.test(revision)) {
        return res.status(400).json({ error: 'Choose a saved revision to download.' });
    }
    const project = await store.open(req.params.alias, Number(revision));
    res.attachment(project.alias.replace(/[^a-zA-Z0-9_-]/g, '_') + '.html')
        .type('text/html').send(playableHtml(project.story));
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

module.exports = router;
