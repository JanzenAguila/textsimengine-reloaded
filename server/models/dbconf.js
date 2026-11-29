const mysql = require('mysql');

const connection = mysql.createConnection({
    host: process.env.DB_HOST || 'sql306.infinityfree.com',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'if0_43565815',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'if0_43565815_textsimengine'
});

connection.connect(function(err) {
    if (err) throw err;
});

module.exports = connection;
