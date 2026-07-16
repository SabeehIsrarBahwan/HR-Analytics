"""Chunk & embed the sample HR policy docs into Chroma, tagging each chunk
with a `visibility` metadata field used later for RBAC filtering at retrieval
time (app/rag/retriever.py) — restricted docs are never fetched for the wrong
role, rather than relying on the model to withhold them.
"""
import os
import re

from ..llm.factory import get_embedding_provider
from .vectorstore import reset_collection

POLICIES_DIR = os.environ.get(
    "POLICIES_DIR", os.path.join(os.path.dirname(__file__), "..", "..", "data", "policies")
)

CHUNK_SIZE = 700  # chars, approximate — good enough for these short policy docs
CHUNK_OVERLAP = 100

VISIBILITY_RE = re.compile(r"^\*\*Visibility:\*\*\s*(\S+)", re.MULTILINE)


def _extract_visibility(text: str) -> str:
    match = VISIBILITY_RE.search(text)
    return match.group(1) if match else "all"


def _chunk_text(text: str) -> list[str]:
    """Split on paragraph boundaries first, then pack into ~CHUNK_SIZE chunks
    with a bit of overlap so no single fact is stranded across a chunk edge."""
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    chunks: list[str] = []
    current = ""
    for para in paragraphs:
        if len(current) + len(para) + 2 <= CHUNK_SIZE:
            current = f"{current}\n\n{para}" if current else para
        else:
            if current:
                chunks.append(current)
            # start the new chunk with the tail of the previous one for continuity
            overlap = current[-CHUNK_OVERLAP:] if current else ""
            current = f"{overlap}\n\n{para}".strip() if overlap else para
    if current:
        chunks.append(current)
    return chunks


def ingest_all() -> int:
    """Ingest every .md file in POLICIES_DIR. Returns the number of chunks written."""
    collection = reset_collection()
    embedder = get_embedding_provider()

    ids, documents, metadatas = [], [], []
    for filename in sorted(os.listdir(POLICIES_DIR)):
        if not filename.endswith(".md"):
            continue
        path = os.path.join(POLICIES_DIR, filename)
        with open(path, "r", encoding="utf-8") as f:
            text = f.read()

        visibility = _extract_visibility(text)
        for i, chunk in enumerate(_chunk_text(text)):
            ids.append(f"{filename}::{i}")
            documents.append(chunk)
            metadatas.append({"source": filename, "visibility": visibility, "chunk_index": i})

    if not documents:
        raise RuntimeError(f"No policy documents found in {POLICIES_DIR}")

    embeddings = embedder.embed(documents)
    collection.add(ids=ids, documents=documents, metadatas=metadatas, embeddings=embeddings)
    return len(documents)


if __name__ == "__main__":
    count = ingest_all()
    print(f"Ingested {count} chunks from {POLICIES_DIR} into Chroma.")
