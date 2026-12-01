export function mountPlayer(root, story, { start, debug = false, onScene }) {
    const document = root.ownerDocument;
    const scenes = new Map(story.scenes.map((scene, index) => {
        const number = Number.isSafeInteger(scene.legacyPage) && scene.legacyPage > 0 ? scene.legacyPage : index + 1;
        return [scene.id, { scene, number }];
    }));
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
        const { scene, number } = scenes.get(id);
        const stateOpen = debug && root.querySelector('details')?.open;
        scene.effects.forEach(apply);
        trace.push(scene.title || scene.id);
        root.replaceChildren();
        const toolbar = element(root, 'div');
        toolbar.className = 'player-tools';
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

export const playerStyles =
        '*{box-sizing:border-box}.textsim-player{margin:0;padding:1rem;background:#fff;color:#141414;text-align:center;overflow-wrap:anywhere;font:clamp(16px,2vw,22px)/1.5 "Times New Roman",serif}' +
        'main{position:relative;max-width:44rem;margin:auto}.player-tools{display:flex;align-items:center;min-height:2rem}.story-page{display:grid;grid-template-rows:1fr auto;gap:2rem;min-height:clamp(18rem,65vh,38rem);padding:2rem 0 1rem}.story-content{align-self:center}.page-number{color:#555;font-size:.9rem;font-variant-numeric:tabular-nums}' +
        'button,input{font:inherit}' +
        'button{cursor:pointer;position:relative;isolation:isolate;border:2px solid #141414;overflow:hidden;background:#fff;color:#141414;padding:.3rem .85rem;transition:color .25s ease}' +
        'button::before{content:"";position:absolute;inset:0;background:#444;transform:translateY(100%);transition:transform .25s ease;z-index:-1}' +
        'button:hover,button:focus-visible{color:#fff}button:hover::before,button:focus-visible::before{transform:translateY(0)}:focus-visible{outline:3px solid #235caa;outline-offset:3px}' +
        '.player-tools button{font:14px system-ui,sans-serif;padding:.25rem .45rem;border-width:1px}.prose{white-space:pre-wrap;overflow-wrap:anywhere}.prose,.choices{animation:arrival .45s ease-out}' +
        '@keyframes arrival{from{opacity:0}to{opacity:1}}.choices{display:grid;grid-template-columns:minmax(0,1fr);justify-items:center;gap:.65rem;margin-top:1.25rem}.choices button{max-width:100%;white-space:pre-wrap}' +
        'audio{display:block;width:min(100%,26rem);margin:1rem auto}input{max-width:100%;border:0;border-bottom:1px solid #777}' +
        '.playtest-state{font:14px/1.5 system-ui,sans-serif;text-align:left}.playtest-state summary{display:grid;place-items:center;position:absolute;top:0;right:0;width:2rem;height:2rem;border:1px solid #7f97b5;list-style:none;cursor:pointer}.playtest-state summary::-webkit-details-marker{display:none}' +
        '.playtest-state-hint{visibility:hidden;position:absolute;right:calc(100% + .5rem);white-space:nowrap;padding:.15rem .4rem;background:#060b26;color:#fff}.playtest-state summary:hover .playtest-state-hint,.playtest-state summary:focus-visible .playtest-state-hint{visibility:visible}' +
        '.playtest-state-arrow{font-size:1.5rem;line-height:1}.playtest-state[open] .playtest-state-arrow{transform:rotate(90deg)}.playtest-state>div{margin-top:.6rem;padding:.65rem .85rem;background:#f3f7fd}.playtest-state h2{font-size:1em;margin:0}.playtest-state dl{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:.15rem .6rem}.playtest-state dt{font-weight:600}.playtest-state dd{margin:0;white-space:pre-wrap}' +
        '@media(prefers-reduced-motion:reduce){*,*::before{animation:none!important;transition:none!important}}';
