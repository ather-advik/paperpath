"""Compare the frozen PaperPath model with document-context models on development forms.

This experiment never reads the independently authored browser challenge fixtures.
"""
from argparse import ArgumentParser
from pathlib import Path
from statistics import median
from time import perf_counter
import json

from numpy import array, argmax, exp, vstack
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.model_selection import GroupKFold

from corpus import ROOT, annotated_corpus, fonts
from train import (
    LABELS, bounds, candidates, choose_links, class_model, eligible, entity_features,
    entity_heuristic, export_model, pair_features, pair_metrics, truth, write_json,
)

CONTEXT_FEATURES = [
    "nearestRowLeft", "nearestRowRight", "nearestColumnAbove", "nearestColumnBelow",
    "nearestLeftEndsColon", "nearestAboveEndsColon", "nearestRightEndsColon",
    "nearestBelowEndsColon",
]

# Separate template families and vocabulary. Bounding boxes deliberately describe
# OCR-like regions, rather than being measured from rendered text.
DEVELOPMENT = [
    ("Ceramics firing request", ("Shelf", "Glaze", "Firing group", "Slot", "Witness"), ("Fern Station", "Honey ash", "Round 41", "12:30 PM", "Mica Workshop")),
    ("Community walking map", ("Meeting point", "Guide", "Session", "Trail section", "Wheelchairs"), ("Garnet Plaza", "Robin Pike", "June 4, 2028", "River Gate", "Two seats")),
    ("Radio equipment transfer", ("Console", "Destination", "Pickup crew", "Pickup date", "Accessories"), ("Model Four", "East Bench", "Oak Signal", "09/24/2028", "Bridge cable")),
    ("Seed archive intake", ("Parcel", "Origin", "Treatment", "Tag", "Exchange point"), ("Speckled beans", "Driftwood Farm", "Air dried", "ARK-746", "Canopy Depot")),
]

def development_corpus():
    from random import Random
    for family, (title, labels, values) in enumerate(DEVELOPMENT):
        for variant in range(9):
            rng = Random(84063 + family * 731 + variant)
            layout = variant % 3
            entities, links = [], []
            def add(text, role, x, y, height):
                token = str(len(entities) + 1)
                width = int(len(text) * height * rng.uniform(.48, .67))
                entities.append({
                    "id": token, "type": role, "text": text, "order": len(entities),
                    "boxes": [{"x": x, "y": y, "width": width, "height": height}],
                })
                return token
            left = rng.randint(53, 137)
            top = rng.randint(45, 136)
            add(title, "header", left, top, rng.randint(34, 50))
            add("Training copy" if variant % 2 else "Please keep a duplicate.", "other", left, top + 66, 21)
            pitch = rng.randint(105, 155)
            start = top + rng.randint(140, 211)
            for i, (label, value) in enumerate(zip(labels, values, strict=True)):
                x = left + (i % 2) * 482 if layout == 2 else left
                y = start + (i // 2 if layout == 2 else i) * pitch
                suffix = ":" if rng.random() > .42 else ""
                add_id = add(label + suffix, "label", x + rng.randint(0, 7), y, rng.randint(22, 27))
                if i == 3 and variant % 2 == 0:
                    continue
                vx = x + (rng.randint(305, 500) if layout == 0 else rng.randint(0, 38))
                vy = y + (rng.randint(-5, 6) if layout == 0 else rng.randint(37, 66))
                answer = add(value, "value", vx, vy, rng.randint(19, 26))
                links.append({"labelId": add_id, "valueId": answer})
                if i == 4 and variant % 4 == 0:
                    answer = add("Second collection", "value", vx + 3, vy + 31, 21)
                    links.append({"labelId": add_id, "valueId": answer})
            add("File with the next batch.", "other", left, rng.randint(1110, 1310), 22)
            entities.sort(key=lambda ent: (round(ent["boxes"][0]["y"] / 13), ent["boxes"][0]["x"]))
            for order, entity in enumerate(entities):
                entity["order"] = order
            yield {"id": f"dev-{family}-{variant}", "family": title, "entities": entities,
                   "width": 1200, "height": 1510, "links": links}

def context_features(entities, boxes, index):
    x, y, _, h = boxes[index]
    distances = [1.0] * 4
    colon = [0.0] * 4
    for j, (ox, oy, _, oh) in enumerate(boxes):
        if j == index:
            continue
        dx = ox - x
        dy = oy - y + (oh - h) / 2
        if abs(dy) <= .025 and abs(dx) >= .035:
            slot, distance = (0 if dx < 0 else 1), abs(dx)
        elif abs(dx) <= .055 and abs(dy) >= .012:
            slot, distance = (2 if dy < 0 else 3), abs(dy)
        else:
            continue
        if distance < distances[slot]:
            distances[slot] = distance
            colon[slot] = float(entities[j]["text"].strip().endswith(":"))
    return distances + colon

def prepare(doc, contextual):
    entities = doc["entities"]
    boxes = [bounds(entity, doc["width"], doc["height"]) for entity in entities]
    matrix = [entity_features(e, b, len(boxes)) + (context_features(entities, boxes, i) if contextual else [])
              for i, (e, b) in enumerate(zip(entities, boxes, strict=True))]
    return boxes, matrix

def link_inputs(doc, prepared, probabilities, geometry, predicted_only):
    boxes, _ = prepared
    if geometry == "historical":
        return candidates(doc, boxes, probabilities, predicted_only)
    entities = doc["entities"]
    refs, features = [], []
    roles = probabilities.argmax(axis=1)
    for i, a in enumerate(boxes):
        if predicted_only and roles[i] != 1:
            continue
        for j, b in enumerate(boxes):
            if i == j or (predicted_only and roles[j] != 3):
                continue
            dx, dy = b[0] - a[0], b[1] - a[1]
            nearby = -.025 <= dx <= .78 and abs(dy + (b[3] - a[3]) / 2) <= .05
            stacked = abs(dx) <= .21 and -.012 <= dy <= .18
            if eligible(a, b) or nearby or stacked:
                refs.append((entities[i]["id"], entities[j]["id"]))
                features.append(pair_features(a, b, entities[i]["order"], entities[j]["order"], probabilities, len(entities)))
    return refs, features

def logits(parameters, matrix):
    standardized = (array(matrix) - array(parameters["mean"])) / array(parameters["scale"])
    return standardized @ array(parameters["coefficients"]).T + array(parameters["intercepts"])

def estimate(model, doc, prepared=None):
    if prepared is None:
        prepared = prepare(doc, model.get("documentContext", False))
    _, matrix = prepared
    raw = logits(model["entity"], matrix)
    scores = exp(raw - raw.max(axis=1, keepdims=True))
    probabilities = scores / scores.sum(axis=1, keepdims=True)
    refs, features = link_inputs(doc, prepared, probabilities, model.get("candidateGeometry", "historical"), True)
    scores = 1 / (1 + exp(-logits(model["relationship"], features)[:, 0])) if refs else []
    links = choose_links(refs, scores, model["relationshipThreshold"],
                         model["acceptThreshold"], model["ambiguityMargin"])
    return probabilities, links

def measure(model, docs, prepared):
    results, latency, baseline = [], [], []
    for doc, inputs in zip(docs, prepared, strict=True):
        started = perf_counter()
        probabilities, links = estimate(model, doc, inputs)
        results.append((probabilities, links))
        latency.append((perf_counter() - started) * 1000)
        refs, features = link_inputs(doc, inputs, probabilities, model.get("candidateGeometry", "historical"), True)
        baseline.append(choose_links(refs, [1/(1+features_row[5]) for features_row in features], 0))
    probabilities = vstack([p for p, _ in results])
    proposed = [links for _, links in results]
    accepted = [[link for link in links if not link["uncertain"]] for links in proposed]
    labels = [entity["type"] for doc in docs for entity in doc["entities"]]
    predicted = [LABELS[index] for index in argmax(probabilities, axis=1)]
    heuristic = [entity_heuristic(e["text"], b) for doc, (boxes, _) in zip(docs, prepared, strict=True)
                 for e, b in zip(doc["entities"], boxes, strict=True)]
    entity_report = classification_report(labels, predicted, labels=LABELS, output_dict=True, zero_division=0)
    return {
        "entities": {
            "macro": entity_report["macro avg"], "microF1": entity_report["accuracy"],
            "byClass": {label: entity_report[label] for label in LABELS},
            "confusionMatrix": confusion_matrix(labels, predicted, labels=LABELS).tolist(),
            "labels": LABELS,
            "baselineMacroF1": classification_report(labels, heuristic, labels=LABELS, output_dict=True, zero_division=0)["macro avg"]["f1-score"],
        },
        "relationships": {
            "proposed": pair_metrics(docs, proposed), "accepted": pair_metrics(docs, accepted),
            "geometryBaseline": pair_metrics(docs, baseline),
        },
        "medianInferenceMs": median(latency),
    }

def fit(docs, contextual, geometry, entity_c, link_c):
    prepared = [prepare(doc, contextual) for doc in docs]
    rows = array([row for _, matrix in prepared for row in matrix])
    labels = array([e["type"] for doc in docs for e in doc["entities"]])
    groups = [doc["family"] for doc in docs for e in doc["entities"]]
    oof = array([[0.] * len(LABELS)] * len(rows))
    for train_indices, valid_indices in GroupKFold(n_splits=3).split(rows, labels, groups):
        fold_model = class_model(entity_c).fit(rows[train_indices], labels[train_indices])
        oof[valid_indices] = fold_model.predict_proba(rows[valid_indices])
    pair_x, pair_y, offset = [], [], 0
    for doc, inputs in zip(docs, prepared, strict=True):
        count = len(doc["entities"])
        refs, features = link_inputs(doc, inputs, oof[offset:offset+count], geometry, False)
        expected = truth(doc)
        pair_x.extend(features)
        pair_y.extend(pair in expected for pair in refs)
        offset += count
    entity = class_model(entity_c).fit(rows, labels)
    relationship = class_model(link_c).fit(pair_x, pair_y)
    return export_model(entity), export_model(relationship)

def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--historical-model", type=Path, default=ROOT / "src/ml/historical-model.json")
    parser.add_argument("--output", type=Path, default=ROOT / "public/research/audit-development.json")
    parser.add_argument("--selected-model", type=Path, default=ROOT / "ml/audit-selected.json")
    args = parser.parse_args()
    historic = json.loads(args.historical_model.read_text())
    training = annotated_corpus(fonts(None))["train"]
    development = list(development_corpus())
    dev_families = {doc["family"] for doc in development}
    assert not dev_families & {doc["family"] for doc in training}
    assert len({tuple(e["text"] for e in doc["entities"]) for doc in development}) >= len(development) // 2
    historical_inputs = [prepare(doc, False) for doc in development]
    frozen = measure(historic, development, historical_inputs)
    best = (frozen["relationships"]["accepted"]["f1"], "historical", historic, frozen)
    trials = []
    minimum_precision = max(0, frozen["relationships"]["accepted"]["precision"] - .02)
    for contextual, geometry in [(False, "wide"), (True, "historical"), (True, "wide")]:
        prepared = [prepare(doc, contextual) for doc in development]
        for entity_c in (.1, 1, 10):
            entity, relationship = fit(training, contextual, geometry, entity_c, 1)
            for threshold in (.65, .75, .82, .88):
                model = {
                    **historic, "schemaVersion": 2, "documentContext": contextual, "candidateGeometry": geometry,
                    "entityFeatures": historic["entityFeatures"] + (CONTEXT_FEATURES if contextual else []),
                    "entity": entity, "relationship": relationship, "relationshipThreshold": min(.6, threshold),
                    "acceptThreshold": threshold,
                }
                result = measure(model, development, prepared)
                accepted = result["relationships"]["accepted"]
                name = f"context={contextual},geometry={geometry},C={entity_c},accept={threshold}"
                trials.append({"model": name, "accepted": accepted, "entityMacroF1": result["entities"]["macro"]["f1-score"]})
                if accepted["precision"] >= minimum_precision and accepted["f1"] > best[0]:
                    best = (accepted["f1"], name, model, result)
    write_json(args.selected_model, best[2])
    write_json(args.output, {
        "dataset": {"trainingDocuments": len(training), "developmentDocuments": len(development),
                    "developmentFamilies": sorted(dev_families), "synthetic": True,
                    "input": "Manually specified OCR-like regions; no browser OCR or challenge data"},
        "selection": "Maximize accepted relationship micro F1 with no more than two percentage points of precision loss versus frozen model. Prefer original on exact tie.",
        "winner": best[1], "historical": frozen, "selected": best[3], "trials": trials,
    })
    print(json.dumps({"winner": best[1], "historical": frozen["relationships"], "selected": best[3]["relationships"]}))

if __name__ == "__main__":
    main()

