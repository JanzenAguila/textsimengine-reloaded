const mysql = require('mysql2');

for (const name of ['DB_HOST', 'DB_USER', 'DB_NAME']) {
    if (!process.env[name]) throw new Error(`Missing environment variable ${name}`);
}
if (process.env.DB_PASSWORD === undefined) {
    throw new Error('Missing environment variable DB_PASSWORD');
}

const host = process.env.DB_HOST;
// Railway's private DNS is scoped to the environment and protected by WireGuard.
const railwayPrivateHost = Boolean(process.env.RAILWAY_ENVIRONMENT_ID) && host.endsWith('.railway.internal');

const connection = mysql.createPool({
    host,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    charset: 'utf8mb4',
    allowPublicKeyRetrieval: railwayPrivateHost
});

module.exports = connection;
