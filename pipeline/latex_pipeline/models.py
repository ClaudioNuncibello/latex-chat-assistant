import json
from typing import Literal

from pydantic import BaseModel, Field, StrictStr

InputBlockType = Literal["paragraph", "heading", "list"]
OutputBlockType = Literal["paragraph", "heading", "display_math", "list"]


class Ambiguity(BaseModel):
    span: str
    options: list[str]
    question: str


class Block(BaseModel, frozen=True):
    block_id: str
    block_type: InputBlockType
    text: str
    level: int | None = None


class LlmResponse(BaseModel):
    block_id: str
    block_type: OutputBlockType
    latex: StrictStr
    confidence: float = Field(ge=0, le=1)
    ambiguities: list[Ambiguity]
    notes: str | None = None


def parse_llm_response(raw: str, expected_block_id: str) -> LlmResponse:
    data = json.loads(raw)
    if not isinstance(data, dict):
        raise ValueError("LLM response is not a JSON object")

    response = LlmResponse.model_validate(data)
    if response.block_id != expected_block_id:
        raise ValueError(
            f"block_id mismatch: expected {expected_block_id}, got {response.block_id}"
        )
    return response


class ConvertedBlock(BaseModel):
    block_id: str
    latex: str | None


FailureReason = Literal[
    "too_long",
    "llm_error",
    "invalid_json",
    "forbidden_command",
    "broken_escape",
    "unbalanced_braces",
    "unwrapped_math",
]


class BlockResult(BaseModel):
    block_id: str
    input_type: InputBlockType
    output_type: OutputBlockType | None = None
    status: Literal["ok", "failed"]
    failure_reason: FailureReason | None = None
    failure_detail: str | None = None
    original_text: str
    latex: str | None = None
    confidence: float | None = None
    ambiguities: list[Ambiguity] = []
    notes: str | None = None


class Report(BaseModel):
    model: str | None
    prompt_version: str
    blocks: list[BlockResult]
