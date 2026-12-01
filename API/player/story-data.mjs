export const VERSION = 1;
const variableName = /^[A-Za-z_][A-Za-z0-9_]*$/;
const comparison = new Set(['=', '!=', '<', '<=', '>', '>=']);
const operations = new Set(['set', 'initialize', 'input', '+', '-', '*', '/']);
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(id);
const scalar = value => typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value);
const text = value => typeof value === 'string';
const condition = rule => rule && typeof rule.variable === 'string' && variableName.test(rule.variable)
    && comparison.has(rule.operator) && scalar(rule.value);
const effect = rule => rule && typeof rule.variable === 'string' && variableName.test(rule.variable)
    && operations.has(rule.operation) && (rule.operation === 'input' ||
        (['set', 'initialize'].includes(rule.operation) ? scalar(rule.value) : Number.isFinite(rule.value)));

export function validateStory(story) {
    const require = (valid, message) => {
        if (!valid) throw Object.assign(new Error(message), { status: 400 });
    };
    require(story?.version === VERSION && text(story.name) && story.name.trim(), 'A version 1 story with a name is required.');
    require(Array.isArray(story.scenes) && story.scenes.length > 0, 'Add at least one scene.');
    const sceneIds = new Set();
    const choiceIds = new Set();
    for (const scene of story.scenes) {
        require(scene && validId(scene.id) && !sceneIds.has(scene.id), 'Scene IDs must be valid and unique.');
        sceneIds.add(scene.id);
    }
    require(sceneIds.has(story.start), 'Choose a valid starting scene.');
    for (const scene of story.scenes) {
        const label = scene.title || scene.id;
        require(text(scene.title) && text(scene.text) && text(scene.audio)
            && ['text', 'legacy-html'].includes(scene.format), 'Invalid text or audio in ' + label + '.');
        require(!scene.audio || /^https?:\/\/[^\s]+$/i.test(scene.audio), 'Use an HTTP or HTTPS audio URL in ' + label + '.');
        require(Array.isArray(scene.effects) && scene.effects.every(effect), 'Check the state changes in ' + label + '.');
        require(Array.isArray(scene.choices), 'Invalid links in ' + label + '.');
        for (const choice of scene.choices) {
            require(choice && validId(choice.id) && !choiceIds.has(choice.id), 'Link IDs must be valid and unique.');
            choiceIds.add(choice.id);
            require(text(choice.label) && sceneIds.has(choice.target) && ['choice', 'skip', 'continue'].includes(choice.kind),
                'Check the link label and destination in ' + label + '.');
            require(Array.isArray(choice.when) && choice.when.every(condition)
                && Array.isArray(choice.hiddenWhen) && choice.hiddenWhen.every(condition)
                && (choice.concealed === undefined || typeof choice.concealed === 'boolean')
                && (choice.legacyLabel === undefined || typeof choice.legacyLabel === 'boolean'), 'Check the link conditions in ' + label + '.');
        }
    }
    require(story.legacy === undefined || (story.legacy && Array.isArray(story.legacy.warnings) &&
        story.legacy.warnings.every(warning => warning && text(warning.code) &&
            (warning.page === undefined || Number.isSafeInteger(warning.page)) &&
            (warning.rowId === undefined || Number.isSafeInteger(warning.rowId)))), 'Invalid legacy migration notes.');
    return story;
}

export function playerStory(story, start) {
    validateStory(story);
    if (start !== undefined && !story.scenes.some(scene => scene.id === start)) {
        throw Object.assign(new Error('Playtest start scene does not exist.'), { status: 400 });
    }
    return { story: { version: story.version, name: story.name, scenes: story.scenes, start: story.start }, start };
}
