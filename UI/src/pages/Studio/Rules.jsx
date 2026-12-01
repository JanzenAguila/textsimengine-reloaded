
import React from 'react';

function valueType(value) {
    return typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'text';
}

function ValueFields({ value, onChange, numeric = false }) {
    const type = numeric ? 'number' : valueType(value);
    return <>
        {!numeric && <label>Value type
            <select value={type} onChange={event => onChange({ number: 0, boolean: false, text: '' }[event.target.value])}>
                <option value="number">Number</option><option value="text">Text</option><option value="boolean">True / false</option>
            </select>
        </label>}
        <label>Value
            {type === 'boolean'
                ? <select value={String(value)} onChange={event => onChange(event.target.value === 'true')}>
                    <option value="true">True</option><option value="false">False</option>
                </select>
                : <input type={type} step={type === 'number' ? 'any' : undefined}
                    value={Number.isNaN(value) ? '' : value ?? ''}
                    onChange={event => onChange(type === 'number' ? event.target.valueAsNumber : event.target.value)} />}
        </label>
    </>;
}

export default function Rules({ title, rules, onChange, variables, effects = false }) {
    const [listId] = React.useState(() => 'variables-' + crypto.randomUUID());
    const options = effects ? [['set', 'Set'], ['initialize', 'Set if empty'], ['input', 'Player input'],
        ['+', 'Add'], ['-', 'Subtract'], ['*', 'Multiply'], ['/', 'Divide']]
        : [['=', 'Equals'], ['!=', 'Does not equal'], ['<', 'Less than'], ['<=', 'At most'], ['>', 'Greater than'], ['>=', 'At least']];

    function replace(index, update) {
        onChange(rules.map((rule, position) => position === index ? { ...rule, ...update } : rule));
    }

    return <div className="studio-rules">
        <div className="studio-row studio-between">
            <h4>{title}</h4>
            <button type="button" onClick={() => onChange([...rules, effects
                ? { variable: variables[0] ?? '', operation: 'set', value: 0 }
                : { variable: variables[0] ?? '', operator: '=', value: 0 }])}>
                {effects ? 'Add state change' : 'Add condition'}
            </button>
        </div>
        <datalist id={listId}>{variables.map(variable => <option key={variable} value={variable} />)}</datalist>
        {rules.map((rule, index) => <div className="studio-rule" key={index}>
            <label>Variable
                <input value={rule.variable} list={listId} placeholder="e.g. hasKey"
                    onChange={event => replace(index, { variable: event.target.value })} />
            </label>
            <label>{effects ? 'Action' : 'Comparison'}
                <select value={effects ? rule.operation : rule.operator} onChange={event => {
                    const value = event.target.value;
                    if (!effects) replace(index, { operator: value });
                    else replace(index, { operation: value, value: ['+', '-', '*', '/'].includes(value) ? 0 : rule.value ?? 0 });
                }}>
                    {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
            </label>
            {rule.operation !== 'input' && <ValueFields value={rule.value}
                numeric={['+', '-', '*', '/'].includes(rule.operation)} onChange={value => replace(index, { value })} />}
            <button type="button" className="studio-quiet" aria-label={'Remove ' + (effects ? 'state change' : 'condition')}
                onClick={() => onChange(rules.filter((_rule, position) => position !== index))}>Remove</button>
        </div>)}
    </div>;
}
