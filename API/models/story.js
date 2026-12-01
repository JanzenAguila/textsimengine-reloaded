const { randomUUID } = require('node:crypto');
const { VERSION, validateStory } = require('../player/story-data.mjs');

function createStory(name) {
    const id = randomUUID();
    return validateStory({
        version: VERSION, name, start: id,
        scenes: [{ id, title: 'Start', text: '', format: 'text', audio: '', effects: [], choices: [] }]
    });
}

module.exports = { createStory, validateStory };
