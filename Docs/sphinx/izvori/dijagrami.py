"""Dijeli velike PUML dijagrame na cjeline po zahtjevima, jer cijeli dijagram nije čitljiv u pregledaču."""
import re
from dataclasses import dataclass, field

_HEADING = re.compile(r"^(?:(?:==|newpage)\s*(?P<section>.+?)\s*(?:==)?|'\s*(?:=+\s*)?(?P<comment>.*REQ-(?:SW-)?\d{3}.*?)(?:\s*=+)?)\s*$")
_ALIASED = re.compile(
    r'^\s*(?P<head>(?:abstract\s+)?(?:actor|participant|database|boundary|control|entity|queue|collections|component|node|cloud|'
    r'folder|frame|rectangle|storage|artifact|class|interface|enum)\s+"(?P<label>[^"]+)"\s+as\s+(?P<alias>\w+)(?:\s*<<[^>]+>>)?)')
_NAMED = re.compile(r"^\s*(?P<head>(?:abstract\s+)?(?:class|interface|enum|component|participant|database)\s+(?P<alias>\w+)(?:\s*<<[^>]+>>)?)")
_BLOCK_START = re.compile(r"\{\s*$")
_NOTE_START = re.compile(r"^\s*(?:note\s+(?:left|right|top|bottom|over)\b(?!.*:\s*\S)|legend\b)", re.I)
_NOTE_END = re.compile(r"^\s*end\s*(?:note|legend)\s*$", re.I)
_FRAME_START = re.compile(r"^\s*(?:alt|opt|loop|par|group|critical|break)\b", re.I)
_FRAME_END = re.compile(r"^\s*end\s*$", re.I)
_SKIPPED = re.compile(r"^\s*(?:@startuml|@enduml|title\b)")


@dataclass
class Section:
    title: str
    line: int
    lines: list = field(default_factory=list)


def _declaration(line):
    return _ALIASED.match(line) or _NAMED.match(line)


def split_sections(source, first_title):
    """Siječe samo na najvišem nivou: nikad usred klase, bilješke ili alt/opt okvira."""
    sections = [Section(first_title, 1)]
    depth, in_note = 0, False
    for number, line in enumerate(source.split("\n"), 1):
        if _SKIPPED.match(line):
            continue
        heading = _HEADING.match(line) if depth <= 0 and not in_note else None
        if heading:
            sections.append(Section((heading["section"] or heading["comment"]).strip(), number))
            continue
        sections[-1].lines.append(line)
        if in_note:
            in_note = not _NOTE_END.match(line)
        elif _NOTE_START.match(line):
            in_note = True
        elif _BLOCK_START.search(line) or _FRAME_START.match(line):
            depth += 1
        elif line.strip() == "}" or _FRAME_END.match(line):
            depth -= 1
    return [section for section in sections if any(line.strip() and not line.startswith("'") for line in section.lines)]


def build_sections(source, first_title):
    """Samostalne PUML cjeline; svaka dobija nazive elemenata koje koristi, a koji su opisani drugdje."""
    declared = {}
    for line in source.split("\n"):
        match = _declaration(line)
        if match:
            declared.setdefault(match["alias"], match["head"])
    result = []
    for section in split_sections(source, first_title):
        body = "\n".join(section.lines)
        words = set(re.findall(r"\w+", body))
        own = {match["alias"] for match in map(_declaration, section.lines) if match}
        borrowed = [head for alias, head in declared.items() if alias in words and alias not in own]
        result.append((section, "\n".join(["@startuml", *borrowed, body.strip("\n"), "@enduml", ""])))
    return result
