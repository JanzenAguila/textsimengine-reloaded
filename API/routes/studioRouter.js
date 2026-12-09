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

    router.get('/tutorial', (_req,res) => res.json({alias:'tutorial',readOnly:true,revision:1,story:require('../models/tutorial.json')}));
    router.use((_req,res,next) => res.locals.user.verified_at ? next() : res.status(403).json({error:'Verify your email to access projects.'}));
    router.get('/projects',action(async (_req,res) => res.json(await store.library(res.locals.user.id))));
    router.post('/projects',action(async (req,res) => res.status(201).json(await store.create(req.body,res.locals.user.id))));
    router.use('/project',(req,res,next) => typeof req.query.game === 'string' ? next() : res.status(400).json({error:'Choose a project.'}));
    router.get('/project/members',action(async (req,res) => res.json(await store.members(req.query.game,res.locals.user.id,'list'))));
    for (const operation of ['invite','remove','accept']) {
        router.post('/project/'+operation,action(async (req,res) => {
            await store.members(req.query.game,res.locals.user.id,operation,req.body.username);
            res.sendStatus(204);
        }));
    }
    router.get('/project', action(async (req,res) => res.json(await store.open(req.query.game, undefined, res.locals.user.id))));
    router.put('/project', action(async (req,res) => res.json(await store.save(req.query.game,req.body,res.locals.user.id))));
    router.get('/project/playable', action(async (req, res) => {
        const revision = req.query.revision;
        if (typeof revision !== 'string' || !/^[1-9]\d{0,9}$/.test(revision)) {
            return res.status(400).json({ error: 'Choose a saved revision to download.' });
        }
        const opened = await store.open(req.query.game, Number(revision), res.locals.user.id);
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
