"""Testovi iz backend/test kao Sphinx-Needs objekti povezani sa zahtjevima koje pominju."""
import re

from .veze import find_requirements, heading, need, rst

LEVELS = {
    "unit": ("Unit testovi", "Pravila i funkcije bez baze i bez ekrana."),
    "integration": ("Integracioni testovi", "Servisi, API i kraj poteza nad pravom SQLite bazom."),
    "qa": ("QA testovi", "Ono što igrač vidi i radi: iscrtani ekrani, tokovi, stilovi i tekst."),
}
_TEST_NAME = re.compile(r"""\b(?:test|it)\(\s*(['"`])((?:\\.|(?!\1).)+)\1""", re.S)


def write_tests(folder, known, out, repository):
    tested = set()
    for level, (title, description) in LEVELS.items():
        content = [heading(title), description, ""]
        for path in sorted((folder / level).glob("*.test.js")):
            source = path.read_text("utf-8")
            name = path.name.removesuffix(".test.js")
            cases = [re.sub(r"\\(.)", r"\1", text) for _, text in _TEST_NAME.findall(source)]
            links = find_requirements(source, known)
            tested.update(links)
            body = f"`Izvor <{repository}/blob/main/backend/test/{level}/{path.name}>`__\n\n" + "\n".join(f"- {rst(case)}" for case in cases)
            content.append(need("test", name, {
                "id": f"TEST-{name}", "nivo": level, "provjerava": ", ".join(links)
            }, body))
        (out / f"{level}.rst").write_text("\n".join(content), "utf-8")
    toc = "\n".join(f"   {level}" for level in LEVELS)
    (out / "index.rst").write_text(f"{heading('Testovi')}\n.. toctree::\n   :maxdepth: 1\n\n{toc}\n", "utf-8")
    return tested
