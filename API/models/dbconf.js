const mysql = require('mysql');

for (const name of ['DB_HOST', 'DB_USER', 'DB_NAME']) {
    if (!process.env[name]) throw new Error(`Missing environment variable ${name}`);
}
if (process.env.DB_PASSWORD === undefined) {
    throw new Error('Missing environment variable DB_PASSWORD');
}

const connection = mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

connection.connect(function(err) {
    if (err) throw err;
});

module.exports = connection;
