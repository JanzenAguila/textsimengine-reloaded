const bcrypt = require('bcrypt');
const { randomBytes, createHash } = require('node:crypto');
const pool = require('./dbconf');
const { query, transaction } = require('./transaction');

const fail = (status, message) => Object.assign(new Error(message), { status });
const seed = 'janzenaguila';
const digest = token => createHash('sha256').update(token).digest();
const publicFields = 'id, username, verified_at, session_version';
const engine = ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4';

async function setupAccounts() {
    for (const sql of [
        'CREATE TABLE IF NOT EXISTS studio_users (id INT PRIMARY KEY AUTO_INCREMENT, username VARCHAR(80) UNIQUE NOT NULL, email VARCHAR(254) UNIQUE NOT NULL, password_hash BINARY(60) NOT NULL, verified_at DATETIME NULL, session_version INT NOT NULL DEFAULT 1)',
        'CREATE TABLE IF NOT EXISTS project_members (game_id INT NOT NULL, user_id INT NOT NULL, accepted BOOLEAN NOT NULL, PRIMARY KEY(game_id,user_id), FOREIGN KEY(game_id) REFERENCES games(id), FOREIGN KEY(user_id) REFERENCES studio_users(id))',
        'CREATE TABLE IF NOT EXISTS account_tokens (user_id INT NOT NULL, purpose VARCHAR(10) NOT NULL, digest BINARY(32) UNIQUE NOT NULL, expires_at DATETIME NOT NULL, sent_at DATETIME NOT NULL, PRIMARY KEY(user_id,purpose), FOREIGN KEY(user_id) REFERENCES studio_users(id))',
        'CREATE TABLE IF NOT EXISTS studio_migrations (version INT PRIMARY KEY)'
    ]) await query(pool, sql + engine);
    await transaction(pool, async db => {
        const result = await query(db, 'INSERT IGNORE INTO studio_migrations VALUES (1)');
        if (!result.affectedRows) return;
        const password = process.env.STUDIO_INITIAL_PASSWORD;
        if (!password) throw Error('Set STUDIO_INITIAL_PASSWORD before first startup.');
        const user = await query(db, 'INSERT INTO studio_users(username,email,password_hash) VALUES (?,?,?)',
            [seed, 'janzenaguila@gmail.com', await bcrypt.hash(password, 12)]);
        await query(db, 'INSERT INTO project_members SELECT id, ?, TRUE FROM games', [user.insertId]);
    });
}

function checkPassword(value) {
    if (typeof value !== 'string' || value.length < 8 || Buffer.byteLength(value) > 72)
        throw fail(400, 'Use at least 8 characters and at most 72 bytes for your password.');
}
async function register({username, email, password}) {
    checkPassword(password);
    if (typeof username !== 'string' || !/^[\w-]{1,80}$/.test(username)) throw fail(400, 'Use 1–80 letters, numbers, underscores or hyphens for your username.');
    if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fail(400, 'Enter a valid email address.');
    try {
        const row = await query(pool, 'INSERT INTO studio_users(username,email,password_hash) VALUES (?,?,?)',
            [username, email.trim().toLowerCase(), await bcrypt.hash(password, 12)]);
        return getUser(row.insertId);
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') throw fail(409, 'That username or email is already registered.');
        throw err;
    }
}
async function getUser(id) {
    return (await query(pool, 'SELECT ' + publicFields + ' FROM studio_users WHERE id=?',[id]))[0];
}
async function login({username, password}) {
    if (typeof username !== 'string' || typeof password !== 'string' || Buffer.byteLength(password)>72) return null;
    const [row] = await query(pool,'SELECT ' + publicFields + ', password_hash FROM studio_users WHERE username=?',[username]);
    const valid = await bcrypt.compare(password, row ? String(row.password_hash) : '$2b$12$L/KhU3HXX4lTSBlQfKuA0uHBVROGITsAgbiL1bK2w0dj/Ex1q9NC6');
    if (!row || !valid) return null;
    delete row.password_hash;
    return row;
}
async function sendLink(userId, purpose) {
    const token = randomBytes(32).toString('hex');
    const email = await transaction(pool, async db => {
        const [user] = await query(db,'SELECT email, verified_at FROM studio_users WHERE id=? FOR UPDATE',[userId]);
        if (!user || Boolean(user.verified_at) !== (purpose === 'reset')) return;
        const [recent] = await query(db,'SELECT 1 FROM account_tokens WHERE user_id=? AND purpose=? AND sent_at > UTC_TIMESTAMP() - INTERVAL 1 MINUTE',[userId,purpose]);
        if (recent) return;
        await query(db,'REPLACE INTO account_tokens VALUES (?,?,?,UTC_TIMESTAMP() + INTERVAL 30 MINUTE,UTC_TIMESTAMP())',[userId,purpose,digest(token)]);
        return user.email;
    });
    if (!email) return;
    try {
        const origin = process.env.STUDIO_PUBLIC_URL || (process.env.APP_MODE !== 'hosted-studio' && 'http://localhost:3000');
        const link = new URL('/#' + purpose + '=' + token, origin);
        const title = purpose === 'verify' ? 'Verify your TextSimEngine email' : 'Reset your TextSimEngine password';
        const from = process.env.STUDIO_MAIL_FROM;
        if (!from) throw Error('Missing sender');
        const message = { from, to: [email], subject: title, text: title + ' within 30 minutes: ' + link.href };
        if (process.env.GMAIL_REFRESH_TOKEN) {
            await require('./gmail').sendGmail(message);
        } else if (process.env.GMAIL_APP_PASSWORD) {
            const smtp = require('nodemailer').createTransport({
                service: 'gmail',
                auth: { user: from, pass: process.env.GMAIL_APP_PASSWORD.replace(/\s/g, '') },
                connectionTimeout: 10000, socketTimeout: 15000
            });
            await smtp.sendMail(message);
        } else {
            if (!process.env.RESEND_API_KEY) throw Error('Missing mail credentials');
            const result = await fetch('https://api.resend.com/emails', {
                method: 'POST', signal: AbortSignal.timeout(10000),
                headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
                body: JSON.stringify(message)
            });
            if (!result.ok) throw Error('Mail delivery failed');
        }
    } catch {
        await query(pool,'DELETE FROM account_tokens WHERE digest=?',[digest(token)]);
        throw fail(503,'Email delivery is unavailable. Please retry later.');
    }
}
async function requestReset(email) {
    if (typeof email !== 'string') return;
    const [user] = await query(pool,'SELECT id FROM studio_users WHERE email=? AND verified_at IS NOT NULL',[email.trim()]);
    if (user) await sendLink(user.id,'reset');
}
async function consume(purpose, token, password) {
    if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) throw fail(400,'Invalid or expired link.');
    if (purpose === 'reset') checkPassword(password);
    await transaction(pool,async db => {
        const [row] = await query(db,'SELECT user_id FROM account_tokens WHERE digest=? AND purpose=? AND expires_at>UTC_TIMESTAMP() FOR UPDATE',[digest(token),purpose]);
        if (!row) throw fail(400,'Invalid or expired link.');
        if (purpose === 'verify') await query(db,'UPDATE studio_users SET verified_at=UTC_TIMESTAMP() WHERE id=?',[row.user_id]);
        else await query(db,'UPDATE studio_users SET password_hash=?, session_version=session_version+1 WHERE id=?',[await bcrypt.hash(password,12),row.user_id]);
        await query(db,'DELETE FROM account_tokens WHERE digest=?',[digest(token)]);
    });
}
module.exports = {setupAccounts, register, login, getUser, sendLink, requestReset, consume, fail};
