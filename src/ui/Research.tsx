import { useEffect, useState } from 'react';

type Rates = { precision: number; recall: number; f1: number };
type LinkCounts = Rates & { tp: number; fp: number; fn: number };
type Failure = { issue: string; expected?: string; predicted?: string };
type Challenge = {
  browser: string;
  platform: string;
  method: Record<string, string>;
  aggregate: {
    documents: number;
    successfulImports: number;
    wordErrorRate: { rate: number };
    entities: { macro: Rates };
    acceptedLinks: LinkCounts;
    latencyMs: { median: number; p95: number };
  };
  documents: { id: string; failureCases: Failure[] }[];
};
type Historical = {
  dataset: { counts: { test: number } };
  entities: { f1: number; baselineF1: number };
  relationships: { model: Rates; baseline: Rates };
};
type Development = {
  dataset: { developmentDocuments: number };
  historical: { relationships: { accepted: Rates } };
  selected: { relationships: { accepted: Rates; geometryBaseline: Rates } };
};
type OneScan = { wordErrorRate: number; entity: Rates; relationship: Rates };
type Artifact<T> = { status: 'loading' | 'error' } | { status: 'ready'; data: T };

const pathFor = (file: string) => import.meta.env.BASE_URL + 'research/' + file;
const percent = (value: number) => (value * 100).toFixed(1) + '%';
const milliseconds = (value: number) => Math.round(value).toLocaleString() + ' ms';

function useArtifact<T>(file: string): Artifact<T> {
  const [result, setResult] = useState<Artifact<T>>({ status: 'loading' });
  useEffect(() => {
    const controller = new AbortController();
    fetch(pathFor(file), { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error('Benchmark unavailable');
      return response.json() as Promise<T>;
    }).then(data => setResult({ status: 'ready', data })).catch(() => {
      if (!controller.signal.aborted) setResult({ status: 'error' });
    });
    return () => controller.abort();
  }, [file]);
  return result;
}

function ArtifactState({ status }: { status: 'loading' | 'error' }) {
  return status === 'loading'
    ? <p role="status">Loading benchmark results…</p>
    : <p>Benchmark artifact unavailable in this build.</p>;
}

function Download({ file, children }: { file: string; children: string }) {
  return <a href={pathFor(file)} download>{children}</a>;
}

const metrics = [
  { key: 'precision', label: 'Precision', definition: 'Share of accepted links that were correct.' },
  { key: 'recall', label: 'Recall', definition: 'Share of expected links that were correctly accepted.' },
  { key: 'f1', label: 'F1', definition: 'Harmonic mean of precision and recall.' },
] as const;

function ScoreChart({ original, audited }: { original: LinkCounts; audited: LinkCounts }) {
  return <div className="score-chart">
    {metrics.map(({ key, label, definition }) => (
      <div key={key} className="score-metric">
        <h3>{label}</h3>
        <p>{definition}</p>
        <dl>
          {([['Original', original[key]], ['Audited', audited[key]]] as const).map(([name, value]) =>
            <div className="score-line" key={name}>
              <dt>{name}</dt>
              <dd><span className={'score-track ' + (name === 'Audited' ? 'audited' : '')} aria-hidden="true">
                <span style={{ width: percent(value) }} />
              </span><strong>{percent(value)}</strong></dd>
            </div>,
          )}
        </dl>
      </div>
    ))}
  </div>;
}

function CountsTable({ original, audited }: { original: Challenge; audited: Challenge }) {
  const rows = [
    ['Correct accepted links', original.aggregate.acceptedLinks.tp, audited.aggregate.acceptedLinks.tp],
    ['Incorrect accepted links', original.aggregate.acceptedLinks.fp, audited.aggregate.acceptedLinks.fp],
    ['Missed expected links', original.aggregate.acceptedLinks.fn, audited.aggregate.acceptedLinks.fn],
    ['Entity macro F1', percent(original.aggregate.entities.macro.f1), percent(audited.aggregate.entities.macro.f1)],
    ['OCR word error rate', percent(original.aggregate.wordErrorRate.rate), percent(audited.aggregate.wordErrorRate.rate)],
    ['Median processing time (ms)', original.aggregate.latencyMs.median.toLocaleString(), audited.aggregate.latencyMs.median.toLocaleString()],
    ['95th percentile processing time (ms)', original.aggregate.latencyMs.p95.toLocaleString(), audited.aggregate.latencyMs.p95.toLocaleString()],
  ] as const;
  return <table className="metric-table evidence-table">
    <caption>Original and audited runs on the same scans</caption>
    <thead><tr><th scope="col">Measure</th><th scope="col">Original</th><th scope="col">Audited</th></tr></thead>
    <tbody>{rows.map(([name, initial, current]) => <tr key={name}>
      <th scope="row">{name}</th><td>{initial}</td><td>{current}</td>
    </tr>)}</tbody>
  </table>;
}

function FailureExamples({ challenge }: { challenge: Challenge }) {
  const examples = challenge.documents.flatMap(document => document.failureCases.map(failure => ({ ...failure, id: document.id })));
  const types = ['wrong entity type', 'missed accepted link', 'incorrect accepted link'];
  const chosen = types.flatMap(type => {
    const example = examples.find(item => item.issue === type);
    return example ? [example] : [];
  });
  if (!chosen.length) return null;
  return <details className="lab-details"><summary>Representative failures</summary>
    <ul className="failure-list">{chosen.map(failure => <li key={failure.issue}>
      <strong>{failure.issue[0].toUpperCase() + failure.issue.slice(1)}</strong> <span className="muted">· {failure.id}</span>
      {failure.expected && <p>Expected <q>{failure.expected}</q></p>}
      {failure.predicted && <p>Predicted <q>{failure.predicted}</q></p>}
    </li>)}</ul>
  </details>;
}

function ChallengeComparison() {
  const original = useArtifact<Challenge>('challenge-original.json');
  const audited = useArtifact<Challenge>('challenge-audited.json');
  const current = useArtifact<Challenge>('challenge-competition-regression.json');
  return <section className="panel prose report lab-primary" aria-labelledby="challenge-title">
    <h2 id="challenge-title">End-to-end regression challenge</h2>
    {original.status !== 'ready' || audited.status !== 'ready'
      ? <ArtifactState status={original.status === 'error' || audited.status === 'error' ? 'error' : 'loading'} />
      : <>
        <p className="lab-lede">Both runs processed {audited.data.aggregate.successfulImports} of {audited.data.aggregate.documents} independently authored synthetic scans. The suite now serves as regression evidence.</p>
        <ScoreChart original={original.data.aggregate.acceptedLinks} audited={audited.data.aggregate.acceptedLinks} />
        <CountsTable original={original.data} audited={audited.data} />
        {current.status === 'ready' && <div className="lab-insight">
          <p><strong>Competition model on these same scans</strong></p>
          <p>Accepted link precision {percent(current.data.aggregate.acceptedLinks.precision)}, recall {percent(current.data.aggregate.acceptedLinks.recall)}, and F1 {percent(current.data.aggregate.acceptedLinks.f1)}. Entity macro F1 {percent(current.data.aggregate.entities.macro.f1)}.</p>
          <p>{current.data.aggregate.acceptedLinks.tp} correct, {current.data.aggregate.acceptedLinks.fp} incorrect, and {current.data.aggregate.acceptedLinks.fn} missed expected links.</p>
          <Download file="challenge-competition-regression.json">Competition regression JSON</Download>
        </div>}
        <p className="lab-insight">OCR can read the words correctly while the model assigns them to the wrong fields or leaves associations unresolved. Accepted links exclude tentative proposals. Missed links include expected associations the model withheld.</p>
        <FailureExamples challenge={audited.data} />
        <details className="lab-details"><summary>Dataset, matching and measured environment</summary>
          <p>{audited.data.method.provenance}</p>
          <p>{audited.data.method.entity}</p>
          <p>{audited.data.method.relationship}</p>
          <p>Measured in browser build {audited.data.browser} on {audited.data.platform === 'win32' ? 'Windows' : audited.data.platform}. {audited.data.method.latency} Compare timing with care because cache and machine load vary.</p>
          <p>These synthetic fixtures do not establish performance on naturally occurring scans. Model confidence is estimated for each prediction. Precision is calculated from observed matches.</p>
        </details>
        <p className="lab-downloads"><Download file="challenge-original.json">Original run JSON</Download><Download file="challenge-audited.json">Audited run JSON</Download></p>
      </>}
  </section>;
}

function HeldOutEvidence() {
  const result = useArtifact<Challenge>('challenge-competition.json');
  return <section className="panel prose report lab-primary" aria-labelledby="held-out-title">
    <h2 id="held-out-title">Fresh independent challenge</h2>
    {result.status !== 'ready' ? <ArtifactState status={result.status} /> : <>
      <p className="lab-lede">{result.data.aggregate.successfulImports} of {result.data.aggregate.documents} synthetic scans processed after model selection.</p>
      <dl className="benchmark-cards held-out-cards">
        {metrics.map(({ key, label, definition }) => <div key={key}>
          <dt>{label}</dt><dd>{percent(result.data.aggregate.acceptedLinks[key])}</dd><p>{definition}</p>
        </div>)}
      </dl>
      <dl className="single-scan">
        <div><dt>Correct / incorrect / missed accepted links</dt>
          <dd>{result.data.aggregate.acceptedLinks.tp} / {result.data.aggregate.acceptedLinks.fp} / {result.data.aggregate.acceptedLinks.fn}</dd></div>
        <div><dt>Entity macro F1</dt><dd>{percent(result.data.aggregate.entities.macro.f1)}</dd></div>
        <div><dt>OCR word error rate</dt><dd>{percent(result.data.aggregate.wordErrorRate.rate)}</dd></div>
        <div><dt>Median processing time</dt><dd>{milliseconds(result.data.aggregate.latencyMs.median)}</dd></div>
      </dl>
      <FailureExamples challenge={result.data} />
      <details className="lab-details"><summary>Dataset, matching and measured environment</summary>
        <p>{result.data.method.provenance}</p>
        <p>{result.data.method.relationship}</p>
        <p>Measured in browser build {result.data.browser} on {result.data.platform === 'win32' ? 'Windows' : result.data.platform}. {result.data.method.latency}</p>
      </details>
      <p><Download file="challenge-competition.json">Fresh challenge JSON</Download></p>
    </>}
  </section>;
}


function DevelopmentEvidence() {
  const result = useArtifact<Development>('audit-development.json');
  return <section className="panel prose report" aria-labelledby="development-title">
    <h2 id="development-title">Development and baseline</h2>
    {result.status !== 'ready' ? <ArtifactState status={result.status} /> : <>
      <p>Model selection used {result.data.dataset.developmentDocuments} fictional documents with manually specified, OCR-like regions. This experiment measured linking independently of browser OCR.</p>
      <table className="metric-table evidence-table">
        <caption>Link scores with identical development input regions</caption>
        <thead><tr><th scope="col">Method</th><th scope="col" className="measure-head">Precision</th><th scope="col" className="measure-head">Recall</th><th scope="col">F1</th></tr></thead>
        <tbody>{([
          ['Historical model, accepted links', result.data.historical.relationships.accepted],
          ['Selected model, accepted links', result.data.selected.relationships.accepted],
          ['Selected model’s geometric baseline', result.data.selected.relationships.geometryBaseline],
        ] as const).map(([name, score]) => <tr key={name}><th scope="row">{name}</th>
          {metrics.map(({ key }) => <td key={key}>{percent(score[key])}</td>)}</tr>)}</tbody>
      </table>
      <p className="muted">The geometric baseline uses the selected classifier and eligible pairs, then chooses by distance without the learned ranking or its acceptance filter.</p>
      <p><Download file="audit-development.json">Development results JSON</Download></p>
    </>}
  </section>;
}

function HistoricalEvidence() {
  const annotated = useArtifact<Historical>('annotated.json');
  const scan = useArtifact<OneScan>('ocr.json');
  return <section className="panel prose report" aria-labelledby="historical-title">
    <h2 id="historical-title">Historical evidence</h2>
    <div className="historical-evidence">
      <div>
        <h3>Annotated-region benchmark</h3>
        {annotated.status !== 'ready' ? <ArtifactState status={annotated.status} /> : <>
          <p>{annotated.data.dataset.counts.test} held-out synthetic documents. Input regions came from annotations.</p>
          <table className="metric-table evidence-table">
            <caption>F1 by model and task</caption>
            <thead><tr><th scope="col">Task</th><th scope="col">Trained model</th><th scope="col" className="measure-head">Baseline</th></tr></thead>
            <tbody>
              <tr><th scope="row">Entity classification</th><td>{percent(annotated.data.entities.f1)}</td><td>{percent(annotated.data.entities.baselineF1)}</td></tr>
              <tr><th scope="row">Relationship prediction</th><td>{percent(annotated.data.relationships.model.f1)}</td><td>{percent(annotated.data.relationships.baseline.f1)}</td></tr>
            </tbody>
          </table>
          <p><Download file="annotated.json">Download benchmark JSON</Download></p>
        </>}
      </div>
      <div>
        <h3>One-scan OCR benchmark</h3>
        {scan.status !== 'ready' ? <ArtifactState status={scan.status} /> : <>
          <p>One fictional scan established an initial end-to-end measurement.</p>
          <dl className="single-scan">
            <div><dt>Word error rate</dt><dd>{percent(scan.data.wordErrorRate)}</dd></div>
            <div><dt>Entity F1</dt><dd>{percent(scan.data.entity.f1)}</dd></div>
            <div><dt>Relationship F1</dt><dd>{percent(scan.data.relationship.f1)}</dd></div>
          </dl>
          <p><Download file="ocr.json">Download benchmark JSON</Download></p>
        </>}
      </div>
    </div>
  </section>;
}

export function Research() {
  return <div className="research">
    <HeldOutEvidence />
    <ChallengeComparison />
    <DevelopmentEvidence />
    <HistoricalEvidence />
    <section className="panel prose report" aria-labelledby="reproduce-title">
      <h2 id="reproduce-title">Reproduce the evidence</h2>
      <details className="lab-details"><summary>Commands and attribution</summary>
        <p>From the PaperPath folder in PowerShell with Node, project dependencies, and Edge installed:</p>
        <pre className="lab-command"><code>{'npm.cmd run build\n$env:PAPERPATH_BROWSER = "msedge"\n$env:PAPERPATH_CHALLENGE_RUN = "audited"\nnode_modules/.bin/playwright.cmd test --config tests/playwright.challenge.config.ts\n$env:PAPERPATH_CHALLENGE_RUN = "competition"\nnode_modules/.bin/playwright.cmd test --config tests/playwright.challenge.config.ts'}</code></pre>
        <p>Training and model selection instructions are in <code>BENCHMARK_COMPARISON.md</code> and <code>MODEL_CARD.md</code>. PaperPath uses original fictional forms. FUNSD was excluded. <a href="https://guillaumejaume.github.io/FUNSD/work/">FUNSD terms of use</a></p>
      </details>
    </section>
  </div>;
}

