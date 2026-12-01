
const { validateStory } = require('./story');

function mountPlayer(story, { start, debug }) {
    const root = document.querySelector('main');
    const scenes = new Map(story.scenes.map(scene => [scene.id, scene]));
    const values = new Map();
    const trace = [];
    const tags = new Set(['B', 'BLOCKQUOTE', 'BR', 'CODE', 'DIV', 'EM', 'H1', 'H2', 'H3', 'HR',
        'I', 'LI', 'OL', 'P', 'PRE', 'S', 'SMALL', 'SPAN', 'STRONG', 'SUB', 'SUP', 'U', 'UL']);
    const discard = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE']);

    function matches({ variable, operator, value }) {
        if (!values.has(variable)) return false;
        const actual = values.get(variable);
        switch (operator) {
            case '=': return actual === value;
            case '!=': return actual !== value;
            case '<': return typeof actual === typeof value && actual < value;
            case '<=': return typeof actual === typeof value && actual <= value;
            case '>': return typeof actual === typeof value && actual > value;
            case '>=': return typeof actual === typeof value && actual >= value;
        }
    }

    function apply({ variable, operation, value }) {
        if (operation === 'input' || operation === 'initialize') {
            if (!values.has(variable)) values.set(variable, operation === 'input' ? '' : value);
            return;
        }
        if (operation === 'set') { values.set(variable, value); return; }
        const actual = values.get(variable) ?? 0;
        if (typeof actual !== 'number') return;
        const next = { '+': () => actual + value, '-': () => actual - value,
            '*': () => actual * value, '/': () => actual / value }[operation]();
        if (Number.isFinite(next)) values.set(variable, next);
    }

    function element(parent, type, content) {
        const node = document.createElement(type);
        if (content !== undefined) node.textContent = content;
        parent.append(node);
        return node;
    }

    function renderContent(parent, source, markup, renderToken) {
        function appendText(container, text) {
            let offset = 0;
            for (const match of text.matchAll(/\{([A-Za-z_]\w*)(=input)?\}/gi)) {
                container.append(text.slice(offset, match.index));
                renderToken(container, match);
                offset = match.index + match[0].length;
            }
            container.append(text.slice(offset));
        }

        if (!markup) { appendText(parent, source); return; }
        const parsed = new DOMParser().parseFromString(source, 'text/html');
        function copy(container, nodes) {
            for (const node of nodes) {
                if (node.nodeType === 3) appendText(container, node.textContent);
                if (node.nodeType !== 1 || discard.has(node.tagName)) continue;
                const target = tags.has(node.tagName) ? element(container, node.tagName.toLowerCase()) : container;
                copy(target, node.childNodes);
            }
        }
        copy(parent, parsed.body.childNodes);
    }

    function visit(id) {
        const scene = scenes.get(id);
        scene.effects.forEach(apply);
        trace.push(scene.title || scene.id);
        root.replaceChildren();
        const header = element(root, 'header');
        element(header, 'p', story.name);
        const reset = element(header, 'button', 'Restart');
        reset.onclick = restart;
        const heading = element(root, 'h1', scene.title || 'Untitled scene');
        heading.tabIndex = -1;
        const prose = element(root, 'div');
        prose.className = 'prose';
        const bindings = [];
        const inputs = new Map();
        const legacy = scene.format === 'legacy-html';
        renderContent(prose, legacy ? scene.text.replace(/''/g, "'") : scene.text, legacy, (container, match) => {
            const [, name, input] = match;
            if (input) {
                const field = element(container, 'input');
                field.setAttribute('aria-label', name);
                field.value = values.get(name) ?? '';
                const fields = inputs.get(name) ?? [];
                fields.push(field);
                inputs.set(name, fields);
                field.oninput = () => {
                    values.set(name, field.value);
                    for (const sibling of fields) if (sibling !== field) sibling.value = field.value;
                    refresh();
                };
            } else {
                bindings.push([element(container, 'span'), name, match[0]]);
            }
        });
        if (scene.audio) {
            const audio = element(root, 'audio');
            audio.controls = true;
            audio.preload = 'none';
            audio.src = scene.audio;
            audio.addEventListener('error', () => {
                if (!audio.nextElementSibling?.classList.contains('audio-message')) {
                    const message = document.createElement('p');
                    message.className = 'audio-message';
                    message.textContent = 'Audio is unavailable. Check the connection or audio URL.';
                    audio.after(message);
                }
            });
        }
        const actions = element(root, 'div');
        actions.className = 'choices';
        const inspector = debug && element(root, 'details');
        if (inspector) inspector.open = true;

        function refresh() {
            for (const [span, name, fallback] of bindings) span.textContent = values.get(name) ?? fallback;
            const hidden = choice => choice.concealed || !choice.when.every(matches) || choice.hiddenWhen.some(matches);
            const redirect = scene.choices.find(choice => choice.kind === 'continue' && !hidden(choice));
            const visible = redirect ? [redirect] : scene.choices.filter(choice => choice.kind !== 'continue' && !hidden(choice));
            actions.replaceChildren();
            for (const choice of visible) {
                const button = element(actions, 'button');
                if (choice.legacyLabel) {
                    renderContent(button, choice.label.replace(/''/g, "'"), true, (container, match) => {
                        container.append(String(values.get(match[1]) ?? match[0]));
                    });
                } else button.textContent = choice.label || 'Next';
                button.onclick = () => visit(choice.target);
            }
            if (!visible.length) element(actions, 'p', 'End of this path.');
            if (inspector) {
                inspector.replaceChildren();
                element(inspector, 'summary', 'Playtest state');
                element(inspector, 'p', 'Path · ' + trace.join(' → '));
                element(inspector, 'pre', values.size ? Array.from(values, ([name, value]) => name + ' = ' + JSON.stringify(value)).join('\n') : 'No variables set');
                for (const choice of scene.choices.filter(link => !visible.includes(link))) {
                    const failed = choice.when.find(rule => !matches(rule));
                    const blocked = choice.hiddenWhen.find(matches);
                    const format = rule => rule.variable + ' ' + rule.operator + ' ' + JSON.stringify(rule.value);
                    const reason = choice.concealed ? 'empty legacy label' : failed ? 'requires ' + format(failed)
                        : blocked ? 'hidden when ' + format(blocked) : 'another continuation takes priority';
                    element(inspector, 'p', (choice.label || 'Untitled link') + ' · ' + reason);
                }
            }
        }

        refresh();
        heading.focus();
    }

    function restart() {
        values.clear();
        trace.length = 0;
        visit(start ?? story.start);
    }

    restart();
}

function playableHtml(story, { start, debug = false } = {}) {
    validateStory(story);
    if (start !== undefined && !story.scenes.some(scene => scene.id === start)) {
        throw Object.assign(new Error('Playtest start scene does not exist.'), { status: 400 });
    }
    const { name, scenes } = story;
    const data = JSON.stringify({ story: { name, scenes, start: story.start }, start, debug }).replace(/</g, '\\u003c');
    return '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
        '<meta name="viewport" content="width=device-width, initial-scale=1">' +
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; media-src https: http:">' +
        '<title>TextSimEngine Story</title><style>' +
        '*{box-sizing:border-box}body{margin:0;padding:clamp(1rem,6vw,4rem) 1rem;background:#f5f2e9;color:#292a25;font:17px/1.65 system-ui,sans-serif}' +
        'main{max-width:42rem;margin:auto;background:#fffdf6;padding:clamp(1.25rem,5vw,3rem);border:1px solid #d7d3c5;border-radius:16px}' +
        'header{display:flex;align-items:center;justify-content:space-between;gap:1rem;border-bottom:1px solid #dedacd;padding-bottom:.7rem}' +
        'header p{margin:0;color:#4f6555;font-weight:700}h1{font:normal clamp(1.8rem,5vw,3rem)/1.15 Georgia,serif;margin:1.1rem 0}' +
        'button,input{font:inherit}button{cursor:pointer;border:1px solid #55745e;border-radius:6px;background:#edf2e9;color:#203a2a;padding:.45rem .8rem;text-align:left}' +
        'button:hover{background:#dbe9d9}:focus-visible{outline:3px solid #276a47;outline-offset:3px}.prose{white-space:pre-wrap;overflow-wrap:anywhere}' +
        '.choices{display:grid;gap:.6rem;margin-top:1.5rem}audio{display:block;width:100%;margin-top:1rem}input{max-width:100%}' +
        'details{border-top:1px solid #dedacd;margin-top:1.5rem;padding-top:1rem;font-size:.9rem}pre{white-space:pre-wrap}' +
        '</style></head><body><main></main><script type="application/json" id="story-data">' + data +
        '</script><script>const {story,start,debug}=JSON.parse(document.getElementById("story-data").textContent);(' +
        mountPlayer.toString() + ')(story,{start,debug});</script></body></html>';
}

module.exports = { playableHtml };
