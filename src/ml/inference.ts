import type { Box, EntityType, OcrEntity } from '../types';
import model from './model.json';

type Features = number[];
type EntityScore = { type: EntityType; score: number };
type LinkScore = { labelId: string; valueId: string; score: number; uncertain: boolean };
type LinearModel = typeof model.entity;
interface InferenceModel {
  entity: LinearModel;
  relationship: LinearModel;
  labels: string[];
  relationshipThreshold: number;
  acceptThreshold: number;
  ambiguityMargin: number;
  documentContext?: boolean;
  candidateGeometry?: string;
}
type Candidate = { labelId: string; score: number };

function normalizedBounds(entity: OcrEntity, width: number, height: number): Box {
  const x = Math.min(...entity.boxes.map(box => box.x));
  const y = Math.min(...entity.boxes.map(box => box.y));
  const right = Math.max(...entity.boxes.map(box => box.x + box.width));
  const bottom = Math.max(...entity.boxes.map(box => box.y + box.height));
  return { x: x / width, y: y / height, width: (right - x) / width, height: (bottom - y) / height };
}

export function entityFeatures(entity: OcrEntity, box: Box, count: number): Features {
  const text = entity.text.trim();
  const size = Math.max(1, [...text].length);
  const words = text.match(/[A-Za-z]+/g) ?? [];
  const wordCount = text ? text.split(/\s+/u).length : 0;
  return [
    box.x, box.y, box.width, box.height, Math.min(100, size) / 100,
    Math.min(15, wordCount) / 15,
    (text.match(/[0-9]/g)?.length ?? 0) / size,
    (text.match(/[A-Z]/g)?.length ?? 0) / size,
    words.filter(word => /^[A-Z]/.test(word)).length / Math.max(1, words.length),
    Number(text.endsWith(':')),
    Number(/[.!?]$/.test(text)),
    Number(/[0-9].*[-/,:]|[-/,:].*[0-9]/.test(text)),
    entity.order / Math.max(1, count - 1),
  ];
}

function contextFeatures(entities: OcrEntity[], boxes: Box[], index: number): Features {
  const box = boxes[index];
  const distances = [1, 1, 1, 1];
  const colons = [0, 0, 0, 0];
  boxes.forEach((other, j) => {
    if (j === index) return;
    const dx = other.x - box.x;
    const dy = other.y - box.y + (other.height - box.height) / 2;
    let slot: number;
    let distance: number;
    if (Math.abs(dy) <= .025 && Math.abs(dx) >= .035) {
      slot = dx < 0 ? 0 : 1;
      distance = Math.abs(dx);
    } else if (Math.abs(dx) <= .055 && Math.abs(dy) >= .012) {
      slot = dy < 0 ? 2 : 3;
      distance = Math.abs(dy);
    } else {
      return;
    }
    if (distance < distances[slot]) {
      distances[slot] = distance;
      colons[slot] = Number(entities[j].text.trim().endsWith(':'));
    }
  });
  return [...distances, ...colons];
}

function logits(linear: LinearModel, features: Features): number[] {
  const standardized = features.map((value, i) => (value - linear.mean[i]) / linear.scale[i]);
  return linear.coefficients.map((coefficients, i) =>
    coefficients.reduce((sum, coefficient, j) => sum + coefficient * standardized[j], linear.intercepts[i]),
  );
}

function classProbabilities(linear: LinearModel, features: Features): number[] {
  const raw = logits(linear, features);
  const maximum = Math.max(...raw);
  const exponentials = raw.map(score => Math.exp(score - maximum));
  const sum = exponentials.reduce((total, value) => total + value, 0);
  return exponentials.map(value => value / sum);
}

function eligible(a: Box, b: Box, wide: boolean): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (wide && ((-.025 <= dx && dx <= .78 && Math.abs(dy + (b.height - a.height) / 2) <= .05)
    || (Math.abs(dx) <= .21 && -.012 <= dy && dy <= .18))) {
    return true;
  }
  return (dx >= -.025 && dx <= .72 && Math.abs(dy) <= .034)
    || (Math.abs(dx) <= .18 && dy >= -.012 && dy <= .13);
}

function pairFeatures(
  a: Box, b: Box, orderDelta: number, count: number, label: Features, value: Features,
): Features {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const centerY = dy + (b.height - a.height) / 2;
  return [
    dx, dy, Math.abs(dx), Math.abs(dy), Math.abs(centerY), Math.hypot(dx, dy),
    dx - a.width, Number(Math.abs(centerY) < .02), Number(Math.abs(dx) < .055),
    orderDelta / Math.max(1, count - 1), ...label, ...value,
  ];
}

export function predictWithModel(model: InferenceModel, entities: OcrEntity[], width: number, height: number): {
  classes: EntityScore[];
  links: LinkScore[];
} {
  const count = entities.length;
  const boxes = entities.map(entity => normalizedBounds(entity, width, height));
  const probabilities = entities.map((entity, i) => {
    const features = entityFeatures(entity, boxes[i], count);
    if (model.documentContext) features.push(...contextFeatures(entities, boxes, i));
    return classProbabilities(model.entity, features);
  });
  const classes = probabilities.map(scores => {
    const score = Math.max(...scores);
    return { type: model.labels[scores.indexOf(score)] as EntityType, score };
  });
  const labels = classes.flatMap(({ type }, i) => type === 'label' ? [i] : []);
  const values = classes.flatMap(({ type }, i) => type === 'value' ? [i] : []);
  const byValue = new Map<string, Candidate[]>();
  for (const i of labels) {
    for (const j of values) {
      const a = boxes[i];
      const b = boxes[j];
      if (!eligible(a, b, model.candidateGeometry === 'wide')) continue;
      const features = pairFeatures(a, b, entities[j].order - entities[i].order, count, probabilities[i], probabilities[j]);
      const [logit] = logits(model.relationship, features);
      const candidate = { labelId: entities[i].id, score: 1 / (1 + Math.exp(-logit)) };
      const valueId = entities[j].id;
      const options = byValue.get(valueId);
      if (options) options.push(candidate);
      else byValue.set(valueId, [candidate]);
    }
  }

  const links: LinkScore[] = [];
  for (const [valueId, options] of byValue) {
    options.sort((a, b) => b.score - a.score);
    const [top, runnerUp] = options;
    const { labelId, score } = top;
    if (score < model.relationshipThreshold) continue;
    const margin = score - (runnerUp?.score ?? 0);
    links.push({ labelId, valueId, score, uncertain: score < model.acceptThreshold || margin < model.ambiguityMargin });
  }
  return { classes, links };
}

export function predict(entities: OcrEntity[], width: number, height: number) {
  return predictWithModel(model, entities, width, height);
}