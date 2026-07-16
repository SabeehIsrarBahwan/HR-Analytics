"""Provider-agnostic LLM interface.

Every concrete provider (OpenAI, Anthropic) implements this same surface, so the
rest of the application never branches on which LLM is in use. Swapping the
active chat provider is a single environment variable (LLM_PROVIDER) — see
llm/factory.py.

Embeddings are handled separately from chat: Claude has no embeddings endpoint,
so the embedding provider is independently configurable (EMBEDDING_PROVIDER,
default "openai") regardless of which provider answers chat turns.
"""
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any


@dataclass
class ToolSpec:
    """A tool definition in plain JSON Schema — both OpenAI and Anthropic
    tool-calling formats are trivial re-wrappings of this shape."""
    name: str
    description: str
    parameters: dict[str, Any]  # {"type": "object", "properties": {...}, "required": [...]}


@dataclass
class ToolCall:
    id: str
    name: str
    arguments: dict[str, Any]


@dataclass
class LLMResponse:
    text: str
    tool_calls: list[ToolCall] = field(default_factory=list)
    stop_reason: str = "end_turn"
    # Opaque, provider-native conversation state. Round-trip it back into
    # continue_with_tool_result() unchanged — callers must not inspect it.
    provider_state: Any = None


class LLMProvider(ABC):
    """One chat turn, optionally followed by one tool-result continuation.

    This POC's chat loop is intentionally single-turn (no multi-message
    conversation memory) — see README limitations. Extending to multi-turn
    history is a matter of threading `messages` through `chat()` rather than
    accepting a single `user_message`.
    """

    name: str

    @abstractmethod
    def chat(
        self,
        system: str,
        user_message: str,
        tools: list[ToolSpec] | None = None,
    ) -> LLMResponse:
        """Send one user turn (with optional tool definitions) and get a response."""

    @abstractmethod
    def continue_with_tool_result(
        self,
        provider_state: Any,
        tool_call_id: str,
        tool_name: str,
        result: str,
    ) -> LLMResponse:
        """Feed a tool's result back and get the model's final natural-language answer."""

    @abstractmethod
    def embed(self, texts: list[str]) -> list[list[float]]:
        """Embed a batch of texts for the vector store. Raises NotImplementedError
        if this provider has no embeddings endpoint (e.g. Claude)."""
