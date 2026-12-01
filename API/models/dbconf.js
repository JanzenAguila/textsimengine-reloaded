const mysql = require('mysql2');

for (const name of ['DB_HOST', 'DB_USER', 'DB_NAME']) {
    if (!process.env[name]) throw new Error(`Missing environment variable ${name}`);
}
if (process.env.DB_PASSWORD === undefined) {
    throw new Error('Missing environment variable DB_PASSWORD');
}

const connection = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    charset: 'utf8mb4'
});

module.exports = connection;
