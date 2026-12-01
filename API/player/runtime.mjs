const smallNumbers = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
    'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const tens = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function numberFromTitle(title) {
    const text = title.trim().toLowerCase().replace(/[\s-]+/g, ' ').replace(/^page /, '');
    if (/^\d+$/.test(text)) {
        const number = Number(text);
        return Number.isSafeInteger(number) && number > 0 ? number : undefined;
    }
    const small = smallNumbers.indexOf(text);
    if (small > 0) return small;
    const [tensWord, unitsWord, ...extra] = text.split(' ');
    const decade = tens.indexOf(tensWord);
    const units = unitsWord === undefined ? 0 : smallNumbers.indexOf(unitsWord);
    if (decade >= 0 && units >= 0 && units < 10 && !extra.length && unitsWord !== 'zero') {
        return (decade + 2) * 10 + units;
    }
}

export function numberStoryPages(scenes) {
    const pages = new Map();
    const reserved = new Set();
    for (const scene of scenes) {
        const number = numberFromTitle(scene.title);
        if (number === undefined || reserved.has(number)) continue;
        pages.set(scene.id, number);
        reserved.add(number);
    }
    let next = 1;
    for (const scene of scenes) {
        if (pages.has(scene.id)) continue;
        while (reserved.has(next)) next++;
        pages.set(scene.id, next++);
    }
    return pages;
}

export function mountPlayer(root, story, { start, debug = false, onScene }) {
    const document = root.ownerDocument;
    const scenes = new Map(story.scenes.map(scene => [scene.id, scene]));
    const pageNumbers = numberStoryPages(story.scenes);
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
        const template = document.createElement('template');
        template.innerHTML = source;
        function copy(container, nodes) {
            for (const node of nodes) {
                if (node.nodeType === 3) appendText(container, node.textContent);
                if (node.nodeType !== 1 || discard.has(node.tagName)) continue;
                const target = tags.has(node.tagName) ? element(container, node.tagName.toLowerCase()) : container;
                copy(target, node.childNodes);
            }
        }
        copy(parent, template.content.childNodes);
    }

    function visit(id) {
        const scene = scenes.get(id);
        const number = pageNumbers.get(id);
        const stateOpen = debug && root.querySelector('details')?.open;
        scene.effects.forEach(apply);
        trace.push(scene.title || scene.id);
        root.replaceChildren();
        const toolbar = element(root, 'header');
        toolbar.className = debug ? 'player-tools has-state' : 'player-tools';
        element(toolbar, 'p', story.name);
        const reset = element(toolbar, 'button', 'Restart');
        reset.onclick = restart;
        let stateContent;
        if (debug) {
            const inspector = element(root, 'details');
            inspector.className = 'playtest-state';
            inspector.open = Boolean(stateOpen);
            const summary = element(inspector, 'summary');
            summary.setAttribute('aria-label', 'Playtest state');
            const hint = element(summary, 'span', 'Playtest state');
            hint.className = 'playtest-state-hint';
            hint.setAttribute('aria-hidden', 'true');
            const arrow = element(summary, 'span', '›');
            arrow.className = 'playtest-state-arrow';
            arrow.setAttribute('aria-hidden', 'true');
            stateContent = element(inspector, 'div');
        }
        const page = element(root, 'article');
        page.className = 'story-page';
        page.setAttribute('aria-label', 'Page ' + number);
        page.tabIndex = -1;
        const content = element(page, 'div');
        content.className = 'story-content';
        const prose = element(content, 'div');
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
            const audio = element(content, 'audio');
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
        const actions = element(content, 'div');
        actions.className = 'choices';
        const pageNumber = element(page, 'footer', String(number));
        pageNumber.className = 'page-number';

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
            if (stateContent) {
                stateContent.replaceChildren();
                element(stateContent, 'h2', 'Variables');
                if (values.size) {
                    const variables = element(stateContent, 'dl');
                    for (const [name, value] of values) {
                        element(variables, 'dt', name);
                        element(variables, 'dd', JSON.stringify(value));
                    }
                } else element(stateContent, 'p', 'No variables set');
                element(stateContent, 'p', 'Path · ' + trace.join(' → '));
                for (const choice of scene.choices.filter(link => !visible.includes(link))) {
                    const failed = choice.when.find(rule => !matches(rule));
                    const blocked = choice.hiddenWhen.find(matches);
                    const format = rule => rule.variable + ' ' + rule.operator + ' ' + JSON.stringify(rule.value);
                    const reason = choice.concealed ? 'empty legacy label' : failed ? 'requires ' + format(failed)
                        : blocked ? 'hidden when ' + format(blocked) : 'another continuation takes priority';
                    element(stateContent, 'p', (choice.label || 'Untitled link') + ' · ' + reason);
                }
            }
        }

        refresh();
        page.focus({ preventScroll: true });
        onScene?.();
    }

    function restart() {
        values.clear();
        trace.length = 0;
        visit(start ?? story.start);
    }

    restart();
}

export const playerStyles = `
* { box-sizing: border-box; }
html { color-scheme: light dark; }
html[data-theme="light"] { color-scheme: light; }
html[data-theme="dark"] { color-scheme: dark; }
.textsim-player {
    --player-border: light-dark(#d8d1c1, #434a5c);
    --player-accent: light-dark(#183d73, #add0ff);
    margin: 0; padding: clamp(1rem, 6vw, 4rem) 1rem;
    background: light-dark(#f3f0e7, #101522); color: light-dark(#141d35, #edf0fa);
    font: 17px/1.65 system-ui, sans-serif; text-align: left; overflow-wrap: anywhere;
}
body.textsim-player { min-height: 100vh; }
main { --card-padding: clamp(1rem, 5vw, 3rem); position: relative; max-width: 42rem; margin: auto; padding: var(--card-padding); border: 1px solid var(--player-border); border-radius: 16px; background: light-dark(#fffdf6, #1a2232); }
.player-tools { display: flex; align-items: center; justify-content: space-between; gap: .65rem; border-bottom: 1px solid var(--player-border); padding-bottom: .7rem; }
.player-tools.has-state { padding-right: 2.5rem; }
.player-tools p { margin: 0; color: var(--player-accent); font-weight: 700; }
.story-page { margin-top: 1.35rem; }
.story-page:focus { outline: none; }
.prose { white-space: pre-wrap; }
button, input { font: inherit; }
button, .playtest-state summary { cursor: pointer; border: 1px solid light-dark(#45699a, #6f8db4); border-radius: 6px; background: light-dark(#e9eff8, #263753); color: light-dark(#142e56, #e4eeff); }
button { padding: .45rem .8rem; text-align: left; }
button:hover, .playtest-state summary:hover { background: light-dark(#dce8f8, #344c70); }
:focus-visible { outline: 3px solid light-dark(#235caa, #9ccaff); outline-offset: 3px; }
.choices { display: grid; grid-template-columns: minmax(0, 1fr); gap: .6rem; margin-top: 1.5rem; }
.choices button { max-width: 100%; white-space: pre-wrap; }
.page-number { margin-top: 1.5rem; text-align: center; color: light-dark(#4c5f7b, #b7c7e0); font-size: .85rem; font-variant-numeric: tabular-nums; }
audio { display: block; width: 100%; margin-top: 1rem; }
input { max-width: 100%; }
.playtest-state { font-size: .85rem; }
.playtest-state summary { display: grid; place-items: center; position: absolute; top: calc(var(--card-padding) + .3rem); right: var(--card-padding); width: 2rem; height: 2rem; list-style: none; }
.playtest-state summary::-webkit-details-marker { display: none; }
.playtest-state-hint { visibility: hidden; position: absolute; top: calc(100% + .75rem); right: 0; z-index: 1; white-space: nowrap; padding: .15rem .4rem; border-radius: 3px; background: #060b26; color: #fff; }
.playtest-state summary:hover .playtest-state-hint, .playtest-state summary:focus-visible .playtest-state-hint { visibility: visible; }
.playtest-state-arrow { font-size: 1.5rem; line-height: 1; }
.playtest-state[open] .playtest-state-arrow { transform: rotate(90deg); }
.playtest-state > div { margin-top: .65rem; padding: .65rem .85rem; border: 1px solid var(--player-border); border-radius: 6px; background: light-dark(#edf3fb, #202e44); }
.playtest-state h2 { font-size: 1em; margin: 0; }
.playtest-state dl { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: .15rem .6rem; }
.playtest-state dt { font-weight: 600; }
.playtest-state dd { margin: 0; white-space: pre-wrap; }
`;
