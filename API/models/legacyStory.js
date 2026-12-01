
const { validateStory } = require('./story');

function literal(raw) {
    if (/^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) && Number.isFinite(Number(raw))) return Number(raw);
    if (raw === 'true' || raw === 'false') return raw === 'true';
    if (/^"(?:[^"\\]|\\.)*"$/s.test(raw)) {
        try { return JSON.parse(raw); } catch { return undefined; }
    }
}

function readEffect(raw) {
    const parsed = /^([A-Za-z_]\w*)\s*(?:([=+*/-])\s*(.+))?$/s.exec(raw?.trim());
    if (!parsed) return undefined;
    const [, variable, symbol, value] = parsed;
    if (!symbol) return null;
    if (symbol === '=' && value.toLowerCase() === 'input') return { variable, operation: 'input' };
    const parsedValue = literal(value);
    if (parsedValue === undefined || (symbol !== '=' && typeof parsedValue !== 'number')) return undefined;
    return { variable, operation: symbol === '=' ? 'initialize' : symbol, value: parsedValue };
}

function readRule(raw) {
    const fields = /^(.*),([^,]*),([^,]*)$/s.exec(raw ?? '');
    if (!fields) return;
    const [, expression, destination, flag] = fields;
    const parsed = /^\s*([A-Za-z_]\w*)\s*(===|!==|==|!=|<=|>=|[=<>])\s*(.+?)\s*$/s.exec(expression);
    if (!parsed) return;
    const [, variable, symbol, rawValue] = parsed;
    const value = literal(rawValue);
    if (value === undefined) return;
    return {
        condition: { variable, operator: symbol === '!==' ? '!=' : symbol.startsWith('=') ? '=' : symbol, value },
        target: destination.trim(),
        hide: flag.trim() === 'Hide'
    };
}

function migrateLegacy(game, pages, variables, conditions) {
    const warnings = [];
    const scenes = [];
    const byPage = new Map();
    const children = new Map();
    const hideRules = new Map();
    const warn = (code, row) => warnings.push({ code, rowId: row.pk, page: row.page_num ?? row.page_num_id });
    for (const page of pages) {
        const number = page.page_num;
        if (byPage.has(number)) warn('duplicate-page-number', page);
        const id = byPage.has(number) ? 'legacy-row-' + page.pk : 'legacy-page-' + number;
        const audio = page.nodeSound ?? '';
        if (audio && !/^https?:\/\/[^\s]+$/i.test(audio)) warn('unsupported-audio-url', page);
        const scene = {
            id, title: page.title ?? '', text: page.content ?? '', format: 'legacy-html',
            audio: /^https?:\/\/[^\s]+$/i.test(audio) ? audio : '', effects: [], choices: [],
            legacyPage: number
        };
        scenes.push(scene);
        if (!byPage.has(number)) byPage.set(number, scene);
        const siblings = children.get(page.prev_page) ?? [];
        siblings.push(scene);
        children.set(page.prev_page, siblings);
    }
    if (!scenes.length) {
        warnings.push({ code: 'missing-pages' });
        scenes.push({ id: 'legacy-empty', title: 'Start', text: '', format: 'text', audio: '', effects: [], choices: [] });
    }
    if (children.get(0)?.length !== 1 || children.get(0)[0].legacyPage !== 1) warnings.push({ code: 'unexpected-roots' });

    for (const row of variables) {
        const scene = byPage.get(row.page_num_id);
        if (!scene) { warn('orphan-variable', row); continue; }
        const parsed = readEffect(row.variable_content);
        if (parsed === undefined) warn('unsupported-variable', row);
        if (parsed) scene.effects.push(parsed);
    }
    for (const row of conditions) {
        const scene = byPage.get(row.page_num_id);
        if (!scene) { warn('orphan-condition', row); continue; }
        const rule = readRule(row.condition_content);
        if (!rule) { warn('unsupported-condition', row); continue; }
        if (rule.hide) {
            const hiddenWhen = hideRules.get(scene.id) ?? [];
            hiddenWhen.push(rule.condition);
            hideRules.set(scene.id, hiddenWhen);
        }
        if (rule.target === 'None') continue;
        const target = byPage.get(Number(rule.target));
        if (!target) { warn('missing-condition-target', row); continue; }
        scene.choices.push({
            id: 'legacy-rule-' + row.pk, target: target.id, kind: 'continue',
            label: 'Next', when: [rule.condition], hiddenWhen: []
        });
    }

    pages.forEach((page, index) => {
        const scene = scenes[index];
        if (page.prev_page !== 0 && !byPage.has(page.prev_page)) warn('missing-parent', page);
        const branches = byPage.get(page.page_num) === scene ? children.get(page.page_num) ?? [] : [];
        for (const child of branches) {
            const label = branches.length === 1 ? 'Next' : child.text;
            scene.choices.push({
                id: 'branch-' + child.id, target: child.id, kind: 'choice', label,
                when: [], hiddenWhen: hideRules.get(child.id) ?? [], concealed: label === '',
                legacyLabel: branches.length > 1
            });
        }
        if (page.skipto == null || Number(page.skipto) === -1) return;
        const target = byPage.get(Number(page.skipto));
        if (!target) { warn('missing-skip-target', page); return; }
        scene.choices.push({
            id: 'skip-' + scene.id, target: target.id, kind: 'skip',
            label: branches.length ? target.text : 'Next', when: [], hiddenWhen: [], legacyLabel: branches.length > 0
        });
    });

    return validateStory({
        version: 1, name: game.name?.trim() ? game.name : game.alias,
        start: byPage.get(1)?.id ?? scenes[0].id, scenes,
        legacy: { gameId: game.id, warnings, source: { pages, variables, conditions } }
    });
}

module.exports = { migrateLegacy };
