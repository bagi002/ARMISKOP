"""Sphinx-Needs dokumentacija igre (REQ-SW-1466). Izvori su YAML zahtjevi, PUML dijagrami i testovi; ovdje se ništa ne piše ručno."""
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE))

from izvori.arhitektura import write_architecture  # noqa: E402
from izvori.testovi import write_tests  # noqa: E402
from izvori.zahtjevi import STATUSES, load_requirements, write_overview, write_requirements  # noqa: E402

REPOSITORY = "https://github.com/bagi002/ARMISKOP"

project = "ARMISKOP"
author = "ARMISKOP"
release = version = os.environ.get("ARMISKOP_VERZIJA") or (ROOT / "VERSION").read_text("utf-8").strip()
language = "sr@latin"
extensions = ["sphinx_needs"]
templates_path = ["sabloni"]
exclude_patterns = ["izvori", "sabloni", "_alati", "requirements.txt"]
html_theme = "furo"
html_title = f"ARMISKOP {release}"
html_show_copyright = False
html_show_sphinx = False
html_theme_options = {"source_repository": REPOSITORY, "source_branch": "main", "source_directory": "Docs/sphinx/"}

needs_id_regex = r"^[A-Z]+-[A-Za-z0-9-]+$"
needs_id_required = True
needs_build_json = True
needs_role_need_template = "{{ id }}"
needs_types = [
    {"directive": "req", "title": "High-level zahtjev", "prefix": "REQ-", "color": "#f0b26b"},
    {"directive": "sreq", "title": "Softverski zahtjev", "prefix": "REQ-SW-", "color": "#f3d9a4"},
    {"directive": "arh", "title": "Arhitektura", "prefix": "ARH-", "color": "#a9cfc4"},
    {"directive": "test", "title": "Test", "prefix": "TEST-", "color": "#b9c6e6"},
]
needs_fields = {
    "nivo": {"description": "Nivo testa: unit, integration ili qa", "nullable": True},
    "status": {"schema": {"type": "string", "enum": list(STATUSES)}, "nullable": True},
}
needs_links = {
    "refines": {"outgoing": "Razrađuje", "incoming": "Razrađen u"},
    "pominje": {"outgoing": "Pominje", "incoming": "Pominje se u"},
    "prikazuje": {"outgoing": "Prikazuje", "incoming": "Prikazan u"},
    "provjerava": {"outgoing": "Provjerava", "incoming": "Provjeren u"},
}


# High-level zahtjev je na istoj strani sa svojim softverskim, pa se njihov spisak ne ponavlja u zaglavlju.
needs_layouts = {"zahtjev": {"grid": "simple", "layout": {
    "head": ["<<meta('type_name')>>: **<<meta('title')>>** <<meta_id()>>"], "meta": ["<<meta_all(no_links=True, exclude=['layout'])>>"]}}}


def generate(_app):
    jar = Path(os.environ.get("PLANTUML_JAR", HERE / "_alati" / "plantuml.jar"))
    if not jar.exists():
        raise RuntimeError(f"Nema PlantUML-a na {jar}. Pokreni Docs/sphinx/izgradi.sh, koji ga preuzima.")
    folders = {name: HERE / "_gen" / name for name in ("zahtjevi", "arhitektura", "testovi")}
    for folder in folders.values():
        folder.mkdir(parents=True, exist_ok=True)
        for old in folder.glob("*.rst"):
            old.unlink()
    high, software = load_requirements(ROOT / "Docs" / "requirements")
    known = {item["id"] for item in high + software}
    write_requirements(high, software, folders["zahtjevi"])
    write_architecture(ROOT / "Docs" / "architecture", known, folders["arhitektura"], jar)
    tested = write_tests(ROOT / "backend" / "test", known, folders["testovi"], REPOSITORY)
    write_overview(high, software, tested, HERE / "_gen" / "pregled.txt")


def setup(app):
    app.connect("builder-inited", generate, priority=100)
