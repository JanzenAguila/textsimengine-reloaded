
const studio = require('./models/studioStore');
const pool = require('./models/dbconf');

studio.migrate().then(report => {
    console.log(JSON.stringify(report, null, 2));
}).catch(error => {
    console.error('Migration stopped:', error.code || error.message);
    process.exitCode = 1;
}).finally(() => pool.end());
