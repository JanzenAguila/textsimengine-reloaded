const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { playerStory } = require('../player/story-data.mjs');
const { renderPlayerDocument } = require('../player/document.mjs');

const runtimeSource = readFileSync(join(__dirname, '../player/runtime.mjs'), 'utf8');

function playableHtml(story, start, options) {
    return renderPlayerDocument(playerStory(story, start), runtimeSource, options);
}

module.exports = { playableHtml, playerStory };
