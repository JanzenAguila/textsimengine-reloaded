const bcrypt = require('bcrypt');
const { query } = require('./models/transaction');

async function main() {
    const [alias] = process.argv.slice(2);
    const password = process.env.STUDIO_GAME_PASSWORD;
    if (!alias || !password?.trim() || Buffer.byteLength(password) > 72) {
        throw new Error('Supply a game alias and set STUDIO_GAME_PASSWORD to a password of up to 72 bytes.');
    }
    const pool = require('./models/dbconf');
    try {
        const hash = await bcrypt.hash(password, 10);
        const result = await query(pool, 'UPDATE games SET password_crypt = ? WHERE alias = ? AND password_crypt IS NULL',
            [hash, alias]);
        if (!result.affectedRows) throw new Error('The game is missing or already has a password.');
        console.log('Initial game password set.');
    } finally {
        pool.end();
    }
}

main().catch(error => {
    console.error(error.code || error.message);
    process.exitCode = 1;
});
