import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, FormEvent, ReactNode } from 'react';
import { analyze } from './analysis';
import { addManualEntity, correctEntity, displayText, entityNeedsReview, exportGraph, fields, relink, removeManualEntity, reviewEntity } from './evidence';
import type { Box, Entity, Graph } from './types';
import { draftBox, emptyBoxInputs, ManualRegion } from './ui/ManualRegion';
import type { BoxInputs } from './ui/ManualRegion';
import { useNarration } from './ui/useNarration';
import { Completeness, nearbyLabels, reviewGroups } from './ui/Completeness';
import { Research } from './ui/Research';
import './style.css';

type Section = 'workspace' | 'reader' | 'review' | 'research' | 'guide';
const samples = {
  standard: { path: 'demo.png', name: 'Community repair intake.png', type: 'image/png' },
  challenge: { path: 'unseen.png', name: 'Neighborhood lending return.png', type: 'image/png' },
  privacy: { path: 'unseen.jpg', name: 'Neighborhood lending return.jpg', type: 'image/jpeg' },
} as const;

type ExportFormat = 'html' | 'json' | 'txt' | 'report';
const sections: { key: Section; label: string }[] = [
  { key: 'workspace', label: 'Workspace' },
  { key: 'reader', label: 'Accessible reader' },
  { key: 'review', label: 'Review queue' },
  { key: 'research', label: 'Research lab' },
  { key: 'guide', label: 'How it works' },
];

function Mark({ small = false }: { small?: boolean }) {
  return <svg className={small ? 'mark-small' : 'mark'} viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <path d="M9 30V8a2 2 0 0 1 2-2h12l5 5v18a1 1 0 0 1-1 1h-6M23 6v6h5" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/>
    <path d="M14 15h9m-9 5h7m-7 5h3l4 4-4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

type PagePoint = Pick<Box, 'x' | 'y'>;

function Source({ graph, imageUrl, selected, onSelect, compact = false, preview, corner, onCorner }: {
  graph: Graph; imageUrl: string; selected: string | null; onSelect: (id: string) => void; compact?: boolean;
  preview?: Box | null; corner?: PagePoint | null; onCorner?: (point: PagePoint) => void;
}) {
  const [zoom, setZoom] = useState(100);
  const well = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scroller = well.current;
    const sourcePage = page.current;
    const box = graph.entities.find(entity => entity.id === selected)?.boxes[0];
    if (!scroller || !sourcePage || !box) return;
    const viewport = scroller.getBoundingClientRect();
    const source = sourcePage.getBoundingClientRect();
    const x = source.left + source.width * (box.x + box.width / 2) / graph.width;
    const y = source.top + source.height * (box.y + box.height / 2) / graph.height;
    if (x < viewport.left || x > viewport.right) scroller.scrollLeft += x - (viewport.left + viewport.width / 2);
    if (y < viewport.top || y > viewport.bottom) scroller.scrollTop += y - (viewport.top + viewport.height / 2);
  }, [graph, selected, zoom]);
  const related = new Set(graph.links.flatMap(link => [
    ...(link.labelId === selected ? [link.valueId] : []),
    ...(link.valueId === selected ? [link.labelId] : []),
  ]));
  function boxStyle(box: Box) {
    return {
      left: 100 * box.x / graph.width + '%',
      top: 100 * box.y / graph.height + '%',
      width: 100 * box.width / graph.width + '%',
      height: 100 * box.height / graph.height + '%',
    };
  }
  return <section className={'panel source-panel' + (compact ? ' compact' : '')} aria-labelledby="source-title">
    <div className="panel-head">
      <h2 id="source-title">Original document</h2>
      <label className="inline-control">Zoom <select aria-label="Zoom" value={zoom} onChange={event => setZoom(Number(event.target.value))}>
        <option value={75}>75%</option><option value={100}>Fit</option>
        <option value={125}>125%</option><option value={150}>150%</option><option value={200}>200%</option>
      </select></label>
    </div>
    <div className="document-well" ref={well}>
      <div className={'page-image' + (onCorner ? ' picking-region' : '')} ref={page} role="group" aria-label="Document source" style={{ width: zoom + '%', maxWidth: zoom === 100 ? 'calc((var(--well-height) - 1.8rem) * ' + graph.width / graph.height + ')' : undefined }}
        onClick={onCorner ? event => {
          const bounds = event.currentTarget.getBoundingClientRect();
          onCorner({
            x: Math.max(0, Math.min(graph.width, Math.round((event.clientX - bounds.left) * graph.width / bounds.width))),
            y: Math.max(0, Math.min(graph.height, Math.round((event.clientY - bounds.top) * graph.height / bounds.height))),
          });
        } : undefined}>
        <img src={imageUrl} alt="Scanned page. Use the source text buttons to inspect individual regions." draggable={false} width={graph.width} height={graph.height} />
        {graph.entities.flatMap(entity => entity.boxes.map((box, index) => {
          const style = boxStyle(box);
          const className = 'source-box' + (entity.provenance === 'manual' ? ' manual-source' : '') +
            (selected === entity.id ? ' selected' : related.has(entity.id) ? ' related' : '');
          return index === 0
            ? <button type="button" key={entity.id} disabled={!!onCorner} className={className}
              aria-label={'Source: ' + (entity.provenance === 'manual' ? displayText(entity) : entity.text)}
              aria-pressed={selected === entity.id} style={style} onClick={() => onSelect(entity.id)} />
            : <span key={entity.id + '-' + index} className={className} style={style} aria-hidden="true" onClick={() => onSelect(entity.id)} />;
        }))}
        {preview && <div className="region-preview" aria-hidden="true" style={boxStyle(preview)} />}
        {corner && <div className="region-corner" aria-hidden="true" style={boxStyle({ ...corner, width: 0, height: 0 })} />}
      </div>
    </div>
    <p className="source-note">{onCorner ? corner ? 'Pick the opposite corner.' : 'Pick one corner of the missing text.' : 'Teal marks the selected text. A dotted outline marks linked text.'}</p>
  </section>;
}

function EntityButton({ entity, selected, onSelect }: {
  entity: Entity; selected: string | null; onSelect: (id: string) => void;
}) {
  return <button type="button" aria-pressed={selected === entity.id} onClick={() => onSelect(entity.id)} className="entity-button">
    {displayText(entity) || '(empty correction)'}{entity.provenance === 'manual' && <span className="manual-tag">Manual evidence</span>}
  </button>;
}

function DocumentContent({ graph, selected, onSelect }: {
  graph: Graph; selected: string | null; onSelect: (id: string) => void;
}) {
  const rows = fields(graph);
  const claimed = new Set(rows.flatMap(field => [field.label.id, ...field.values.map(value => value.id)]));
  const standalone = graph.entities.filter(entity => !claimed.has(entity.id));
  const ordered = [
    ...rows.map(field => ({ order: field.label.order, field })),
    ...standalone.map(entity => ({ order: entity.order, entity })),
  ].sort((a, b) => a.order - b.order);
  return <div className="reconstructed">
    {ordered.length === 0 && <p>No readable text was found on this page.</p>}
    {ordered.map(item => {
      if ('field' in item) {
        const { id, label, values, uncertain } = item.field;
        return <dl key={id} className="field">
          <dt><EntityButton entity={label} selected={selected} onSelect={onSelect} /></dt>
          {values.map(value => <dd key={value.id}><EntityButton entity={value} selected={selected} onSelect={onSelect} /></dd>)}
          {values.length === 0 && <dd className="muted">No value linked</dd>}
          {uncertain && <dd className="warning">Needs review</dd>}
        </dl>;
      }
      const { entity } = item;
      const button = <EntityButton entity={entity} selected={selected} onSelect={onSelect} />;
      return entity.type === 'header'
        ? <div key={entity.id}><h3 className="document-heading">{button}</h3>{entityNeedsReview(entity) && <p className="warning">Needs review</p>}</div>
        : <p key={entity.id} className="document-text">{button}{entity.type === 'value' ? <span className="warning">Unlinked value</span> : entityNeedsReview(entity) && <span className="warning">Needs review</span>}</p>;
    })}
  </div>;
}

function ReviewEditor({ graph, entity, onChange, onRemove }: {
  graph: Graph; entity: Entity; onChange: (graph: Graph, message: string) => void; onRemove: () => void;
}) {
  const link = graph.links.find(item => item.valueId === entity.id);
  const [text, setText] = useState(displayText(entity));
  const [type, setType] = useState(entity.type);
  const [label, setLabel] = useState(link?.labelId ?? '');
  const suggestions = type === 'value' ? nearbyLabels(graph, entity).filter(candidate => candidate.id !== link?.labelId) : [];
  const choices = graph.entities.filter(candidate => candidate.type === 'label' && candidate.id !== entity.id);
  function save(event: FormEvent) {
    event.preventDefault();
    let next = correctEntity(graph, entity.id, text, type);
    if (type === 'value') next = relink(next, entity.id, label || null);
    onChange(reviewEntity(next, entity.id), 'Correction saved.');
  }
  return <form className="editor" onSubmit={save}>
    <h3>Evidence and correction</h3>
    <dl className="evidence-meta">
      {entity.provenance === 'manual' ? <><dt>Provenance</dt><dd>Manual evidence</dd></> : <>
        <dt>OCR text</dt><dd>{entity.text}</dd>
        {entity.confidence !== null && <><dt>OCR confidence</dt><dd>{Math.round(entity.confidence * 100)}%</dd></>}
        {entity.score !== null && <><dt>Entity model score</dt><dd>{Math.round(entity.score * 100)}%</dd></>}
      </>}
      {link?.score != null && <><dt>Link model score</dt><dd>{Math.round(link.score * 100)}%</dd></>}
      <dt>Review status</dt><dd>{entity.reviewed ? 'Reviewed' : 'Unreviewed'}</dd>
    </dl>
    <label>Corrected text<textarea aria-label="Corrected text" value={text} maxLength={4000} required rows={3} onChange={event => setText(event.target.value)} /></label>
    <label>Entity type<select aria-label="Entity type" value={type} onChange={event => setType(event.target.value as Entity['type'])}>
      <option value="header">Header</option><option value="label">Label</option><option value="value">Value</option><option value="other">Other text</option>
    </select></label>
    {type === 'value' && <label>Linked label<select aria-label="Linked label" value={label} onChange={event => setLabel(event.target.value)}>
      <option value="">No linked label</option>
      {choices.map(choice => <option key={choice.id} value={choice.id}>{displayText(choice)} (region {choice.order + 1})</option>)}
    </select></label>}
    {suggestions.length > 0 && <div className="nearby-labels">
      <p className="muted">Nearby labels based on page position. Select one, then save to confirm the link.</p>
      <div className="button-row">{suggestions.map(candidate => <button key={candidate.id} type="button"
        aria-pressed={label === candidate.id} onClick={() => setLabel(candidate.id)}>{displayText(candidate)} (region {graph.entities.indexOf(candidate) + 1})</button>)}</div>
    </div>}
    <div className="button-row">
      <button className="primary" type="submit">Save correction</button>
      {entity.provenance === 'manual' ? <button type="button" onClick={onRemove}>Remove manual region</button> : <button type="button" onClick={() => {
        const next = link ? relink(graph, entity.id, link.labelId) : graph;
        onChange(reviewEntity(next, entity.id), 'Evidence marked reviewed.');
      }}>Mark reviewed</button>}
    </div>
  </form>;
}

function UsageGuide() {
  return <section className="panel prose">
    <h2>How PaperPath works</h2>
    <ol>
      <li>Open an English-language PNG, JPG or single-page PDF. Choose a legible scan of a completed form with typed entries.</li>
      <li>Select text in the reconstruction or the original page to locate its evidence.</li>
      <li>Use the review queue to correct text, change its type, or relink a value. If the scan contains text that OCR missed, add a source region using its page coordinates.</li>
      <li>Use the accessible reader with your screen reader or a compatible local speech voice, then download your preferred export.</li>
    </ol>
    <h3>From OCR to the evidence graph</h3>
    <p>OCR finds text and its position on the page. One trained model classifies regions and a second scores possible label-to-value links. The evidence graph keeps these scores, page coordinates and OCR text alongside any manual correction.</p>
    <h3>Local processing and supported documents</h3>
    <p>Document content stays in this browser tab. The application loads its tools and English language model from the same site. It does not save a copy of your upload. Download any review work you want to keep before closing the tab.</p>
    <p>Complex tables, handwriting, unusual layouts and poor scans can lead to missing or incorrect text. Scores are model estimates. Compare important details with the original page.</p>
  </section>;
}

export default function App() {
  const [section, setSection] = useState<Section>('workspace');
  const [graph, setGraph] = useState<Graph | null>(null);
  const [image, setImage] = useState<Blob | null>(null);
  const [imageUrl, setImageUrl] = useState('');
  const [spoken, setSpoken] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ message: string; fraction: number } | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [textSize, setTextSize] = useState('100');
  const [reviewFilter, setReviewFilter] = useState('missing');
  const [addingRegion, setAddingRegion] = useState(false);
  const [coordinates, setCoordinates] = useState<BoxInputs>(emptyBoxInputs);
  const [picking, setPicking] = useState(false);
  const [corner, setCorner] = useState<PagePoint | null>(null);
  const [undoRegionChange, setUndoRegionChange] = useState<Graph | null>(null);
  const addRegionButton = useRef<HTMLButtonElement>(null);
  const [format, setFormat] = useState<ExportFormat>('html');
  const task = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const didNavigate = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const queue = useMemo(() => {
    if (!graph) return [];
    const missingLabels = new Set(fields(graph).filter(field => !field.values.length).map(field => field.label.id));
    const uncertainValues = new Set(graph.links.filter(link => link.uncertain && !link.reviewed).map(link => link.valueId));
    const linkedValues = new Set(graph.links.map(link => link.valueId));
    return graph.entities.filter(entity => missingLabels.has(entity.id) || uncertainValues.has(entity.id) ||
      entityNeedsReview(entity) || (entity.type === 'value' && !entity.reviewed && !linkedValues.has(entity.id)));
  }, [graph]);

  const completeness = useMemo(() => graph ? reviewGroups(graph) : [], [graph]);

  const narrationItems = useMemo(() => {
    if (!graph) return [];
    const rows = fields(graph);
    const claimed = new Set(rows.flatMap(field => [field.label.id, ...field.values.map(value => value.id)]));
    const groups = [
      ...rows.map(field => ({ order: field.label.order, items: [
        { id: field.label.id, group: field.id, text: [field.uncertain ? 'Needs review.' : '',
          displayText(field.label), field.values.length === 0 ? 'No value linked.' : ''].filter(Boolean).join(' ') },
        ...field.values.map(value => ({ id: value.id, group: field.id,
          text: (entityNeedsReview(value) ? 'Needs review. ' : '') + displayText(value) })),
      ] })),
      ...graph.entities.filter(entity => !claimed.has(entity.id)).map(entity => ({ order: entity.order, items: [{
        id: entity.id, group: entity.id,
        text: (entityNeedsReview(entity) ? 'Needs review. ' : '') +
          (entity.type === 'value' ? 'Unlinked value. ' : '') + displayText(entity),
      }] })),
    ];
    return groups.sort((a, b) => a.order - b.order).flatMap(group => group.items);
  }, [graph]);
  const narration = useNarration(narrationItems, setSpoken, setSelected);
  const { stop: stopNarration } = narration;

  useEffect(() => {
    if (!image) { setImageUrl(''); return; }
    const url = URL.createObjectURL(image);
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);
  useEffect(() => () => task.current?.abort(), []);
  useEffect(() => {
    if (didNavigate.current) heading.current?.focus();
  }, [section]);

  function navigate(next: Section) {
    didNavigate.current = true;
    if (section === 'reader' && next !== 'reader') stopNarration();
    setSection(next);
  }

  async function open(file: File | null, demo?: keyof typeof samples) {
    if (task.current || (!file && !demo)) return;
    setError('');
    setStatus('');
    setProgress({ message: 'Opening document', fraction: 0 });
    const controller = new AbortController();
    task.current = controller;
    try {
      let input = file;
      if (demo) {
        const sample = samples[demo];
        const response = await fetch(import.meta.env.BASE_URL + 'samples/' + sample.path, { signal: controller.signal });
        if (!response.ok) throw new Error('The demonstration document could not load.');
        input = new File([await response.blob()], sample.name, { type: sample.type });
      }
      if (!input) return;
      const result = await analyze(input, controller.signal, (message, fraction) => {
        if (task.current === controller) setProgress({ message, fraction });
      });
      if (controller.signal.aborted) return;
      stopNarration();
      setGraph(result.graph);
      setReviewFilter('missing');
      setAddingRegion(false);
      setPicking(false);
      setCorner(null);
      setUndoRegionChange(null);
      setImage(result.image);
      setSelected(null);
      setStatus('Analysis complete.');
      navigate('workspace');
    } catch (problem) {
      if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : 'The document could not be processed.');
    } finally {
      if (task.current === controller) {
        task.current = null;
        setProgress(null);
      }
    }
  }

  function cancel() {
    task.current?.abort();
    task.current = null;
    setProgress(null);
    setStatus('Analysis canceled.');
  }

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void open(file);
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    if (progress) return;
    const files = event.dataTransfer.files;
    if (files.length > 1) setError('Choose one document at a time.');
    else if (files[0]) void open(files[0]);
  }

  function download() {
    if (!graph) return;
    const result = exportGraph(graph, format);
    const url = URL.createObjectURL(new Blob([result.content], { type: result.type }));
    const anchor = document.createElement('a');
    anchor.href = url;
    const base = graph.name.replace(/\.[^.]*$/, '').replace(/[^a-z0-9 _-]/gi, '-').trim() || 'paperpath';
    anchor.download = base + '.' + result.extension.replace(/^\./, '');
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('Export downloaded.');
  }

  const selection = graph?.entities.find(entity => entity.id === selected);
  const visible = completeness.find(group => group.key === reviewFilter);
  const editSelection = selection ?? graph?.entities.find(entity => entity.id === visible?.items[0]?.id);
  const selectedIndex = narrationItems.findIndex(item => item.id === selected);
  function readSelection() {
    const item = narrationItems[selectedIndex];
    if (!item) return;
    const nextGroup = narrationItems.findIndex((part, index) => index > selectedIndex && part.group !== item.group);
    const groupEnd = item.id !== item.group ? selectedIndex : nextGroup < 0 ? narrationItems.length - 1 : nextGroup - 1;
    narration.play(selectedIndex, groupEnd);
  }
  function closeRegion() {
    setAddingRegion(false);
    setPicking(false);
    setCorner(null);
    requestAnimationFrame(() => addRegionButton.current?.focus());
  }
  function pickCorner(point: PagePoint) {
    if (!corner) {
      setCorner(point);
      setStatus('First corner selected. Choose the opposite corner.');
      return;
    }
    setCoordinates({
      x: String(Math.min(point.x, corner.x)), y: String(Math.min(point.y, corner.y)),
      width: String(Math.abs(point.x - corner.x)), height: String(Math.abs(point.y - corner.y)),
    });
    setPicking(false);
    setCorner(null);
    setStatus('Coordinates selected. Review the region before saving.');
  }
  const source = (compact = false) => graph && imageUrl &&
    <Source graph={graph} imageUrl={imageUrl} selected={section === 'reader' ? spoken ?? selected : section === 'review' ? editSelection?.id ?? null : selected} onSelect={setSelected} compact={compact}
      preview={section === 'review' && addingRegion ? draftBox(coordinates, graph) : null}
      corner={section === 'review' && picking ? corner : null}
      onCorner={section === 'review' && picking ? pickCorner : undefined} />;
  const title: Record<Section, string> = {
    workspace: 'Document workspace', reader: 'Accessible reader', review: 'Review queue',
    research: 'Research lab', guide: 'How it works',
  };

  let content: ReactNode;
  if (section === 'research') content = <Research />;
  else if (section === 'guide') content = <UsageGuide />;
  else if (!graph && section !== 'workspace') {
    content = <section className="panel prose"><p>Open a document in the workspace to continue.</p>
      <button className="primary" onClick={() => navigate('workspace')}>Go to workspace</button></section>;
  } else if (!graph) {
    content = <div className="onboarding">
      <section className={'drop-zone' + (dragging ? ' dragging' : '')}
        onDragOver={event => { event.preventDefault(); if (!progress) setDragging(true); }}
        onDragLeave={event => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false); }}
        onDrop={drop} aria-labelledby="open-title">
        <div className="drop-icon"><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 22V7m0 0-5 5m5-5 5 5M7 20v5h18v-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></div>
        <h2 id="open-title">Open a document</h2>
        <p>Drop a scanned form here or choose a file.</p>
        <button className="primary" onClick={() => fileInput.current?.click()} disabled={!!progress}>Choose file</button>
        <p className="file-types">PNG, JPG or single-page PDF · English · Up to 12 MB</p>
      </section>
      <section className="panel demo">
        <div className="demo-page" aria-hidden="true"><span /><span /><span /><span /><span /></div>
        <div><h2>Try a sample form</h2><p>Explore the evidence and review tools with a fictional document.</p></div>
        <div className="button-row sample-actions">
          <button disabled={!!progress} onClick={() => void open(null, 'standard')}>Open demo</button>
          <button disabled={!!progress} onClick={() => void open(null, 'challenge')}>Try challenging form</button>
          <button disabled={!!progress} onClick={() => void open(null, 'privacy')}>Try local JPG</button>
        </div>
      </section>
    </div>;
  } else if (section === 'review') {
    content = <div className="split">
      {source()}
      <section className="panel">
        <div className="panel-head"><h2>Completeness review</h2><span className="muted">{queue.length} flagged regions</span></div>
        <div className="review-body">
          <div className="button-row region-actions">
            <button ref={addRegionButton} type="button" onClick={() => {
              setCoordinates(emptyBoxInputs); setCorner(null); setPicking(false); setAddingRegion(true);
            }}>Add missing region</button>
            {undoRegionChange && <button type="button" onClick={() => {
              setGraph(undoRegionChange); setUndoRegionChange(null); setSelected(null);
              setStatus('Manual region change undone.');
            }}>Undo region change</button>}
          </div>
          {addingRegion && <ManualRegion graph={graph} coordinates={coordinates} picking={picking}
            onChange={setCoordinates} onPick={() => { setPicking(!picking); setCorner(null); }}
            onSave={region => {
              const result = addManualEntity(graph, region);
              setUndoRegionChange(graph); setGraph(result.graph); setSelected(result.entity.id);
              closeRegion(); setStatus('Manual region added.');
            }} onCancel={closeRegion} />}
          {!addingRegion && <Completeness groups={completeness} filter={reviewFilter}
            onFilter={key => { setReviewFilter(key); setSelected(null); }} selected={editSelection?.id}
            onSelect={id => setSelected(id)} />}
          {!addingRegion && editSelection && <ReviewEditor key={[editSelection.id, editSelection.type, editSelection.correctedText, editSelection.reviewed,
            graph.links.find(link => link.valueId === editSelection.id)?.labelId].join('|')} graph={graph} entity={editSelection}
            onChange={(next, message) => { setUndoRegionChange(null); setGraph(next); setStatus(message); }}
            onRemove={() => {
              setUndoRegionChange(graph); setGraph(removeManualEntity(graph, editSelection.id)); setSelected(null);
              setStatus('Manual region removed.'); requestAnimationFrame(() => addRegionButton.current?.focus());
            }} />}
        </div>
      </section>
    </div>;
  } else if (section === 'reader') {
    content = <div className="reader-layout">
      <section className="panel reader-panel" aria-labelledby="read-title">
        <div className="panel-head"><h2 id="read-title">Read the document</h2><label className="inline-control">Text size
          <select aria-label="Text size" value={textSize} onChange={event => setTextSize(event.target.value)}><option value="100">100%</option>
            <option value="125">125%</option><option value="150">150%</option><option value="200">200%</option></select></label>
        </div>
        <div className="speech" aria-label="Narration controls" role="group">
          {!narration.voice && <p>English narration requires a voice marked local by your browser.</p>}
          <div className="button-row speech-buttons">
            <button onClick={() => narration.move(-1)} disabled={!narration.voice || narration.index === 0}>Previous</button>
            <button className="primary" onClick={() => narration.play()} disabled={!narration.voice || !narrationItems.length || narration.phase !== 'idle'}>Play</button>
            <button onClick={narration.pause} disabled={narration.phase !== 'playing'}>Pause</button>
            <button onClick={narration.resume} disabled={narration.phase !== 'paused'}>Resume</button>
            <button onClick={narration.stop} disabled={narration.phase === 'idle'}>Stop</button>
            <button onClick={() => narration.move(1)} disabled={!narration.voice || narration.index >= narrationItems.length - 1}>Next</button>
            <button onClick={readSelection} disabled={!narration.voice || selectedIndex === -1}>Read selected</button>
          </div>
          <div className="button-row">
            <label className="inline-control">Voice <select aria-label="Voice" value={narration.voice?.voiceURI ?? ''} disabled={!narration.voice || narration.phase !== 'idle'} onChange={event => narration.setVoiceURI(event.target.value)}>
              {!narration.voice && <option value="">No local English voice</option>}
              {narration.voices.map(voice => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name}</option>)}
            </select></label>
            <label className="inline-control">Speed <select aria-label="Speed" value={narration.rate} disabled={!narration.voice || narration.phase !== 'idle'} onChange={event => narration.setRate(Number(event.target.value))}>
              <option value={0.75}>0.75×</option><option value={1}>1×</option><option value={1.25}>1.25×</option><option value={1.5}>1.5×</option>
            </select></label>
          </div>
          {narration.voice && narrationItems.length > 0 && <p>
            {narration.phase === 'playing' ? 'Playing' : narration.phase === 'paused' ? 'Paused' : 'Ready'} ·
            {' '}{Math.min(narration.index + 1, narrationItems.length)} of {narrationItems.length} text regions
          </p>}
          {narration.error && <p role="alert" className="warning">{narration.error}</p>}
        </div>
        <div className="reader-text" style={{ fontSize: textSize + '%' }}><DocumentContent graph={graph} selected={spoken ?? selected} onSelect={setSelected} /></div>
      </section>
      {source(true)}
    </div>;
  } else {
    content = <div className="split">
      {source()}
      <section className="panel output-panel">
        <div className="panel-head"><h2>Reconstructed document</h2><button onClick={() => navigate('review')}>Review completeness</button></div>
        <DocumentContent graph={graph} selected={selected} onSelect={setSelected} />
      </section>
    </div>;
  }

  return <>
    <a className="skip-link" href="#main-content">Skip to workspace content</a>
    <header className="top">
      <div className="top-inner">
        <button className="brand" onClick={() => navigate('workspace')}><span className="brand-mark"><Mark small /></span>PaperPath</button>
        <nav aria-label="Application">
          {sections.map(item => <button key={item.key} aria-current={section === item.key ? 'page' : undefined}
            onClick={() => navigate(item.key)}>{item.label}{item.key === 'review' && queue.length > 0 && <span aria-hidden="true" className="nav-count">{queue.length}</span>}</button>)}
        </nav>
        <span className="privacy"><span aria-hidden="true" />Local processing</span>
      </div>
    </header>
    <main id="main-content" tabIndex={-1} className={graph && dragging ? 'replace-target' : undefined}
      onDragOver={event => {
        if (!graph || !event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        if (section === 'workspace' && !progress) setDragging(true);
      }}
      onDragLeave={event => {
        if (graph && (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget))) setDragging(false);
      }}
      onDrop={event => {
        if (!graph || !event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        if (section === 'workspace') drop(event);
      }}>
      <div className="page-head">
        <div><h1 ref={heading} tabIndex={-1}>{title[section]}</h1>
          {section === 'workspace' && <p>{graph && dragging ? 'Drop to open a new document' : graph ? graph.name : 'Every document deserves to be understood.'}</p>}
          {section === 'review' && <p>Resolve uncertain links or recover text from the original page.</p>}
          {section === 'research' && <p>Measured performance, methodology and limitations.</p>}
        </div>
        {graph && (section === 'workspace' || section === 'reader' || section === 'review') &&
          <div className="actions">
            <button onClick={() => fileInput.current?.click()} disabled={!!progress}>Open another file</button>
            <label className="visually-hidden" htmlFor="export-format">Export format</label>
            <select id="export-format" value={format} onChange={event => setFormat(event.target.value as ExportFormat)}>
              <option value="html">Accessible HTML</option><option value="json">Evidence JSON</option>
              <option value="txt">Plain text</option><option value="report">Review report</option>
            </select>
            <button className="primary" onClick={download}>Download export</button>
          </div>}
      </div>
      <input className="visually-hidden" tabIndex={-1} ref={fileInput} type="file" aria-label="Choose document"
        accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf" onChange={pick} disabled={!!progress} />
      <div className="status" role="status" aria-live="polite">{status}</div>
      {error && <p className="message error" role="alert">{error}</p>}
      {progress && <div className="message progress"><div><p role="status">{progress.message}</p>
        <progress aria-label="Analysis progress" value={Math.min(1, Math.max(0, progress.fraction))} max={1} />
      </div><button onClick={cancel}>Cancel analysis</button></div>}
      {content}
    </main>
  </>;
}

