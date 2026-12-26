"""Iscrtava cjeline PUML dijagrama i povezuje ih sa zahtjevima koje prikazuju."""
import hashlib
import subprocess
from collections import Counter

from .dijagrami import build_sections
from .veze import find_requirements, heading, need

DIAGRAMS = {
    "blok": ("block_diagram.puml", "Blok dijagram", "Od čega se igra sastoji i šta sa čim razgovara."),
    "klase": ("class_diagram.puml", "Dijagram klasa", "Moduli, tabele i komponente sa glavnim poljima i funkcijama."),
    "tok": ("runtime_diagram.puml", "Dijagram toka", "Redoslijed poziva u radnjama igrača i obradi poteza."),
}
PAGE_SIZE = 40


def render(sources, images, jar):
    """Svi dijagrami idu u jedno pokretanje PlantUML-a. Ime nosi sažetak sadržaja, pa se isti dijagram ne crta ponovo."""
    images.mkdir(parents=True, exist_ok=True)
    wanted = {f"{name}.puml" for name in sources}
    for old in images.glob("*.*"):
        if old.with_suffix(".puml").name not in wanted:
            old.unlink()
    missing = [name for name in sources if not (images / f"{name}.svg").exists()]
    for name in missing:
        (images / f"{name}.puml").write_text(sources[name], "utf-8")
    if not missing:
        return
    run = subprocess.run(["java", "-Djava.awt.headless=true", "-Xmx3g", "-jar", str(jar), "-nometadata", "-tsvg", "-nbthread", "auto", str(images)],
                         capture_output=True, text=True, check=False)
    errors = [line for line in run.stdout.splitlines() + run.stderr.splitlines() if line.startswith("Error line")]
    absent = [name for name in missing if not (images / f"{name}.svg").exists()]
    for name in missing:
        (images / f"{name}.puml").unlink()
    if run.returncode or errors or absent:
        for name in missing:
            (images / f"{name}.svg").unlink(missing_ok=True)
        details = "\n  ".join(errors + absent) or run.stderr.strip()
        raise RuntimeError(f"PlantUML nije uspio (šifra {run.returncode}):\n  {details}")


def write_architecture(folder, known, out, jar):
    sources, pages = {}, []
    for key, (filename, title, description) in DIAGRAMS.items():
        entries, seen = [], Counter()
        for section, source in build_sections((folder / filename).read_text("utf-8"), "Osnova sistema"):
            digest = hashlib.sha256(source.encode()).hexdigest()[:12]
            image = f"{key}-{digest}"
            sources[image] = source
            seen[section.title] += 1
            identity = hashlib.sha256(f"{section.title}#{seen[section.title]}".encode()).hexdigest()[:8].upper()
            links = find_requirements(f"{section.title}\n{source}", known)
            entries.append(need("arh", section.title, {"id": f"ARH-{key.upper()}-{identity}", "prikazuje": ", ".join(links)},
                                f"``{filename}``, od linije {section.line}.\n\n.. image:: slike/{image}.svg\n   :alt: {title}: dio od linije {section.line}\n   :loading: lazy"))
        parts = [entries[start:start + PAGE_SIZE] for start in range(0, len(entries), PAGE_SIZE)]
        for number, part in enumerate(parts, 1):
            (out / f"{key}-{number}.rst").write_text("\n".join([heading(f"{title} · {number}. dio od {len(parts)}"), *part]), "utf-8")
        toc = "\n".join(f"   {key}-{number}" for number in range(1, len(parts) + 1))
        (out / f"{key}.rst").write_text(f"{heading(title)}\n{description}\n\n.. toctree::\n   :maxdepth: 1\n\n{toc}\n", "utf-8")
        pages.append(key)
    render(sources, out / "slike", jar)
    toc = "\n".join(f"   {key}" for key in pages)
    (out / "index.rst").write_text(f"{heading('Arhitektura')}\nDijagrami su podijeljeni na cjeline po zahtjevima. Svaka cjelina vodi na zahtjeve koje prikazuje.\n\n"
                                   f".. toctree::\n   :maxdepth: 2\n\n{toc}\n", "utf-8")
