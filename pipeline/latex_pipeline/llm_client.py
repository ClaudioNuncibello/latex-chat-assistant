import json
from dataclasses import dataclass
from typing import Protocol

from .models import LlmResponse


@dataclass(frozen=True)
class LlmReply:
    text: str


class LlmError(RuntimeError):
    pass


class LlmUnavailableError(LlmError):
    pass


class LlmClient(Protocol):
    def complete_json(
        self,
        system: str,
        user: str,
        *,
        schema: dict,
    ) -> LlmReply: ...


RESPONSE_SCHEMA: dict = {
    "type": "object",
    "properties": {
        "block_id": {"type": "string"},
        "block_type": {
            "type": "string",
            "enum": ["paragraph", "heading", "display_math", "list"],
        },
        "latex": {"type": "string"},
        "confidence": {"type": "number", "minimum": 0, "maximum": 1},
        "ambiguities": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "span": {"type": "string"},
                    "options": {"type": "array", "items": {"type": "string"}},
                    "question": {"type": "string"},
                },
                "required": ["span", "options", "question"],
            },
        },
        "notes": {"type": ["string", "null"]},
    },
    "required": ["block_id", "block_type", "latex", "confidence", "ambiguities"],
    "additionalProperties": False,
}


def llm_response_schema() -> dict:
    return {
        "type": "object",
        "properties": {
            "block_id": {"type": "string"},
            "block_type": {
                "type": "string",
                "enum": ["paragraph", "heading", "display_math", "list"],
            },
            "latex": {"type": "string"},
            "confidence": {"type": "number", "minimum": 0, "maximum": 1},
            "ambiguities": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "span": {"type": "string"},
                        "options": {"type": "array", "items": {"type": "string"}},
                        "question": {"type": "string"},
                    },
                    "required": ["span", "options", "question"],
                },
            },
            "notes": {"type": ["string", "null"]},
        },
        "required": ["block_id", "block_type", "latex", "confidence", "ambiguities"],
        "additionalProperties": False,
    }


class FakeLlmClient:
    def __init__(self) -> None:
        self.last_payload: dict | None = None

    def complete_json(
        self,
        system: str,
        user: str,
        *,
        schema: dict,
    ) -> LlmReply:
        properties = schema.get("properties")
        required = schema.get("required")
        if (
            schema.get("type") != "object"
            or not isinstance(properties, dict)
            or not isinstance(required, list)
            or not {"block_id", "block_type", "latex", "confidence", "ambiguities"}
            <= properties.keys()
            or not {"block_id", "block_type", "latex", "confidence", "ambiguities"} <= set(required)
        ):
            raise LlmError("LLM response schema is missing the contract")

        try:
            payload = json.loads(user)
        except json.JSONDecodeError as exc:
            raise LlmError("invalid payload JSON") from exc

        if not isinstance(payload, dict):
            raise LlmError("payload must be a JSON object")

        block_id = payload.get("block_id")
        block_type = payload.get("block_type")
        text_it = payload.get("text_it")
        if not isinstance(block_id, str):
            raise LlmError("payload block_id must be a string")
        if not isinstance(block_type, str):
            raise LlmError("payload block_type must be a string")
        if not isinstance(text_it, str):
            raise LlmError("payload text_it must be a string")
        self.last_payload = payload

        if block_type == "paragraph":
            latex = "Paragrafo convertito dall'LLM finto."
        elif block_type == "heading":
            latex = rf"\section*{{{text_it}}}"
        elif block_type == "list":
            latex = "\\begin{itemize}\n\\item Elemento convertito dall'LLM finto\n\\end{itemize}"
        else:
            raise LlmError(f"unsupported block type: {block_type}")

        response = LlmResponse(
            block_id=block_id,
            block_type=block_type,
            latex=latex,
            confidence=1.0,
            ambiguities=[],
        )
        return LlmReply(text=response.model_dump_json())
