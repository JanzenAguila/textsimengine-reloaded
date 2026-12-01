const { validateStory } = require('./story');
const { mountPlayer, playerStyles } = require('../player/runtime.mjs');

function playerStory(story, start) {
    validateStory(story);
    if (start !== undefined && !story.scenes.some(scene => scene.id === start)) {
        throw Object.assign(new Error('Playtest start scene does not exist.'), { status: 400 });
    }
    return { story: { version: story.version, name: story.name, scenes: story.scenes, start: story.start }, start };
}

function playableHtml(story, start) {
    const data = JSON.stringify(playerStory(story, start)).replace(/</g, '\\u003c');
    return '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
        '<meta name="viewport" content="width=device-width, initial-scale=1">' +
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; media-src https: http:">' +
        '<title>TextSimEngine Story</title><style>' + playerStyles + '</style></head>' +
        '<body class="textsim-player"><main></main><script type="application/json" id="story-data">' + data +
        '</script><script>const {story,start}=JSON.parse(document.getElementById("story-data").textContent);document.title=story.name;(' +
        mountPlayer.toString() +
        ')(document.querySelector("main"),story,{start,onScene:()=>window.scrollTo(0,0)});</script></body></html>';
}

module.exports = { playableHtml, playerStory };
