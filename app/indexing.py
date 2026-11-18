"""Normalize Confluence storage HTML and prepare provenance-preserving chunks."""

import hashlib
import math
import re
from dataclasses import dataclass
from html.parser import HTMLParser
from uuid import UUID, uuid4

CHUNKER_VERSION = "structure-v1"
EMBEDDING_MODEL = "local-hash-384-v1"
_WORDS = re.compile(r"\b\w+\b", re.UNICODE)


@dataclass(frozen=True)
class Block:
    kind: str
    text: str
    start: int
    end: int
    heading_path: tuple[str, ...]


@dataclass(frozen=True)
class Chunk:
    text: str
    start: int
    end: int
    heading_path: tuple[str, ...]
    token_count: int


@dataclass(frozen=True)
class PreparedPage:
    text: str
    blocks: tuple[Block, ...]
    chunks: tuple[Chunk, ...]
    source_hash: str


class _StorageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.length = 0
        self.blocks: list[Block] = []
        self.headings: list[str] = []
        self.heading_levels: list[int] = []
        self.current: list[str] = []
        self.kind: str | None = None
        self.heading_level = 0
        self.in_cell = False
        self.cells: list[str] = []
        self.code = False
        self.ignored: list[str] = []

    def _add(self, kind: str, value: str, level: int = 0):
        value = value.strip() if kind == "code" else " ".join(value.split())
        if not value:
            return
        if kind == "heading":
            while self.heading_levels and self.heading_levels[-1] >= level:
                self.heading_levels.pop()
                self.headings.pop()
            self.heading_levels.append(level)
            self.headings.append(value)
        if self.parts:
            self.parts.append("\n")
            self.length += 1
        start = self.length
        self.parts.append(value)
        self.length += len(value)
        self.blocks.append(Block(kind, value, start, start + len(value), tuple(self.headings)))

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style"}:
            self.ignored.append(tag)
            return
        if self.ignored:
            return
        if tag == "p" and (self.in_cell or self.kind == "list_item"):
            return
        if tag in {"h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "pre"}:
            self._flush()
            self.kind = {"p": "paragraph", "li": "list_item", "pre": "code"}.get(tag, "heading")
            self.heading_level = int(tag[1]) if tag.startswith("h") and len(tag) == 2 else 0
            self.code = tag == "pre"
        elif tag == "tr":
            self._flush()
            self.cells = []
        elif tag in {"th", "td"}:
            self.in_cell = True
            self.current = []
        elif tag == "br":
            self.current.append("\n" if self.code else " ")

    def handle_endtag(self, tag):
        if tag in {"script", "style"}:
            if self.ignored and self.ignored[-1] == tag:
                self.ignored.pop()
            return
        if self.ignored:
            return
        if tag == "p" and (self.in_cell or self.kind == "list_item"):
            return
        if tag in {"th", "td"}:
            self.cells.append(" ".join("".join(self.current).split()))
            self.current = []
            self.in_cell = False
        elif tag == "tr":
            self._add("table_row", " | ".join(self.cells))
            self.cells = []
        elif tag in {"h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "pre"}:
            self._flush()

    def handle_data(self, data):
        if not self.ignored:
            self.current.append(data)

    def _flush(self):
        if self.kind:
            value = "".join(self.current)
            if self.kind == "list_item":
                value = "- " + value
            self._add(self.kind, value, self.heading_level)
        self.current = []
        self.kind = None
        self.code = False


def _chunks(text: str, blocks: list[Block]) -> tuple[Chunk, ...]:
    result: list[Chunk] = []
    group: list[Block] = []

    def flush():
        if not group:
            return
        start, end = group[0].start, group[-1].end
        result.append(
            Chunk(
                text[start:end],
                start,
                end,
                group[0].heading_path,
                len(_WORDS.findall(text[start:end])),
            )
        )

    expanded = []
    for block in blocks:
        words = list(_WORDS.finditer(block.text))
        if len(words) <= 500 or block.kind == "heading":
            expanded.append(block)
            continue
        for first in range(0, len(words), 450):
            last = min(first + 500, len(words)) - 1
            start = block.start + words[first].start()
            end = block.start + words[last].end()
            expanded.append(Block(block.kind, text[start:end], start, end, block.heading_path))
            if last == len(words) - 1:
                break

    for block in expanded:
        if block.kind == "heading":
            flush()
            group = []
            continue
        count = sum(len(_WORDS.findall(item.text)) for item in group)
        if group and (
            block.heading_path != group[0].heading_path
            or count + len(_WORDS.findall(block.text)) > 500
        ):
            flush()
            overlap = group[-1:] if block.heading_path == group[0].heading_path else []
            overlap_count = len(_WORDS.findall(overlap[0].text)) if overlap else 0
            group = (
                overlap
                if overlap_count <= 75 and overlap_count + len(_WORDS.findall(block.text)) <= 500
                else []
            )
        group.append(block)
    flush()
    return tuple(result)


def prepare_page(storage: str) -> PreparedPage:
    parser = _StorageParser()
    parser.feed(storage)
    parser.close()
    parser._flush()
    text = "".join(parser.parts)
    chunks = _chunks(text, parser.blocks)
    if not chunks:
        raise ValueError("Page has no indexable content")
    return PreparedPage(
        text, tuple(parser.blocks), chunks, hashlib.sha256(storage.encode()).hexdigest()
    )


def embed(text: str) -> str:
    """Deterministic local lexical vector; model ID prevents mixing with future embeddings."""
    vector = [0.0] * 384
    for word in _WORDS.findall(text.casefold()):
        digest = hashlib.sha256(word.encode()).digest()
        vector[int.from_bytes(digest[:2], "big") % 384] += 1.0
    norm = math.sqrt(sum(value * value for value in vector))
    return "[" + ",".join(str(value / norm) for value in vector) + "]"


def index_page(
    cur,
    tenant_id: UUID,
    connection_id: UUID,
    page_id: str,
    version: int,
    title: str,
    page: PreparedPage,
) -> None:
    """Stage and activate a complete version inside the caller's import transaction."""
    cur.execute(
        """SELECT id, source_hash, active FROM document_versions
           WHERE tenant_id = %s AND connection_id = %s AND page_id = %s
             AND version = %s""",
        (tenant_id, connection_id, page_id, version),
    )
    existing = cur.fetchone()
    if existing and existing[1] == page.source_hash:
        cur.execute("UPDATE document_versions SET title = %s WHERE id = %s", (title, existing[0]))
        if existing[2]:
            return
        cur.execute(
            """UPDATE document_chunks SET active = false WHERE document_version_id IN
           (SELECT id FROM document_versions WHERE tenant_id = %s
            AND connection_id = %s AND page_id = %s AND active)""",
            (tenant_id, connection_id, page_id),
        )
        cur.execute(
            """UPDATE document_versions SET active = false WHERE tenant_id = %s
           AND connection_id = %s AND page_id = %s AND active""",
            (tenant_id, connection_id, page_id),
        )
        cur.execute(
            "UPDATE document_chunks SET active = true WHERE document_version_id = %s",
            (existing[0],),
        )
        cur.execute("UPDATE document_versions SET active = true WHERE id = %s", (existing[0],))
        return
    version_id = existing[0] if existing else uuid4()
    if existing:
        cur.execute("DELETE FROM document_chunks WHERE document_version_id = %s", (version_id,))
        cur.execute(
            """UPDATE document_versions SET title = %s, source_hash = %s,
               normalized_text = %s WHERE id = %s""",
            (title, page.source_hash, page.text, version_id),
        )
    else:
        cur.execute(
            """INSERT INTO document_versions
               (id, tenant_id, connection_id, page_id, version, title, source_hash, normalized_text)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
            (
                version_id,
                tenant_id,
                connection_id,
                page_id,
                version,
                title,
                page.source_hash,
                page.text,
            ),
        )
    for ordinal, chunk in enumerate(page.chunks):
        cur.execute(
            """INSERT INTO document_chunks
               (id, tenant_id, document_version_id, ordinal, heading_path,
                source_start, source_end, token_count, chunker_version,
                embedding_model, content, embedding)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::vector)""",
            (
                uuid4(),
                tenant_id,
                version_id,
                ordinal,
                list(chunk.heading_path),
                chunk.start,
                chunk.end,
                chunk.token_count,
                CHUNKER_VERSION,
                EMBEDDING_MODEL,
                chunk.text,
                embed(chunk.text),
            ),
        )
    cur.execute(
        """UPDATE document_chunks SET active = false WHERE document_version_id IN
           (SELECT id FROM document_versions WHERE tenant_id = %s
            AND connection_id = %s AND page_id = %s AND active)""",
        (tenant_id, connection_id, page_id),
    )
    cur.execute(
        """UPDATE document_versions SET active = false WHERE tenant_id = %s
           AND connection_id = %s AND page_id = %s AND active""",
        (tenant_id, connection_id, page_id),
    )
    cur.execute(
        "UPDATE document_chunks SET active = true WHERE document_version_id = %s", (version_id,)
    )
    cur.execute("UPDATE document_versions SET active = true WHERE id = %s", (version_id,))
