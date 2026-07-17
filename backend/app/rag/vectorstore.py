"""Thin wrapper around a local, persistent Chroma collection.

`chromadb` is imported lazily inside the functions rather than at module import
time so that the rest of the application (the analytics platform) can boot in
environments where chromadb isn't installed — e.g. a slim serverless deployment
where only the governed analytics APIs run and the AI assistant is disabled.
"""
import os

CHROMA_DIR = os.environ.get("CHROMA_DIR", os.path.join(os.path.dirname(__file__), "..", "..", "chroma_db"))
COLLECTION_NAME = "hr_policies"

_client = None


def get_client():
    global _client
    if _client is None:
        import chromadb  # lazy: optional dependency, only needed for the AI assistant

        _client = chromadb.PersistentClient(path=os.path.abspath(CHROMA_DIR))
    return _client


def get_collection():
    return get_client().get_or_create_collection(COLLECTION_NAME)


def reset_collection():
    """Drop and recreate the collection — used by the ingestion script so
    re-running ingest doesn't duplicate chunks."""
    client = get_client()
    try:
        client.delete_collection(COLLECTION_NAME)
    except Exception:
        pass
    return client.get_or_create_collection(COLLECTION_NAME)
