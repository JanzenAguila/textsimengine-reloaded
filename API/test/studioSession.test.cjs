const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { once } = require('node:events');
const http = require('node:http');
const { tmpdir } = require('node:os');
const path = require('node:path');
const express = require('express');
const studioSession = require('../studioSession');

async function verifyStudioSession(hosted) {
    const app = express();
    const account = {id:1,username:'author',verified_at:new Date(),session_version:1};
    const newcomer = {id:2,username:'new-user',verified_at:null,session_version:1};
    const store = {
        login: async ({ username,password }) => username?.toLowerCase() === 'author' && password === 'fixture-password' ? account : null,
        getUser: async id => id === 1 ? account : newcomer,
        register: async () => newcomer, sendLink: async () => {},
        library: async () => [{alias:'private-project'}],
        open: async (alias, revision, id) => {
            assert.equal(id,1);
            if (alias !== 'private-project') throw Object.assign(Error(),{status:404});
            return {alias};
        },
        save: async (alias, data, id) => store.open(alias,undefined,id)
    };
    app.use('/studio', studioSession(store, { hosted }), express.json(), require('../routes/studioRouter')(store));
    const id = 'textsim-' + randomUUID();
    const socketPath = process.platform === 'win32' ? '\\\\.\\pipe\\' + id : path.join(tmpdir(), id);
    const server = app.listen(socketPath);
    try {
        await once(server, 'listening');
        const host = hosted ? 'studio.example' : 'localhost:3000';
        const origin = (hosted ? 'https://' : 'http://') + host;
        const request = (path, options = {}) => new Promise((resolve, reject) => {
            const req = http.request({
                socketPath,
                path: '/studio' + path,
                method: options.method,
                headers: { Host: host, ...(hosted && { 'X-Forwarded-Proto': 'https' }), ...options.headers }
            }, res => {
                let body = '';
                res.setEncoding('utf8');
                res.on('data', chunk => { body += chunk; });
                res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, json: () => JSON.parse(body) }));
                res.on('error', reject);
            });
            req.on('error', reject);
            req.end(options.body);
        });
        const submit = (path, body, requestOrigin = origin) => request(path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Origin: requestOrigin },
            body: JSON.stringify(body)
        });
        const signIn = (alias, password, origin) => submit('/session', { username:alias, password }, origin);

        assert.deepEqual(await (await request('/session')).json(), { user: null });
        const denied = await request('/project');
        assert.equal(denied.status, 401);
        assert.equal(denied.headers['www-authenticate'], undefined);
        assert.equal(denied.headers['cache-control'], 'no-store');
        assert.equal((await request('/project', {
            headers: { Authorization: 'Basic ' + Buffer.from('author:fixture-password').toString('base64') }
        })).status, 401);
        assert.equal((await signIn('author', 'wrong-password')).status, 401);
        assert.equal((await signIn('other-project', 'fixture-password')).status, 401);
        assert.equal((await signIn('author', 'fixture-password', 'https://other.example')).status, 403);

        const signedIn = await signIn('AUTHOR', 'fixture-password');
        assert.equal(signedIn.status, 200);
        assert.deepEqual(await signedIn.json(), {user:{username:'author',verified:true}});
        const [sessionCookie] = signedIn.headers['set-cookie'];
        for (const attribute of ['HttpOnly', 'SameSite=Strict']) assert.ok(sessionCookie.includes(attribute));
        assert.equal(sessionCookie.includes('; Secure'), hosted);
        assert.equal(sessionCookie.startsWith('__Host-'), hosted);
        const headers = { Cookie: sessionCookie.split(';')[0] };
        assert.deepEqual(await (await request('/session', { headers })).json(), {user:{username:'author',verified:true}});
        assert.deepEqual(await (await request('/project?game=private-project', { headers })).json(), { alias: 'private-project' });
        assert.equal((await request('/projects', { headers })).status, 200);
        for (const path of ['/projects/other-project', '/project?game=other-project', '/project/playable?game=other-project&revision=1']) {
            assert.equal((await request(path, { headers })).status, 404);
        }
        const save = path => request(path, {
            method: 'PUT',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: '{"alias":"other-project"}'
        });
        assert.equal((await save('/project?game=other-project')).status, 404);
        assert.deepEqual(await (await save('/project?game=private-project')).json(), { alias: 'private-project' });
        assert.equal((await request('/session', { method: 'DELETE', headers })).status, 204);
        assert.equal((await request('/project', { headers })).status, 401);

        const registered = await submit('/register', { username: 'new-user', email:'new@example.com', password: 'new-game-password' });
        assert.equal(registered.status, 201);
        const newHeaders = { Cookie: registered.headers['set-cookie'][0].split(';')[0] };
        assert.equal((await request('/project?game=private-project',{headers:newHeaders})).status,403);
        const sample = await request('/tutorial',{headers:newHeaders});
        assert.equal(sample.status,200);
        assert.equal(sample.json().story.scenes.length,44);
    } finally {
        await new Promise(resolve => server.close(resolve));
    }
}

test('hosted Studio sessions are scoped to the authenticated account', () => verifyStudioSession(true));
test('local Studio enforces account and verification boundaries over HTTP', () => verifyStudioSession(false));
