"""Čitanje oznaka zahtjeva iz slobodnog teksta (naslovi testova, komentari, PUML)."""
import re

# Pokriva i skraćene zapise: „REQ-SW-926..929“, „REQ-031/032“ i „REQ-SW-761, 762, 764“.
_MENTION = re.compile(r"REQ-(SW-)?(\d{3,4})((?:\s*(?:\.\.|/|,)\s*(?:REQ-(?:SW-)?)?\d{3,4}(?!\d))*)")
_NEXT = re.compile(r"(\.\.|/|,)\s*(REQ-(?:SW-)?)?(\d{3,4})")
_MAX_RANGE = 60


def find_requirements(text, known):
    """Vraća poznate oznake zahtjeva redom kojim se pominju, bez ponavljanja."""
    found = {}
    for software, first, rest in _MENTION.findall(text):
        prefix = f"REQ-{software}"
        numbers = [(prefix, int(first))]
        for separator, own_prefix, number in _NEXT.findall(rest):
            previous = numbers[-1][1]
            if separator == ".." and previous < int(number) <= previous + _MAX_RANGE:
                numbers.extend((prefix, value) for value in range(previous + 1, int(number) + 1))
            else:
                numbers.append((own_prefix or prefix, int(number)))
        for own_prefix, number in numbers:
            key = f"{own_prefix}{number:03d}"
            if key in known:
                found[key] = None
    return list(found)


def rst(text):
    """Tekst iz izvora bez slučajnog RST značenja; `kod` ostaje kod."""
    parts = re.split(r"(`[^`\n]+`)", text)
    return "".join(
        f"\\ `{part}`\\ " if index % 2 and part.strip("` ") == part.strip("`") else re.sub(r"([\\`*_|])", r"\\\1", part)
        for index, part in enumerate(parts))


def heading(text, mark="="):
    return f"{text}\n{mark * max(4, len(text))}\n"


def need(kind, title, options, body):
    """RST zapis jednog Sphinx-Needs objekta."""
    lines = [f".. {kind}:: {rst(title)}"]
    lines += [f"   :{name}: {value}" for name, value in options.items() if value]
    lines += [""] + [f"   {line}".rstrip() for line in body.split("\n")]
    return "\n".join(lines) + "\n"
