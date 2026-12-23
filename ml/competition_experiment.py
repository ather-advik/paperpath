"""Evaluate typography augmentation on annotated development forms only."""
from copy import deepcopy
import json
from random import Random

from audit_experiment import development_corpus, estimate, fit, measure, prepare
from corpus import ROOT, annotated_corpus, fonts
from train import LABELS, write_json


def augmented(documents, amount):
    copies = []
    for repeat in range(amount):
        for index, source in enumerate(documents):
            rng = Random(4381 + 1709 * repeat + index)
            doc = deepcopy(source)
            doc["id"] += f"-typography-{repeat}"
            for entity in doc["entities"]:
                original = entity["text"]
                modified = original
                if entity["type"] == "label" and rng.random() < .6:
                    modified = modified.rstrip(":")
                if entity["type"] in ("label", "value"):
                    style = rng.randrange(4)
                    if style == 0:
                        modified = modified.upper()
                    elif style == 1:
                        modified = modified.title()
                if len(modified) != len(original):
                    entity["boxes"][0]["width"] *= len(modified) / len(original)
                entity["text"] = modified
            copies.append(doc)
    return documents + copies


def evaluate(model, docs):
    return measure(model, docs, [prepare(doc, model.get("documentContext", False)) for doc in docs])


def main():
    frozen = json.loads((ROOT / "ml/audit-selected.json").read_text(encoding="utf-8"))
    training = annotated_corpus(fonts(None))["train"]
    development = list(development_corpus())
    results = {"audited": evaluate(frozen, development)}
    candidates = {}
    for name, amount, weight in (("typography-x1", 1, 1), ("typography-x2", 2, 1),
                                 ("typography-x2-regularized", 2, .25)):
        entity, relation = fit(augmented(training, amount), True, "wide", weight, 1)
        model = {**frozen, "entity": entity, "relationship": relation}
        results[name] = evaluate(model, development)
        candidates[name] = model

    baseline = results["audited"]["relationships"]["accepted"]
    viable = ["audited"] + [
        name for name in candidates
        if results[name]["relationships"]["accepted"]["precision"] >= baseline["precision"] - .02
        and results[name]["relationships"]["accepted"]["recall"] >= baseline["recall"]
    ]
    selected = max(viable, key=lambda name: results[name]["relationships"]["accepted"]["f1"])
    if selected != "audited":
        model = candidates[selected]
        write_json(ROOT / "ml/competition-candidate.json", model)
        for document in development:
            scores, links = estimate(model, document)
            if links:
                write_json(ROOT / "public/research/competition-parity.json", {
                    "width": document["width"], "height": document["height"], "entities": document["entities"],
                    "expected": {
                        "classes": [{"type": LABELS[int(row.argmax())], "score": float(row.max())} for row in scores],
                        "links": links,
                    },
                })
                break
        else:
            raise RuntimeError("No development fixture proposed a relationship")
    write_json(ROOT / "public/research/competition-development.json", {
        "trainingDocumentsBeforeAugmentation": len(training),
        "developmentDocuments": len(development),
        "scope": "Synthetic annotated regions. No browser challenge data or OCR output used for model selection.",
        "rule": "Maximize accepted micro F1 with no decline in recall and at most 2 percentage points of precision loss. Existing model wins ties.",
        "unchanged": {
            "proposalThreshold": frozen["relationshipThreshold"],
            "acceptanceThreshold": frozen["acceptThreshold"],
            "ambiguityMargin": frozen["ambiguityMargin"],
        },
        "selected": selected,
        "models": results,
    })
    for name, result in results.items():
        print(name, result["relationships"]["accepted"])
    print("Selected:", selected)


if __name__ == "__main__":
    main()
