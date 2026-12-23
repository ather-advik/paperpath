import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { displayText } from '../evidence';
import type { Box, EntityType, Graph } from '../types';

export const boxFields = ['x', 'y', 'width', 'height'] as const;
export type BoxInputs = Record<typeof boxFields[number], string>;
export const emptyBoxInputs: BoxInputs = { x: '', y: '', width: '', height: '' };

export function draftBox(inputs: BoxInputs, graph: Pick<Graph, 'width' | 'height'>): Box | null {
  if (boxFields.some(key => inputs[key].trim() === '')) return null;
  const { x, y, width, height } = Object.fromEntries(boxFields.map(key => [key, Number(inputs[key])])) as unknown as Box;
  if (![x, y, width, height].every(Number.isSafeInteger)
    || x < 0 || y < 0 || width < 1 || height < 1 || x + width > graph.width || y + height > graph.height) return null;
  return { x, y, width, height };
}

export function ManualRegion({ graph, coordinates, picking, onChange, onPick, onSave, onCancel }: {
  graph: Graph;
  coordinates: BoxInputs;
  picking: boolean;
  onChange: (value: BoxInputs) => void;
  onPick: () => void;
  onSave: (region: { text: string; type: EntityType; box: Box; relatedId?: string }) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState('');
  const [type, setType] = useState<EntityType>('value');
  const [relatedId, setRelatedId] = useState('');
  const [error, setError] = useState('');
  const heading = useId();
  const instructions = useId();
  const firstField = useRef<HTMLTextAreaElement>(null);
  const options = graph.entities.filter(entity => entity.type === (type === 'value' ? 'label' : 'value'));

  function save(event: FormEvent) {
    event.preventDefault();
    const trimmed = text.trim();
    const box = draftBox(coordinates, graph);
    if (!trimmed) {
      setError('Enter the text as it appears on the page.');
      firstField.current?.focus();
      return;
    }
    if (!box) {
      setError('Enter whole pixel coordinates. The region must fit completely inside the page.');
      return;
    }
    try {
      onSave({ text: trimmed, type, box, relatedId: relatedId || undefined });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save the region. Check the text and coordinates.');
    }
  }

  return <form className="editor manual-editor" aria-labelledby={heading} onSubmit={save} noValidate>
    <h3 id={heading}>Add source region</h3>
    <p>Enter text you can see on the original page. PaperPath records your addition as manual evidence.</p>
    <label>Region text<textarea ref={firstField} autoFocus required maxLength={4000} rows={3}
      value={text} onChange={event => setText(event.target.value)} /></label>
    <label>Region type<select value={type} onChange={event => { setType(event.target.value as EntityType); setRelatedId(''); }}>
      <option value="value">Value</option><option value="label">Label</option><option value="header">Header</option><option value="other">Other text</option>
    </select></label>
    {(type === 'label' || type === 'value') && <label>{type === 'value' ? 'Linked label' : 'Linked value'}
      <select aria-label={type === 'value' ? 'Linked label' : 'Linked value'} value={relatedId} onChange={event => setRelatedId(event.target.value)}>
        <option value="">No link</option>
        {options.map(entity => <option key={entity.id} value={entity.id}>
          {displayText(entity)} (region {entity.order + 1}){type === 'label' && graph.links.some(link => link.valueId === entity.id) ? ' · replaces existing link' : ''}
        </option>)}
      </select>
    </label>}
    <fieldset className="manual-box">
      <legend>Page coordinates</legend>
      <p id={instructions}>Use pixels from the top left of the {graph.width} × {graph.height} page. Zoom does not change these numbers.</p>
      <button type="button" aria-pressed={picking} onClick={onPick}>{picking ? 'Cancel corner selection' : 'Pick two corners on page'}</button>
      <div className="coordinate-grid">
        {boxFields.map(key => <label key={key}>{key === 'x' || key === 'y' ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1)}
          <input type="number" inputMode="numeric" required min={key === 'width' || key === 'height' ? 1 : 0} step={1}
            max={key === 'x' || key === 'width' ? graph.width : graph.height} value={coordinates[key]}
            aria-describedby={instructions}
            onChange={event => { setError(''); onChange({ ...coordinates, [key]: event.target.value }); }} />
        </label>)}
      </div>
    </fieldset>
    {error && <p className="message error" role="alert">{error}</p>}
    <div className="button-row">
      <button type="submit" className="primary">Save region</button>
      <button type="button" onClick={onCancel}>Cancel addition</button>
    </div>
  </form>;
}

