const call = (receiver, method, ...args) => new Promise((resolve, reject) => {
    receiver[method](...args, (error, result) => error ? reject(error) : resolve(result));
});

const query = (connection, statement, values = []) => call(connection, 'query', statement, values);

async function transaction(pool, work) {
    const connection = await call(pool, 'getConnection');
    try {
        await call(connection, 'beginTransaction');
        const result = await work(connection);
        await call(connection, 'commit');
        return result;
    } catch (error) {
        await call(connection, 'rollback');
        throw error;
    } finally {
        connection.release();
    }
}

module.exports = { transaction, query };
