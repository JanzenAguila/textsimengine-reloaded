const { createHash, timingSafeEqual } = require('node:crypto');

module.exports = function requireStudioLogin(user, password) {
    if (!user?.trim()) throw new Error('Set STUDIO_USER.');
    if (user.includes(':')) throw new Error('STUDIO_USER cannot contain a colon.');
    if (!password?.trim()) throw new Error('Set STUDIO_PASSWORD.');
    const digest = value => createHash('sha256').update(value).digest();
    const expected = digest(Buffer.from(`${user}:${password}`));

    return (req, res, next) => {
        res.set('Cache-Control', 'no-store');
        res.set('X-Content-Type-Options', 'nosniff');
        res.set('X-Frame-Options', 'DENY');
        const origin = req.get('Origin');
        if (origin && origin !== `https://${req.get('Host')}`) return res.sendStatus(403);

        const credentials = /^Basic\s+(\S+)$/i.exec(req.get('Authorization') || '');
        if (!credentials || !timingSafeEqual(expected, digest(Buffer.from(credentials[1], 'base64')))) {
            return res.set('WWW-Authenticate', 'Basic realm="TextSimEngine Studio", charset="UTF-8"').sendStatus(401);
        }
        next();
    };
};
