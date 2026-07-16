"""RBAC-aware retrieval.

The RBAC boundary is enforced with a Chroma metadata `where` filter *before*
the similarity search runs — a restricted document is never fetched into the
candidate set for a role that shouldn't see it. This is a stronger guarantee
than prompting the model to "ignore" content it was handed: the content
simply isn't in the context window to begin with.
"""
from dataclasses import dataclass

from ..llm.factory import get_embedding_provider
from .vectorstore import get_collection

TOP_K = 4

# Distance thresholds are heuristic (Chroma's default embedding distance is
# squared L2) — good enough to bucket "grounded", "shaky", and "probably not
# in the corpus" for this POC's confidence signal.
CONFIDENCE_HIGH_MAX_DISTANCE = 0.55
CONFIDENCE_MEDIUM_MAX_DISTANCE = 0.9


@dataclass
class RetrievedChunk:
    text: str
    source: str
    distance: float


def _visibility_filter(role: str) -> dict | None:
    if role == "hr_admin":
        return None  # hr_admin sees both "all" and "hr_admin_only" docs
    return {"visibility": "all"}


def retrieve(query: str, role: str, top_k: int = TOP_K) -> list[RetrievedChunk]:
    embedder = get_embedding_provider()
    query_embedding = embedder.embed([query])[0]

    collection = get_collection()
    where = _visibility_filter(role)
    kwargs = {"query_embeddings": [query_embedding], "n_results": top_k}
    if where:
        kwargs["where"] = where

    results = collection.query(**kwargs)
    if not results["documents"] or not results["documents"][0]:
        return []

    return [
        RetrievedChunk(text=doc, source=meta["source"], distance=dist)
        for doc, meta, dist in zip(
            results["documents"][0], results["metadatas"][0], results["distances"][0]
        )
    ]


def confidence_for(chunks: list[RetrievedChunk]) -> str:
    if not chunks:
        return "low"
    top_distance = chunks[0].distance
    if top_distance <= CONFIDENCE_HIGH_MAX_DISTANCE:
        return "high"
    if top_distance <= CONFIDENCE_MEDIUM_MAX_DISTANCE:
        return "medium"
    return "low"
