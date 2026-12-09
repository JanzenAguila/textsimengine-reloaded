const nodemailer = require('nodemailer');

async function sendGmail(message) {
    const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST', signal: AbortSignal.timeout(15000),
        body: new URLSearchParams({
            grant_type: 'refresh_token', client_id: process.env.GMAIL_CLIENT_ID,
            client_secret: process.env.GMAIL_CLIENT_SECRET, refresh_token: process.env.GMAIL_REFRESH_TOKEN
        })
    });
    if (!response.ok) throw Error('Gmail authorization failed');
    const { access_token } = await response.json();
    const mime = await nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'windows' }).sendMail(message);
    const sent = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST', signal: AbortSignal.timeout(15000),
        headers: { Authorization: 'Bearer ' + access_token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ raw: mime.message.toString('base64url') })
    });
    if (!sent.ok) throw Error('Gmail delivery failed');
}

module.exports = { sendGmail };
