"""Anthropic (Claude) implementation of LLMProvider.

This is the "prove I know the Anthropic ecosystem" half of the adapter layer.
It is code-complete and uses the current Messages API conventions — correct
`system` parameter placement, `input_schema` tool definitions, `tool_use` /
`tool_result` content blocks, and `stop_reason` handling — but is NOT exercised
at runtime in this demo because no ANTHROPIC_API_KEY is available in this
environment (only Claude Desktop/Pro chat access, which isn't callable from
code). Set LLM_PROVIDER=anthropic and export a real key to switch to it live;
no other code changes are required.

Claude has no embeddings endpoint, so embed() intentionally raises — the RAG
pipeline's embedding provider is configured independently via
EMBEDDING_PROVIDER (see llm/factory.py), regardless of the chat provider.
"""
import os

import anthropic

from .base import LLMProvider, LLMResponse, ToolCall, ToolSpec

DEFAULT_MODEL = os.environ.get("ANTHROPIC_MODEL", "claude-opus-4-8")
MAX_TOKENS = int(os.environ.get("ANTHROPIC_MAX_TOKENS", "1024"))


def _to_anthropic_tools(tools: list[ToolSpec]) -> list[dict]:
    return [
        {
            "name": t.name,
            "description": t.description,
            "input_schema": t.parameters,
        }
        for t in tools
    ]


class AnthropicProvider(LLMProvider):
    name = "anthropic"

    def __init__(self, model: str = DEFAULT_MODEL):
        self.client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
        self.model = model

    def chat(self, system: str, user_message: str, tools: list[ToolSpec] | None = None) -> LLMResponse:
        messages = [{"role": "user", "content": user_message}]
        kwargs = {}
        if tools:
            kwargs["tools"] = _to_anthropic_tools(tools)

        response = self.client.messages.create(
            model=self.model,
            max_tokens=MAX_TOKENS,
            system=system,
            messages=messages,
            **kwargs,
        )

        text = "".join(block.text for block in response.content if block.type == "text")
        tool_calls = [
            ToolCall(id=block.id, name=block.name, arguments=block.input)
            for block in response.content
            if block.type == "tool_use"
        ]

        # provider_state carries everything continue_with_tool_result() needs
        # to build the follow-up request: the system prompt, the tool defs,
        # and the conversation so far (with the assistant turn appended).
        provider_state = {
            "system": system,
            "tools": kwargs.get("tools"),
            "messages": messages + [{"role": "assistant", "content": response.content}],
        }

        return LLMResponse(
            text=text,
            tool_calls=tool_calls,
            stop_reason=response.stop_reason,
            provider_state=provider_state,
        )

    def continue_with_tool_result(
        self,
        provider_state: dict,
        tool_call_id: str,
        tool_name: str,
        result: str,
    ) -> LLMResponse:
        messages = provider_state["messages"] + [
            {
                "role": "user",
                "content": [
                    {"type": "tool_result", "tool_use_id": tool_call_id, "content": result},
                ],
            },
        ]

        kwargs = {}
        if provider_state.get("tools"):
            kwargs["tools"] = provider_state["tools"]

        response = self.client.messages.create(
            model=self.model,
            max_tokens=MAX_TOKENS,
            system=provider_state["system"],
            messages=messages,
            **kwargs,
        )

        text = "".join(block.text for block in response.content if block.type == "text")

        return LLMResponse(
            text=text,
            stop_reason=response.stop_reason,
            provider_state={
                **provider_state,
                "messages": messages + [{"role": "assistant", "content": response.content}],
            },
        )

    def embed(self, texts: list[str]) -> list[list[float]]:
        raise NotImplementedError(
            "Claude has no embeddings API. Set EMBEDDING_PROVIDER=openai (the default) "
            "to use OpenAI embeddings for RAG regardless of LLM_PROVIDER for chat."
        )
