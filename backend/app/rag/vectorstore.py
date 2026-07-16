"""Thin wrapper around a local, persistent Chroma collection."""
import os

import chromadb

CHROMA_DIR = os.environ.get("CHROMA_DIR", os.path.join(os.path.dirname(__file__), "..", "..", "chroma_db"))
COLLECTION_NAME = "hr_policies"

_client = None


def get_client() -> chromadb.ClientAPI:
    global _client
    if _client is None:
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
