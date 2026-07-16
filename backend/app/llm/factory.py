"""Provider selection — the entire point of the adapter layer.

Switching the live chat provider is one environment variable:

    export LLM_PROVIDER=openai      # default, runs in this demo
    export LLM_PROVIDER=anthropic   # code-ready, needs ANTHROPIC_API_KEY

Embeddings are selected independently (EMBEDDING_PROVIDER), since Claude has
no embeddings endpoint — the RAG pipeline always has a working embedder even
when the chat provider is Anthropic.
"""
import os

from .base import LLMProvider

_chat_provider: LLMProvider | None = None
_embedding_provider: LLMProvider | None = None


def _build(provider_name: str) -> LLMProvider:
    if provider_name == "openai":
        from .openai_provider import OpenAIProvider
        return OpenAIProvider()
    if provider_name == "anthropic":
        from .anthropic_provider import AnthropicProvider
        return AnthropicProvider()
    raise ValueError(f"Unknown LLM provider: {provider_name!r} (expected 'openai' or 'anthropic')")


def get_chat_provider() -> LLMProvider:
    global _chat_provider
    if _chat_provider is None:
        _chat_provider = _build(os.environ.get("LLM_PROVIDER", "openai"))
    return _chat_provider


def get_embedding_provider() -> LLMProvider:
    global _embedding_provider
    if _embedding_provider is None:
        _embedding_provider = _build(os.environ.get("EMBEDDING_PROVIDER", "openai"))
    return _embedding_provider
