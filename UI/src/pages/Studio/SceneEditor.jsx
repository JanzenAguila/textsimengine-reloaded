
import React, { useState } from 'react';
import Rules from './Rules';

export const sceneName = scene => scene?.title || 'Untitled scene';
const kindLabel = { choice: 'Choice', skip: 'Skip', continue: 'Conditional next' };

export function SceneLinks({ story, scene, openScene }) {
    const [filter, setFilter] = useState('all');
    const byId = new Map(story.scenes.map(item => [item.id, item]));
    const incoming = story.scenes.flatMap(from => from.choices.filter(choice => choice.target === scene.id)
        .map(choice => ({ scene: from, choice })));
    const outgoing = scene.choices.map(choice => ({ scene: byId.get(choice.target), choice }));
    const visible = links => links.filter(link => filter === 'all' || link.choice.kind === filter);
    const render = links => visible(links).map(({ scene: linked, choice }) => <button key={choice.id} type="button"
        onClick={() => openScene(linked.id)}>
        <strong>{sceneName(linked)}</strong><span>{kindLabel[choice.kind]} · {choice.label || 'Next'}</span>
    </button>);

    return <section className="studio-card studio-map" aria-label="Scene graph">
        <div className="studio-row studio-between">
            <h2>Scene graph</h2>
            <label>Link type <select value={filter} onChange={event => setFilter(event.target.value)}>
                <option value="all">All links</option>
                {Object.entries(kindLabel).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select></label>
        </div>
        <div className="studio-graph">
            <div><h3>Incoming</h3>{visible(incoming).length ? render(incoming) : <span>None</span>}</div>
            <div className="studio-graph-current"><span>Selected scene</span><strong>{sceneName(scene)}</strong></div>
            <div><h3>Outgoing</h3>{visible(outgoing).length ? render(outgoing) : <span>None</span>}</div>
        </div>
    </section>;
}

export default function SceneEditor({ story, scene, update, makeStart, duplicate, remove }) {
    const variables = [...new Set(story.scenes.flatMap(item => item.effects.map(effect => effect.variable)).filter(Boolean))].sort();
    const changingChoice = (id, changes) => update({ choices: scene.choices.map(choice => choice.id === id ? { ...choice, ...changes } : choice) });
    function move(index, shift) {
        const choices = [...scene.choices];
        [choices[index], choices[index + shift]] = [choices[index + shift], choices[index]];
        update({ choices });
    }

    return <section className="studio-card">
        <div className="studio-row studio-between">
            <h2>Scene</h2>
            <div className="studio-row">
                {scene.id === story.start ? <span className="studio-muted">Starting scene</span>
                    : <button type="button" onClick={makeStart}>Set as start</button>}
                <button type="button" onClick={duplicate}>Duplicate scene</button>
                <button type="button" disabled={story.scenes.length === 1} onClick={remove}>Delete scene</button>
            </div>
        </div>
        <label>Scene title <input value={scene.title} onChange={event => update({ title: event.target.value })} /></label>
        <label>Scene text <textarea rows="7" value={scene.text} onChange={event => update({ text: event.target.value })} /></label>
        <p className="studio-hint">Use {'{variable}'} to display a value and {'{variable=input}'} for a player answer.</p>
        <label>Audio URL <input type="url" value={scene.audio} onChange={event => update({ audio: event.target.value })} placeholder="https://" /></label>
        <Rules title="State changes on entry" rules={scene.effects} variables={variables} effects
            onChange={effects => update({ effects })} />

        <div className="studio-row studio-between studio-links-heading">
            <h3>Outgoing links</h3>
            <button type="button" onClick={() => update({ choices: [...scene.choices, {
                id: crypto.randomUUID(), label: '', target: story.scenes.find(item => item.id !== scene.id)?.id ?? scene.id,
                kind: 'choice', when: [], hiddenWhen: []
            }] })}>Add link</button>
        </div>
        {!scene.choices.length && <p className="studio-hint">This scene ends the current path.</p>}
        {scene.choices.map((choice, index) => <div className="studio-link" key={choice.id}>
            <div className="studio-fields">
                <label>Link label <input value={choice.label} placeholder="Next"
                    onChange={event => changingChoice(choice.id, { label: event.target.value, concealed: false, legacyLabel: false })} /></label>
                <label>Destination <select value={choice.target} onChange={event => changingChoice(choice.id, { target: event.target.value })}>
                    {story.scenes.map(item => <option key={item.id} value={item.id}>{sceneName(item)}{item.id === scene.id ? ' (this scene)' : ''}</option>)}
                </select></label>
                <label>Type <select value={choice.kind} onChange={event => changingChoice(choice.id, { kind: event.target.value })}>
                    {Object.entries(kindLabel).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select></label>
            </div>
            <Rules title="Show when all match" rules={choice.when} variables={variables}
                onChange={when => changingChoice(choice.id, { when })} />
            <Rules title="Hide when any match" rules={choice.hiddenWhen} variables={variables}
                onChange={hiddenWhen => changingChoice(choice.id, { hiddenWhen })} />
            <div className="studio-row">
                <button type="button" disabled={index === 0} onClick={() => move(index, -1)}>Move up</button>
                <button type="button" disabled={index === scene.choices.length - 1} onClick={() => move(index, 1)}>Move down</button>
                <button type="button" onClick={() => update({ choices: scene.choices.filter(item => item.id !== choice.id) })}>Remove link</button>
            </div>
        </div>)}
    </section>;
}
