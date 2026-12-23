"""Generate original fictional forms with document-level annotations."""
from pathlib import Path
from random import Random
import argparse
import json
import os

from PIL import Image, ImageDraw, ImageFont

WIDTH, HEIGHT = 1200, 1510
ROOT = Path(__file__).resolve().parents[1]
CATEGORIES = [
    ("Workshop registration", ["Session:", "Group:", "Arrival:", "Materials:", "Location:", "Duration:"]),
    ("Garden plot record", ["Plot code:", "Seed type:", "Check date:", "Area:", "Zone:", "Watering:"]),
    ("Activity enrollment", ["Class:", "Schedule:", "Room:", "Kit:", "Status:", "Level:"]),
    ("Equipment intake", ["Asset code:", "Condition:", "Count:", "Storage:", "Received:", "Cart:"]),
    ("Trail survey", ["Sector:", "Distance:", "Terrain:", "Time window:", "Team:", "Rating:"]),
    ("Studio booking", ["Suite:", "Slot:", "Project:", "Capacity:", "Rack:", "Access:"]),
    ("Archive handling sheet", ["Collection:", "Reference:", "Contents:", "Shelf:", "Batch:", "Next check:"]),
    ("Tool library checkout", ["Item:", "Return date:", "Loan period:", "Branch:", "Bin:", "Return route:"]),
    ("Community repair intake", ["Ticket:", "Station:", "Drop-off:", "Item type:", "Visit window:", "Parts:"]),
    ("Exhibit preparation docket", ["Display case:", "Object code:", "Mounting:", "Inspection date:", "Delivery bay:", "Assigned team:"]),
]
WORDS = ["Cedar", "Bluebird", "Harbor", "Meadow", "Juniper", "Aster", "Granite", "Sundial", "Pebble", "Clover"]
NOTES = ["This fictional form is for practice only.", "Keep a copy for your own records.",
         "Blank fields indicate unavailable information.", "Please retain this document after your visit."]
HOLDOUT_WORDS = ["Orchard", "Willow", "Old Mill", "Skylark", "Elm Annex", "Pine Court"]

def fonts(root):
    if root:
        root = Path(root)
        candidates = [(root / "arial.ttf", root / "arialbd.ttf"),
                      (root / "DejaVuSans.ttf", root / "DejaVuSans-Bold.ttf")]
    else:
        system = Path(os.environ.get("WINDIR", "/")) / "Fonts"
        linux = Path("/usr/share/fonts/truetype/dejavu")
        candidates = [(system / "arial.ttf", system / "arialbd.ttf"),
                      (linux / "DejaVuSans.ttf", linux / "DejaVuSans-Bold.ttf")]
    for regular, bold in candidates:
        if regular.is_file() and bold.is_file():
            return regular, bold
    raise FileNotFoundError("Pass --fonts with Arial or DejaVu Sans regular and bold font files")

def make_document(family, variant, font_paths, fixture=None):
    rng = Random(711 + family * 100003 + variant)
    title, fields = CATEGORIES[family]
    image = Image.new("RGB", (WIDTH, HEIGHT), "#fcfaf3")
    draw = ImageDraw.Draw(image)
    entities, links = [], []
    regular, bold = font_paths
    def add(text, kind, x, y, size):
        font = ImageFont.truetype(str(bold if kind in ("header", "label") else regular), size)
        draw.text((x, y), text, font=font, fill="#172c39", anchor="lt")
        left, top, right, bottom = draw.textbbox((x, y), text, font=font, anchor="lt")
        item = {"id": str(len(entities) + 1), "text": text, "type": kind,
                "boxes": [{"x": left, "y": top, "width": right-left, "height": bottom-top}],
                "confidence": 1, "order": 0}
        entities.append(item)
        return item["id"]

    if fixture == "unseen":
        title = "Neighborhood lending return"
        fields = ["Borrowed tool:", "Due back:", "Loan duration:", "Pickup site:", "Return locker:", "Return point:"]
        values = ["The Canal Handsaw", "January 12, 2027", "14 days", "Old Mill Branch", None, "East entrance"]
    elif fixture == "demo":
        fields = ["Repair site:", "Appointment date:", "Start time:", "Item type:", "Visit window:", "Parts:"]
        values = ["Bluebird Hall", "December 29, 2026", "09:30 AM", "Desk lamp", "Morning", ["Copper wire", "Blue switch"]]
    else:
        bank = WORDS if family < 6 else HOLDOUT_WORDS
        values = [rng.choice(bank) + " " + str(rng.randrange(1, 50)),
                  f"{rng.randrange(1,13):02}/{rng.randrange(1,29):02}/{2026+family%2}",
                  str(rng.randrange(1, 85)) + rng.choice(["", " units", " min"]),
                  rng.choice(bank),
                  None if variant % 3 == 0 else rng.choice(["Ready", "Available", "Pending"]),
                  rng.sample(bank, 2) if variant % 4 == 0 else rng.choice(bank) + " wing"]
        shift = rng.randrange(6)
        values = values[shift:] + values[:shift]
    layout = "row" if fixture == "demo" else "stack" if fixture == "unseen" else rng.choice(["row", "stack", "columns"])
    left = 80 if fixture else rng.randrange(70, 125)
    size = 32 if fixture else rng.randrange(27, 37)
    top = 80 if fixture else rng.randrange(68, 130)
    add(title.upper() if not fixture and variant % 3 == 0 else title, "header", left, top, size + 16)
    add("Fictional example" if fixture else rng.choice(NOTES), "other", left, top + 79, size - 6)
    start = top + 204
    draw.line((left, start - 30, WIDTH-left, start - 30), width=2, fill="#b7bbb3")
    for i, (field, value) in enumerate(zip(fields, values, strict=True)):
        if layout == "columns":
            x, y = left + (i % 2) * 496, start + (i // 2) * 242
        else:
            x, y = left, start + i * (143 if layout == "stack" else 126)
        x += 0 if fixture else rng.randrange(0, 10)
        if layout == "row":
            vx, vy = x + (455 if fixture else rng.randrange(370, 570)), y
        else:
            vx, vy = x + (0 if fixture else rng.randrange(0, 27)), y + 52
        colon = field if fixture or rng.random() > .24 else field.rstrip(":")
        label = add(colon, "label", x, y, size)
        if value is not None:
            for j, line in enumerate(value if isinstance(value, list) else [value]):
                answer = add(line, "value", vx, vy + j * 39, size)
                links.append({"labelId": label, "valueId": answer})
    if not fixture and variant % 3 == 1:
        # Footnote intentionally nearer to the last label than some eligible values.
        add("Read instructions before returning this form.", "other", left + 22, start + (752 if layout != "columns" else 682), size-5)
    add(rng.choice(NOTES), "other", left, 1380, size - 6)
    entities.sort(key=lambda e: (round(e["boxes"][0]["y"] / 13), e["boxes"][0]["x"]))
    for i, entity in enumerate(entities):
        entity["order"] = i
    document = {"id": fixture or f"f{family:02}-d{variant:03}", "family": title, "layout": layout,
                "width": WIDTH, "height": HEIGHT, "entities": entities, "links": links,
                "transcript": "\n".join(e["text"] for e in entities)}
    return document, image

def annotated_corpus(font_paths):
    splits = {"train": range(6), "validation": range(6, 8), "test": range(8, 10)}
    return {split: [make_document(family, variant, font_paths)[0]
                    for family in families for variant in range(16)]
            for split, families in splits.items()}

def write_fixtures(font_paths, only=None):
    output = ROOT / "public" / "samples"
    output.mkdir(parents=True, exist_ok=True)
    for name, family in [("demo", 8), ("unseen", 7)]:
        if only is not None and only != name:
            continue
        document, image = make_document(family, 900, font_paths, name)
        image.save(output / f"{name}.png", optimize=True)
        (output / f"{name}.json").write_text(json.dumps(document, indent=2) + "\n", encoding="utf-8")
        if name == "unseen":
            image.save(output / "unseen.pdf", resolution=150.0)
            image.save(output / "unseen.jpg", quality=91, optimize=True)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fonts", type=Path)
    parser.add_argument("--only", choices=["demo", "unseen"])
    args = parser.parse_args()
    write_fixtures(fonts(args.fonts), args.only)
