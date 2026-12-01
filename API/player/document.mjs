import { playerStyles } from './runtime.mjs';

export function renderPlayerDocument(preview, runtimeSource, { debug = false } = {}) {
    const data = JSON.stringify({ ...preview, debug }).replace(/</g, '\\u003c');
    return '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
        '<meta name="viewport" content="width=device-width, initial-scale=1">' +
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; media-src https: http:">' +
        '<title>TextSimEngine Story</title><style>' + playerStyles + '</style></head>' +
        '<body class="textsim-player"><main></main><script type="application/json" id="story-data">' + data +
        '</script><script type="module">\n' + runtimeSource +
        '\nconst {story,start,debug}=JSON.parse(document.getElementById("story-data").textContent);' +
        'document.title=story.name;mountPlayer(document.querySelector("main"),story,{start,debug,onScene:()=>window.scrollTo(0,0)});' +
        '</script></body></html>';
}
