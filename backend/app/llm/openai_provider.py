"""OpenAI implementation of LLMProvider — this is the one actually exercised
at runtime in the live demo."""
import json
import os

from openai import OpenAI

from .base import LLMProvider, LLMResponse, ToolCall, ToolSpec

DEFAULT_CHAT_MODEL = os.environ.get("OPENAI_CHAT_MODEL", "gpt-4o")
DEFAULT_EMBEDDING_MODEL = os.environ.get("OPENAI_EMBEDDING_MODEL", "text-embedding-3-small")


def _to_openai_tools(tools: list[ToolSpec]) -> list[dict]:
    return [
        {
            "type": "function",
            "function": {
                "name": t.name,
                "description": t.description,
                "parameters": t.parameters,
            },
        }
        for t in tools
    ]


class OpenAIProvider(LLMProvider):
    name = "openai"

    def __init__(self, chat_model: str = DEFAULT_CHAT_MODEL, embedding_model: str = DEFAULT_EMBEDDING_MODEL):
        self.client = OpenAI()  # reads OPENAI_API_KEY from the environment
        self.chat_model = chat_model
        self.embedding_model = embedding_model

    def chat(self, system: str, user_message: str, tools: list[ToolSpec] | None = None) -> LLMResponse:
        messages = [
            {"role": "system", "content": system},
            {"role": "user", "content": user_message},
        ]
        kwargs = {}
        if tools:
            kwargs["tools"] = _to_openai_tools(tools)

        response = self.client.chat.completions.create(
            model=self.chat_model,
            messages=messages,
            **kwargs,
        )
        choice = response.choices[0]
        msg = choice.message

        tool_calls = [
            ToolCall(id=tc.id, name=tc.function.name, arguments=json.loads(tc.function.arguments))
            for tc in (msg.tool_calls or [])
        ]

        # Preserve full conversation history (incl. the raw assistant message)
        # so continue_with_tool_result() can append the tool result correctly.
        provider_state = messages + [msg.model_dump(exclude_unset=True)]

        return LLMResponse(
            text=msg.content or "",
            tool_calls=tool_calls,
            stop_reason=choice.finish_reason,
            provider_state=provider_state,
        )

    def continue_with_tool_result(
        self,
        provider_state: list[dict],
        tool_call_id: str,
        tool_name: str,
        result: str,
    ) -> LLMResponse:
        messages = provider_state + [
            {"role": "tool", "tool_call_id": tool_call_id, "content": result},
        ]
        response = self.client.chat.completions.create(
            model=self.chat_model,
            messages=messages,
        )
        choice = response.choices[0]
        msg = choice.message
        return LLMResponse(
            text=msg.content or "",
            stop_reason=choice.finish_reason,
            provider_state=messages + [msg.model_dump(exclude_unset=True)],
        )

    def embed(self, texts: list[str]) -> list[list[float]]:
        response = self.client.embeddings.create(model=self.embedding_model, input=texts)
        return [item.embedding for item in response.data]
