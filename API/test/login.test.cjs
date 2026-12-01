const assert = require('node:assert/strict');
const { test } = require('node:test');
const { promisify } = require('node:util');
const bcrypt = require('bcrypt');
const mysql = require('mysql');

test('game login requires a matching password', async (context) => {
    const password = 'fixture-password';
    const game = { id: 1, alias: 'fixture', password_crypt: await bcrypt.hash(password, 4) };
    const invalidCredentials = (error) => error === 'Incorrect Game name and/or Password!';

    Object.assign(process.env, {
        DB_HOST: 'fixture.test',
        DB_USER: 'fixture',
        DB_PASSWORD: 'fixture',
        DB_NAME: 'fixture'
    });
    context.mock.method(mysql, 'createConnection', () => ({
        connect(callback) {
            callback(null);
        },
        query(_statement, [alias], callback) {
            callback(null, alias === game.alias ? [game] : []);
        }
    }));

    const login = promisify(require('../models/gameModel').login);
    await assert.rejects(login(game.alias, 'incorrect-password'), invalidCredentials);
    assert.deepEqual(await login(game.alias, password), [game]);
    await assert.rejects(login('unknown-game', password), invalidCredentials);
});
