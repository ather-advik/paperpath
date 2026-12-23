"""Train and evaluate linear browser-exportable classifiers on fictional forms."""
from collections import Counter
from itertools import product
from pathlib import Path
from statistics import median
from time import perf_counter
import argparse
import json
import math
import re

import numpy as np
import sklearn
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, confusion_matrix, f1_score
from sklearn.model_selection import GroupKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from corpus import ROOT, annotated_corpus, fonts, write_fixtures

LABELS = ["header", "label", "other", "value"]
ENTITY_SETTINGS = [.1, 1, 10]
LINK_SETTINGS = [.1, 1, 10]
SUPPORT_THRESHOLDS = [.45, .6, .75, .9]
ACCEPT_THRESHOLD = .82
AMBIGUITY_MARGIN = .12

def bounds(entity, width, height):
    boxes = entity["boxes"]
    x = min(b["x"] for b in boxes)
    y = min(b["y"] for b in boxes)
    right = max(b["x"]+b["width"] for b in boxes)
    bottom = max(b["y"]+b["height"] for b in boxes)
    return x/width, y/height, (right-x)/width, (bottom-y)/height

def entity_features(entity, box, count):
    text = entity["text"].strip()
    size = max(1, len(text))
    lines = re.findall(r"[A-Za-z]+", text)
    x, y, w, h = box
    return [x, y, w, h, min(100, size)/100, min(15, len(text.split()))/15,
            len(re.findall(r"[0-9]", text))/size, len(re.findall(r"[A-Z]", text))/size,
            sum(word[0].isupper() for word in lines)/max(1, len(lines)),
            float(text.endswith(":")), float(text.endswith((".", "!", "?"))),
            float(bool(re.search(r"[0-9].*[-/,:]|[-/,:].*[0-9]", text))),
            entity["order"]/max(1, count-1)]

def pair_features(a, b, ai, bi, probabilities, count):
    dx, dy = b[0]-a[0], b[1]-a[1]
    center_y = dy + (b[3]-a[3])/2
    return [dx, dy, abs(dx), abs(dy), abs(center_y),
            math.hypot(dx, dy), dx-a[2],
            float(abs(center_y)<.02), float(abs(dx)<.055),
            (bi-ai)/max(1,count-1), *probabilities[ai], *probabilities[bi]]

def eligible(a, b):
    dx, dy = b[0]-a[0], b[1]-a[1]
    return ((-.025 <= dx <= .72 and abs(dy) <= .034) or
            (abs(dx) <= .18 and -.012 <= dy <= .13))

def prepare(doc):
    boxes = [bounds(e, doc["width"], doc["height"]) for e in doc["entities"]]
    matrix = [entity_features(e, b, len(boxes)) for e, b in zip(doc["entities"], boxes, strict=True)]
    return boxes, matrix

def class_model(c):
    return make_pipeline(StandardScaler(), LogisticRegression(C=c, max_iter=1200, random_state=711))

def candidates(doc, boxes, probabilities, predicted_only):
    entities = doc["entities"]
    eligible_labels = [i for i, row in enumerate(probabilities)
                       if not predicted_only or np.argmax(row)==1]
    eligible_values = [i for i, row in enumerate(probabilities)
                       if not predicted_only or np.argmax(row)==3]
    refs, features = [], []
    for i, j in product(eligible_labels, eligible_values):
        if i == j or not eligible(boxes[i], boxes[j]):
            continue
        refs.append((entities[i]["id"], entities[j]["id"]))
        features.append(pair_features(boxes[i], boxes[j], entities[i]["order"], entities[j]["order"],
                                      probabilities, len(entities)))
    return refs, features

def truth(doc):
    return {(link["labelId"], link["valueId"]) for link in doc["links"]}

def pair_training(documents, probabilities):
    x, y = [], []
    for doc, probs in zip(documents, probabilities, strict=True):
        refs, features = candidates(doc, prepare(doc)[0], probs, False)
        positives = truth(doc)
        if not positives.issubset(set(refs)):
            raise ValueError(f"Candidate geometry excludes annotated links in {doc['id']}")
        x.extend(features)
        y.extend(pair in positives for pair in refs)
    return x, y

def choose_links(refs, scores, threshold, accept_threshold=ACCEPT_THRESHOLD, ambiguity_margin=AMBIGUITY_MARGIN):
    by_value = {}
    for (label, value), score in zip(refs, scores, strict=True):
        by_value.setdefault(value, []).append((label, float(score)))
    result = []
    for value, options in by_value.items():
        options.sort(key=lambda row: -row[1])
        label, score = options[0]
        margin = score - (options[1][1] if len(options)>1 else 0)
        if score >= threshold:
            result.append({"labelId":label, "valueId":value, "score": score,
                           "uncertain": score < accept_threshold or margin < ambiguity_margin})
    return result

def inferred(doc, entity_model, link_model, threshold):
    boxes, inputs = prepare(doc)
    probs = entity_model.predict_proba(inputs)
    refs, features = candidates(doc, boxes, probs, True)
    scores = link_model.predict_proba(features)[:,1] if refs else []
    return probs, choose_links(refs, scores, threshold)

def geometric_baseline(doc, probs):
    boxes, _ = prepare(doc)
    refs, features = candidates(doc, boxes, probs, True)
    return choose_links(refs, [1/(1+row[5]) for row in features], 0)

def pair_metrics(documents, outputs):
    counts = Counter()
    for doc, outputs_doc in zip(documents, outputs, strict=True):
        positives = truth(doc)
        predicted = {(p["labelId"], p["valueId"]) for p in outputs_doc}
        counts.update(tp=len(positives & predicted), fp=len(predicted - positives), fn=len(positives - predicted))
    tp, fp, fn = counts["tp"], counts["fp"], counts["fn"]
    p, r = tp/max(1,tp+fp), tp/max(1,tp+fn)
    return {"precision": p, "recall": r, "f1": 2*p*r/(p+r) if p+r else 0,
            "truePositive": tp, "falsePositive": fp, "falseNegative": fn}

def export_model(pipeline):
    scaler, model = pipeline.steps[0][1], pipeline.steps[1][1]
    return {"mean": scaler.mean_.tolist(), "scale": scaler.scale_.tolist(),
            "coefficients": model.coef_.tolist(), "intercepts": model.intercept_.tolist()}

def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, allow_nan=False) + "\n", encoding="utf-8")

def entity_heuristic(text, box):
    if box[1] < .13 and box[3] > .024:
        return "header"
    if text.endswith(":"):
        return "label"
    if text.endswith("."):
        return "other"
    return "value"

def train(font_paths):
    splits = annotated_corpus(font_paths)
    train_docs, val_docs, test_docs = (splits[split] for split in ("train","validation","test"))
    all_docs = train_docs + val_docs + test_docs
    texts = [tuple(e["text"] for e in d["entities"]) for d in all_docs]
    if len(texts) != len(set(texts)):
        raise ValueError("Duplicate document transcripts")
    if len({d["family"] for d in all_docs}) != sum(len({d["family"] for d in docs}) for docs in splits.values()):
        raise ValueError("Template leakage across splits")
    x = np.array([row for doc in train_docs for row in prepare(doc)[1]])
    y = np.array([e["type"] for doc in train_docs for e in doc["entities"]])
    groups = [d["id"] for d in train_docs for _ in d["entities"]]
    vx = [row for doc in val_docs for row in prepare(doc)[1]]
    vy = [e["type"] for doc in val_docs for e in doc["entities"]]
    entity_grid = []
    for c in ENTITY_SETTINGS:
        entity_model = class_model(c).fit(x, y)
        score = f1_score(vy, entity_model.predict(vx), average="macro")
        entity_grid.append((float(score), c, entity_model))
    _, chosen_c, entity_model = max(entity_grid, key=lambda result: result[0])
    oof = np.empty((len(x), len(LABELS)))
    for tr, va in GroupKFold(n_splits=4).split(x, y, groups):
        oof[va] = class_model(chosen_c).fit(x[tr], y[tr]).predict_proba(x[va])
    offsets = np.cumsum([len(doc["entities"]) for doc in train_docs])[:-1]
    pair_x, pair_y = pair_training(train_docs, np.split(oof, offsets))
    link_grid = []
    for c in LINK_SETTINGS:
        candidate_model = class_model(c).fit(pair_x, pair_y)
        for minimum in SUPPORT_THRESHOLDS:
            selected = [inferred(doc, entity_model, candidate_model, minimum)[1] for doc in val_docs]
            score = pair_metrics(val_docs, selected)["f1"]
            link_grid.append((score, c, minimum, candidate_model))
    _, link_c, threshold, link_model = max(link_grid, key=lambda result: (result[0],result[2]))
    model = {"schemaVersion":1, "labels": LABELS, "entity":export_model(entity_model),
             "entityFeatures":["left","top","width","height","characterCount","tokenCount",
                 "digitRatio","uppercaseRatio","titleWordRatio","trailingColon","trailingPunctuation",
                 "punctuatedNumber","order"],
             "relationshipFeatures":["dx","dy","absoluteDx","absoluteDy","absoluteCenterDy",
                 "distance","leftToRightGap","sameRow","sameColumn","orderDelta",
                 *[f"left_{label}_score" for label in LABELS], *[f"right_{label}_score" for label in LABELS]],
             "relationship":export_model(link_model), "relationshipThreshold":threshold,
             "acceptThreshold":ACCEPT_THRESHOLD, "ambiguityMargin":AMBIGUITY_MARGIN}
    write_json(ROOT / "src/ml/model.json", model)

    probabilities, results, elapsed = [], [], []
    for doc in test_docs:
        started = perf_counter()
        scores, links = inferred(doc, entity_model, link_model, threshold)
        elapsed.append((perf_counter()-started)*1000)
        probabilities.append(scores)
        results.append(links)
    true_classes = [e["type"] for doc in test_docs for e in doc["entities"]]
    test_scores = np.vstack(probabilities)
    predicted = [LABELS[i] for i in test_scores.argmax(axis=1)]
    heuristic = [entity_heuristic(e["text"], box) for doc in test_docs
                 for e, box in zip(doc["entities"], prepare(doc)[0], strict=True)]
    report = classification_report(true_classes, predicted, labels=LABELS, output_dict=True, zero_division=0)
    failures = []
    for doc, probs, links in zip(test_docs, probabilities, results, strict=True):
        by_id = {e["id"]: e["text"] for e in doc["entities"]}
        for e, row in zip(doc["entities"], probs, strict=True):
            actual = LABELS[np.argmax(row)]
            if actual != e["type"]:
                failures.append({"task":"Entity", "document":doc["id"], "text":e["text"],
                                 "expected":e["type"], "predicted":actual})
        predicted_links = {(p["labelId"],p["valueId"]) for p in links}
        for label, value in sorted(truth(doc) ^ predicted_links):
            failures.append({"task":"Relationship","document":doc["id"], "text": by_id[label] + " / " + by_id[value],
                             "expected":"linked" if (label,value) in truth(doc) else "unlinked",
                             "predicted":"linked" if (label,value) in predicted_links else "unlinked"})

    entity_abstention, link_abstention = [], []
    for cutoff in [.6, .8, .9, .95]:
        accepted = [a == b for a,b,row in zip(true_classes,predicted,test_scores,strict=True) if max(row)>=cutoff]
        entity_abstention.append({"threshold":cutoff, "coverage":len(accepted)/len(true_classes),
                                  "acceptedAccuracy":sum(accepted)/len(accepted) if accepted else None})
        accepted = [(p["labelId"],p["valueId"]) in truth(doc) for doc, links in zip(test_docs,results,strict=True)
                    for p in links if p["score"]>=cutoff and not p["uncertain"]]
        link_abstention.append({"threshold":cutoff, "coverage":len(accepted)/max(1,sum(map(len,results))),
                               "acceptedAccuracy":sum(accepted)/len(accepted) if accepted else None})
    baseline = [geometric_baseline(doc, probs) for doc, probs in zip(test_docs,probabilities,strict=True)]
    benchmark = {
        "schemaVersion":1, "dataset":{"name":"PaperPath synthetic forms", "synthetic":True,
            "counts":{split:len(docs) for split, docs in splits.items()},
            "families":{split:sorted({d["family"] for d in docs}) for split, docs in splits.items()},
            "duplicateTranscripts":0, "evaluation":"Annotated text and boxes, without OCR"},
        "entities":{"precision":report["macro avg"]["precision"],"recall":report["macro avg"]["recall"],
                    "f1":report["macro avg"]["f1-score"],"byClass":{label:report[label] for label in LABELS},
                    "confusionMatrix":confusion_matrix(true_classes,predicted,labels=LABELS).tolist(),
                    "labels":LABELS,"baselineF1":f1_score(true_classes,heuristic,average="macro")},
        "relationships":{"model":pair_metrics(test_docs,results),"baseline":pair_metrics(test_docs,baseline)},
        "abstention":{"entity":entity_abstention,"relationship":link_abstention},
        "latency":{"medianMs":median(elapsed),"p95Ms":float(np.percentile(elapsed,95)),
                   "scope":"Python annotated entities to predictions, excluding raster and OCR"},
        "failureCount":len(failures),"failures":failures[:12],
        "selection":{"entity":[{"c":c,"validationF1":score} for score,c,_ in entity_grid],
                     "relationship":[{"c":c,"threshold":t,"validationF1":score} for score,c,t,_ in link_grid],
                     "selectedEntityC":chosen_c, "selectedRelationshipC":link_c,"threshold":threshold,
                     "oofFolds":4,"scikitLearnVersion":sklearn.__version__}
    }
    write_json(ROOT / "public/research/annotated.json", benchmark)
    first = test_docs[0]
    pairs = test_scores[:len(first["entities"])]
    parity_entities = [{k:v for k,v in e.items() if k!="type"} for e in first["entities"]]
    write_json(ROOT / "public/research/parity.json",
               {"width": first["width"],"height":first["height"],"entities":parity_entities,
                "expected":{"classes":[{"type":LABELS[np.argmax(row)],"score":float(max(row))} for row in pairs],
                            "links":results[0]}})
    print(json.dumps({"entities":benchmark["entities"]["f1"],"relationships":benchmark["relationships"],
                      "testDocuments":len(test_docs),"medianInferenceMs":benchmark["latency"]["medianMs"]}))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fonts", type=Path)
    paths = fonts(parser.parse_args().fonts)
    write_fixtures(paths)
    train(paths)