
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createStory, validateStory } = require('../models/story');
const { migrateLegacy } = require('../models/legacyStory');
const { playableHtml } = require('../models/player');
const { numberStoryPages } = require('../player/runtime.mjs');

test('page numbers follow numbered titles rather than legacy link IDs', () => {
    const scenes = [
        { id: 'legacy-page-1', title: 'One', legacyPage: 1 },
        { id: 'legacy-page-2', title: 'Twenty-three', legacyPage: 2 },
        { id: 'legacy-page-44', title: 'Two', legacyPage: 44 },
        { id: 'unmarked', title: 'The garden' },
        { id: 'duplicate', title: 'Page 2' },
        { id: 'numeric', title: 'Page 3' }
    ];
    const numbers = numberStoryPages(scenes);
    assert.deepEqual(scenes.map(scene => numbers.get(scene.id)), [1, 23, 2, 4, 5, 3]);
});

test('legacy choices keep order, exclude matching children, and retain typed redirects and source rows', () => {
    const game = { id: 9, name: 'A gate', alias: 'gate' };
    const pages = [
        { pk: 1, page_num: 1, prev_page: 0, title: 'Start', content: 'Choose', skipto: -1 },
        { pk: 3, page_num: 2, prev_page: 1, content: 'Walk through', skipto: -1 },
        { pk: 2, page_num: 3, prev_page: 1, content: 'Wait', skipto: 1 }
    ];
    const variables = [
        { pk: 1, page_num_id: 1, variable_content: 'key="a,b"' },
        { pk: 2, page_num_id: 57, variable_content: 'missing' }
    ];
    const conditions = [
        { pk: 1, page_num_id: 2, condition_content: 'key!="a,b",None,Hide' },
        { pk: 2, page_num_id: 2, condition_content: 'key="a,b",3,No' }
    ];
    const story = migrateLegacy(game, pages, variables, conditions);
    assert.equal(story.start, 'legacy-page-1');
    const [initial, gate, wait] = story.scenes;
    assert.deepEqual(initial.choices.map(link => link.target), ['legacy-page-2', 'legacy-page-3']);
    assert.deepEqual(initial.effects, [{ variable: 'key', operation: 'initialize', value: 'a,b' }]);
    assert.deepEqual(initial.choices[0].hiddenWhen, [{ variable: 'key', operator: '!=', value: 'a,b' }]);
    assert.equal(gate.choices[0].kind, 'continue');
    assert.equal(gate.choices[0].target, wait.id);
    assert.equal(wait.choices[0].target, initial.id);
    assert.deepEqual(story.legacy.warnings, [{ code: 'orphan-variable', page: 57, rowId: 2 }]);
    assert.deepEqual(story.legacy.source.variables, variables);
});

test('validation rejects dangling links and offline HTML embeds story content as inert data', () => {
    const story = createStory('A gate');
    story.scenes[0].text = '</script><script>globalThis.testMarker = true</script>';
    const html = playableHtml(story);
    assert.doesNotMatch(html, /<script>globalThis\.testMarker/);
    assert.match(html, /\\u003c\/script>/);
    story.scenes[0].choices.push({ id: 'link', kind: 'choice', target: 'missing', label: '', when: [], hiddenWhen: [] });
    assert.throws(() => validateStory(story), /destination/);
});
