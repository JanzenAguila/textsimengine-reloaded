
const bcrypt = require('bcrypt');
const pool = require('./dbconf');
const { query, transaction } = require('./transaction');
const { createStory, validateStory } = require('./story');
const { migrateLegacy } = require('./legacyStory');

const problem = (status, message) => Object.assign(new Error(message), { status });
const missingPasswordHash = '$2b$10$L/KhU3HXX4lTSBlQfKuA0uHBVROGITsAgbiL1bK2w0dj/Ex1q9NC6';
async function setup({ initializeGames = false } = {}) {
    if (initializeGames) {
        await query(pool, 'CREATE TABLE IF NOT EXISTS games (' +
            'id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, name VARCHAR(255) NOT NULL, ' +
            'alias VARCHAR(255) NOT NULL UNIQUE, password_crypt BINARY(60) DEFAULT NULL' +
            ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    }
    await query(pool, 'CREATE TABLE IF NOT EXISTS story_revisions (' +
        'game_id INT NOT NULL, revision INT UNSIGNED NOT NULL, name TEXT NOT NULL, document LONGTEXT NOT NULL, ' +
        'PRIMARY KEY (game_id, revision), FOREIGN KEY (game_id) REFERENCES games(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
}

async function lockGame(connection, alias) {
    const [game] = await query(connection, 'SELECT id, alias, name FROM games WHERE alias = ? FOR UPDATE', [alias]);
    if (!game) throw problem(404, 'Project not found.');
    return game;
}

async function head(connection, gameId) {
    const [row] = await query(connection,
        'SELECT revision, document FROM story_revisions WHERE game_id = ? ORDER BY revision DESC LIMIT 1', [gameId]);
    return row;
}

function addRevision(connection, game, revision, story) {
    return query(connection, 'INSERT INTO story_revisions (game_id, revision, name, document) VALUES (?, ?, ?, ?)',
        [game.id, revision, story.name, JSON.stringify(story)]);
}

async function list() {
    const rows = await query(pool, 'SELECT g.alias, r.name, r.revision FROM games g LEFT JOIN story_revisions r ' +
        'ON r.game_id = g.id AND r.revision = (SELECT MAX(revision) FROM story_revisions WHERE game_id = g.id) ORDER BY g.alias');
    return {
        projects: rows.filter(row => row.revision !== null),
        pendingMigration: rows.filter(row => row.revision === null).map(row => row.alias)
    };
}

async function open(alias, revision) {
    const criteria = revision === undefined ? '' : ' AND r.revision = ?';
    const [row] = await query(pool, 'SELECT g.alias, r.revision, r.document FROM games g JOIN story_revisions r ' +
        'ON r.game_id = g.id WHERE g.alias = ?' + criteria + ' ORDER BY r.revision DESC LIMIT 1', [alias, revision]);
    if (!row) throw problem(404, 'Project not found or still awaiting migration.');
    return { alias: row.alias, revision: row.revision, story: JSON.parse(row.document) };
}

async function authenticate(alias, password) {
    const [game] = await query(pool, 'SELECT id, alias, name, password_crypt FROM games WHERE alias = ?', [alias]);
    const hash = game?.password_crypt && String(game.password_crypt);
    const matches = await bcrypt.compare(password, hash || missingPasswordHash);
    if (!hash || !matches) return null;

    const [revision] = await query(pool, 'SELECT 1 FROM story_revisions WHERE game_id = ? LIMIT 1', [game.id]);
    if (!revision) await importGame(game);
    return game.alias;
}

async function create({ alias, name, story, password }) {
    if (typeof alias !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(alias)) {
        throw problem(400, 'Use 1–80 letters, numbers, underscores or hyphens for the project alias.');
    }
    const document = story === undefined ? createStory(name) : validateStory(story);
    const passwordHash = password === undefined ? null : await bcrypt.hash(password, 10);
    try {
        return await transaction(pool, async connection => {
            const { insertId } = await query(connection, 'INSERT INTO games (alias, name, password_crypt) VALUES (?, ?, ?)',
                [alias, alias, passwordHash]);
            await addRevision(connection, { id: insertId }, 1, document);
            return { alias, revision: 1, story: document };
        });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') throw problem(409, 'That project alias is already in use.');
        throw error;
    }
}

async function save(alias, { revision, story }) {
    validateStory(story);
    if (!Number.isSafeInteger(revision) || revision < 1) throw problem(400, 'A project revision is required.');
    return transaction(pool, async connection => {
        const game = await lockGame(connection, alias);
        const current = await head(connection, game.id);
        if (!current) throw problem(404, 'Project is still awaiting migration.');
        if (current.revision !== revision) throw problem(409, 'This project changed in another tab. Back up your edits before reopening it.');
        await addRevision(connection, game, revision + 1, story);
        return { alias: game.alias, revision: revision + 1, story };
    });
}

async function importGame({ alias }) {
    return transaction(pool, async connection => {
        const game = await lockGame(connection, alias);
        const existing = await head(connection, game.id);
        if (existing) return { alias, status: 'already imported' };
        const pages = await query(connection, 'SELECT * FROM game_pages WHERE game_id = ? ORDER BY page_num, pk', [game.id]);
        const variables = await query(connection, 'SELECT * FROM variables WHERE game_id = ? ORDER BY pk', [game.id]);
        const conditions = await query(connection, 'SELECT * FROM conditions WHERE game_id = ? ORDER BY pk', [game.id]);
        const story = migrateLegacy(game, pages, variables, conditions);
        await addRevision(connection, game, 1, story);
        return { alias, status: 'imported', scenes: pages.length, warnings: story.legacy.warnings };
    });
}

async function migrate() {
    await setup();
    const games = await query(pool, 'SELECT alias FROM games ORDER BY id');
    const projects = [];
    for (const game of games) projects.push(await importGame(game));
    const orphanVariables = await query(pool, 'SELECT v.game_id, v.page_num_id, v.pk FROM variables v ' +
        'LEFT JOIN games g ON g.id = v.game_id WHERE g.id IS NULL ORDER BY v.pk');
    const orphanConditions = await query(pool, 'SELECT c.game_id, c.page_num_id, c.pk FROM conditions c ' +
        'LEFT JOIN games g ON g.id = c.game_id WHERE g.id IS NULL ORDER BY c.pk');
    const orphanPages = await query(pool, 'SELECT p.game_id, p.page_num, p.pk FROM game_pages p ' +
        'LEFT JOIN games g ON g.id = p.game_id WHERE g.id IS NULL ORDER BY p.pk');
    return { projects, orphanVariables, orphanConditions, orphanPages };
}

module.exports = { setup, authenticate, list, open, create, save, migrate };
