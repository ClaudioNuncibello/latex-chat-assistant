import hashlib
import re

from latex_pipeline.models import Block, InputBlockType

_HEADING = re.compile(r"^(#{1,3})\s+(.*\S)\s*$")
_LIST_ITEM = re.compile(r"^\s*(?:-|\d+\.)\s+")


def _make_block(
    block_type: InputBlockType,
    lines: list[str],
    level: int | None = None,
) -> Block:
    text = "\n".join(lines)
    digest = hashlib.sha256(f"{block_type}:{level}\n{text}".encode()).hexdigest()
    return Block(block_id=digest[:8], block_type=block_type, text=text, level=level)


def segment(text: str) -> list[Block]:
    blocks: list[Block] = []
    current: list[str] = []
    current_type: InputBlockType | None = None

    def flush() -> None:
        nonlocal current, current_type
        if current and current_type:
            blocks.append(_make_block(current_type, current))
        current, current_type = [], None

    for line in text.splitlines():
        if not line.strip():
            flush()
            continue

        heading = _HEADING.match(line)
        if heading:
            flush()
            blocks.append(_make_block("heading", [heading.group(2)], level=len(heading.group(1))))
            continue

        line_type: InputBlockType = "list" if _LIST_ITEM.match(line) else "paragraph"
        if line_type != current_type:
            flush()
            current_type = line_type
        current.append(line)

    flush()
    return blocks
