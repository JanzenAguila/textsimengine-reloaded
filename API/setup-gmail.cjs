const { randomBytes, createHash } = require('node:crypto');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

async function main() {
    const file = process.argv[2];
    if (!file) throw Error('Supply the path to the downloaded Google Desktop OAuth client JSON.');
    const { installed } = JSON.parse(await fs.readFile(file, 'utf8'));
    if (!installed?.client_id || !installed?.client_secret) throw Error('Choose a Desktop OAuth client.');
    const verifier = randomBytes(48).toString('base64url');
    const state = randomBytes(32).toString('hex');
    const scope = 'https://www.googleapis.com/auth/gmail.send';
    const server = http.createServer();
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
    const origin = 'http://127.0.0.1:' + server.address().port;
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({ client_id: installed.client_id, redirect_uri: origin, response_type: 'code',
        scope, state, access_type: 'offline', prompt: 'consent', login_hint: process.env.STUDIO_MAIL_FROM,
        code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url') });
    const timeout = setTimeout(() => { server.close(); process.exitCode = 1; }, 600000);
    server.on('request', async (req, res) => {
        const callback = new URL(req.url, origin);
        if (req.headers.host !== new URL(origin).host || callback.pathname !== '/' || callback.searchParams.get('state') !== state)
            return res.writeHead(400).end('Invalid callback.');
        server.close();
        clearTimeout(timeout);
        try {
            const code = callback.searchParams.get('code');
            if (!code) throw Error();
            const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', signal: AbortSignal.timeout(15000),
                body: new URLSearchParams({ client_id: installed.client_id, client_secret: installed.client_secret,
                    grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: origin }) });
            const token = await response.json();
            if (!response.ok || !token.refresh_token || !token.scope?.split(' ').includes(scope)) throw Error();
            const destination = path.join(__dirname, '.env.local');
            let previous = await fs.readFile(destination, 'utf8').catch(e => { if (e.code === 'ENOENT') return ''; throw e; });
            const values = { GMAIL_CLIENT_ID: installed.client_id, GMAIL_CLIENT_SECRET: installed.client_secret, GMAIL_REFRESH_TOKEN: token.refresh_token };
            for (const [key, value] of Object.entries(values)) {
                previous = previous.replace(new RegExp('^' + key + '=.*(?:\\r?\\n|$)', 'gm'), '');
                previous += '\n' + key + '=' + value + '\n';
            }
            const temp = destination + '.' + state;
            await fs.writeFile(temp, previous, { flag: 'wx', mode: 0o600 });
            await fs.rename(temp, destination);
            res.end('Studio Gmail authorization saved. You can close this tab.');
        } catch { process.exitCode = 1; res.writeHead(400).end('Authorization failed. Run setup again.'); }
    });
    console.log('Open this consent URL and authorize the configured sender:\n' + url.href);
}
main().catch(() => { console.error('Gmail setup failed. Supply a readable Desktop client JSON file.'); process.exitCode = 1; });
