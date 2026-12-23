"""Attribute the first observed failure of each gold link in a replayed OCR graph."""
from argparse import ArgumentParser
from collections import Counter
import json
from pathlib import Path
import re
from unicodedata import normalize

from numpy import exp

from audit_experiment import estimate, link_inputs, logits, prepare
from corpus import ROOT
from train import bounds, write_json


def overlap(a, b):
    ax, ay, aw, ah = a
    bx, by, bw, bh = b
    return max(0, min(ax + aw, bx + bw) - max(ax, bx)) * max(0, min(ay + ah, by + bh) - max(ay, by))


def iou(a, b):
    area = overlap(a, b)
    return area / max(1e-15, a[2] * a[3] + b[2] * b[3] - area)


def alignment(gold_boxes, boxes):
    options = [
        (-score, i, j) for i, gold in enumerate(gold_boxes) for j, found in enumerate(boxes)
        if (score := iou(gold, found)) >= .5
    ]
    matches = {}
    used = set()
    for _, i, j in sorted(options):
        if i not in matches and j not in used:
            matches[i] = j
            used.add(j)
    return matches


def words(text):
    return set(re.findall(r"\w+", normalize("NFKC", text).casefold()))


def absent_cause(expected, expected_box, entities, boxes):
    if any(
        overlap(expected_box, box) / max(1e-15, box[2] * box[3]) >= .3
        and words(expected).intersection(words(entity["text"]))
        for entity, box in zip(entities, boxes, strict=True)
    ):
        return "region grouping or geometry mismatch"
    return "OCR omission or unmatched text/geometry"


def geometry(a, b, mode):
    dx, dy = b[0] - a[0], b[1] - a[1]
    narrow = (-.025 <= dx <= .72 and abs(dy) <= .034) or (abs(dx) <= .18 and -.012 <= dy <= .13)
    wide = (-.025 <= dx <= .78 and abs(dy + (b[3] - a[3]) / 2) <= .05) or (abs(dx) <= .21 and -.012 <= dy <= .18)
    return narrow or (mode == "wide" and wide)


def diagnose(model, truth, graph):
    entities = graph["entities"]
    gold = truth["entities"]
    by_truth_id = {entity["id"]: i for i, entity in enumerate(gold)}
    prepared = prepare(graph, model.get("documentContext", False))
    boxes, _ = prepared
    gold_boxes = [bounds(g, graph["width"], graph["height"]) for g in gold]
    matches = alignment(gold_boxes, boxes)
    mode = model.get("candidateGeometry", "historical")
    if entities:
        probabilities, replay_links = estimate(model, graph, prepared)
        actual_links = [(link["labelId"], link["valueId"], link["uncertain"]) for link in graph["links"]]
        expected_links = [(link["labelId"], link["valueId"], link["uncertain"]) for link in replay_links]
        if sorted(actual_links) != sorted(expected_links):
            raise ValueError(f"Audited Python and browser links disagree for {truth['id']}")
        refs, features = link_inputs(graph, prepared, probabilities, mode, True)
        scores = 1 / (1 + exp(-logits(model["relationship"], features)[:, 0])) if refs else []
        score_by_pair = dict(zip(refs, scores, strict=True))
    else:
        score_by_pair = {}
    accepted = {(link["labelId"], link["valueId"]) for link in graph["links"] if not link["uncertain"]}
    proposed = {(link["labelId"], link["valueId"]) for link in graph["links"]}
    result = Counter()
    examples = {}
    for a_id, b_id in truth["links"]:
        a, b = by_truth_id[a_id], by_truth_id[b_id]
        if a not in matches or b not in matches:
            causes = [absent_cause(gold[i]["text"], gold_boxes[i], entities, boxes) for i in (a, b) if i not in matches]
            cause = causes[-1] if all(reason.startswith("region") for reason in causes) else "OCR omission or unmatched text/geometry"
        else:
            x, y = matches[a], matches[b]
            label, value = entities[x], entities[y]
            pair = label["id"], value["id"]
            if label["type"] != "label" or value["type"] != "value":
                cause = "semantic misclassification"
            elif pair in accepted:
                cause = "correct accepted"
            elif pair in proposed:
                cause = "confidence abstention on correct proposal"
            elif pair not in score_by_pair:
                cause = "layout outside candidate geometry" if not geometry(gold_boxes[a], gold_boxes[b], mode) else "candidate omitted after OCR geometry"
            elif any((rival != pair and rival[1] == pair[1] and score > score_by_pair[pair])
                     for rival, score in score_by_pair.items()):
                cause = "incorrect candidate ranking"
            else:
                cause = "score below proposal threshold"
        result[cause] += 1
        if cause != "correct accepted":
            examples.setdefault(cause, {"form": truth["id"], "label": gold[a]["text"], "value": gold[b]["text"]})
    return result, examples


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    args = parser.parse_args()
    graph_data = json.loads(args.input.read_text(encoding="utf-8"))
    model = json.loads((ROOT / "ml/audit-selected.json").read_text(encoding="utf-8"))
    aggregate = Counter()
    examples = {}
    for item in graph_data:
        counts, samples = diagnose(model, item["truth"], item["graph"])
        aggregate.update(counts)
        for cause, sample in samples.items():
            examples.setdefault(cause, sample)
    report = {
        "scope": "Replay of the audited 30-scan synthetic regression suite. This suite is not an untouched holdout.",
        "method": "First failing stage per gold link with deterministic one-to-one IoU >= 0.5 endpoints. Missing endpoints are heuristic: the region/geometry category requires overlapping OCR with a shared normalized token. Unmatched text/geometry can include omitted, damaged or displaced OCR and is not definitive proof of an OCR omission.",
        "documents": len(graph_data),
        "expectedLinks": sum(aggregate.values()),
        "counts": dict(aggregate),
        "examples": examples,
    }
    write_json(ROOT / "public/research/competition-diagnostics.json", report)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
