"""High-level i softverski zahtjevi iz YAML-a kao Sphinx-Needs objekti."""
import re
from collections import Counter

import yaml

from .veze import find_requirements, heading, need, rst

STATUSES = ("Draft", "In Progress", "In Review", "Finished")


_ITEM = re.compile(r"^(?:-|\d+\))\s+")


def read_yaml(path):
    """`>` spaja redove opisa i gubi nabrajanja, pa se opis čita red po red (`|`) i slaže u describe()."""
    source = path.read_text("utf-8")
    yaml.safe_load(source)
    return yaml.safe_load(re.sub(r"(?m)^(  description: )>$", r"\1|", source))


def load_requirements(folder):
    high = read_yaml(folder / "high_level_requirements.yaml")
    software = read_yaml(folder / "software_requirements.yaml")
    validate(high, software)
    return high, software


def validate(high, software):
    """Pravila iz AGENTS.md: jedinstven ID, poznat status, opis i važeći `refines`."""
    problems = [f"{key}: ID se ponavlja" for key, count in Counter(item["id"] for item in high + software).items() if count > 1]
    parents = {item["id"] for item in high}
    for item in high + software:
        if item.get("status") not in STATUSES:
            problems.append(f"{item['id']}: nepoznat status {item.get('status')!r}")
        if not item.get("name") or not isinstance(item.get("description"), str):
            problems.append(f"{item['id']}: nedostaje naziv ili opis")
    problems += [f"{item['id']}: refines pokazuje na nepostojeći {item.get('refines')!r}" for item in software if item.get("refines") not in parents]
    if problems:
        raise ValueError("Zahtjevi nisu ispravni:\n  " + "\n  ".join(problems))


def describe(text):
    """Pasusi i nabrajanja iz YAML opisa; red bez oznake nastavlja prethodni."""
    blocks = [""]
    for line in map(str.strip, text.strip().split("\n")):
        if not line or _ITEM.match(line):
            blocks.append(line)
        else:
            blocks[-1] = f"{blocks[-1]} {line}".strip()
    return "\n\n".join(f"- {rst(_ITEM.sub('', block))}" if _ITEM.match(block) else rst(block) for block in blocks if block)


def write_overview(high, software, tested, out):
    """Koliko je softverskih zahtjeva svakog high-level zahtjeva pokriveno testom."""
    rows = [("Zahtjev", "Naziv", "Softverskih", "Sa testom")]
    for parent in high:
        children = [item["id"] for item in software if item["refines"] == parent["id"]]
        covered = sum(key in tested for key in children)
        share = f"{covered} ({covered * 100 // len(children)}%)" if children else "nema ih"
        rows.append((f":need:`{parent['id']}`", rst(parent["name"]), str(len(children)), share))
    lines = [".. list-table::", "   :header-rows: 1", "   :widths: 20 45 17 18", ""]
    for row in rows:
        lines += [f"   {'*' if index == 0 else ' '} - {cell}" for index, cell in enumerate(row)]
    out.write_text("\n".join(lines) + "\n", "utf-8")


def write_requirements(high, software, out):
    known = {item["id"] for item in software}
    pages = []
    for parent in high:
        children = [item for item in software if item["refines"] == parent["id"]]
        name = parent["id"].lower()
        content = [heading(f"{parent['id']} · {parent['name']}")]
        content.append(need("req", parent["name"], {"id": parent["id"], "status": parent["status"], "layout": "zahtjev"}, describe(parent["description"])))
        if children:
            content.append(heading("Softverski zahtjevi", "-"))
        for item in children:
            related = [key for key in find_requirements(item["description"], known) if key != item["id"]]
            content.append(need("sreq", item["name"], {
                "id": item["id"], "status": item["status"], "refines": item["refines"], "pominje": ", ".join(related)
            }, describe(item["description"])))
        (out / f"{name}.rst").write_text("\n".join(content), "utf-8")
        pages.append(name)
    toc = "\n".join(f"   {name}" for name in pages)
    (out / "index.rst").write_text(f"{heading('Zahtjevi')}\nSvaka strana počinje high-level zahtjevom, a ispod njega su softverski zahtjevi koji ga razrađuju.\n\n"
                                   f".. toctree::\n   :maxdepth: 1\n\n{toc}\n", "utf-8")
