import hashlib

from latex_pipeline.segmenter import segment


def block_id(block_type: str, text: str, level: int | None = None) -> str:
    digest = hashlib.sha256(f"{block_type}:{level}\n{text}".encode()).hexdigest()
    return digest[:8]


def test_segment_splits_headings_lists_and_paragraphs_in_order() -> None:
    text = """# Titolo uno

- primo
- secondo

## Sottotitolo

3. terzo
4. quarto

Un paragrafo."""

    blocks = segment(text)

    assert [block.block_type for block in blocks] == [
        "heading",
        "list",
        "heading",
        "list",
        "paragraph",
    ]
    assert [block.text for block in blocks] == [
        "Titolo uno",
        "- primo\n- secondo",
        "Sottotitolo",
        "3. terzo\n4. quarto",
        "Un paragrafo.",
    ]
    assert blocks[0].level == 1
    assert blocks[2].level == 2
    assert all(block.level is None for block in (blocks[1], blocks[3], blocks[4]))


def test_segment_stable_ids_do_not_depend_on_position() -> None:
    isolated = segment("Ripeti questo passaggio")[0]
    in_document = segment("Prima\n\nRipeti questo passaggio\n\nDopo")
    target = next(block for block in in_document if block.text == "Ripeti questo passaggio")

    assert isolated.block_id == block_id("paragraph", "Ripeti questo passaggio")
    assert target.block_id == isolated.block_id


def test_segment_heading_removes_hashes_and_supports_levels_one_to_three() -> None:
    blocks = segment("## Secondo\n\n### Terzo")

    assert [(block.text, block.level) for block in blocks] == [
        ("Secondo", 2),
        ("Terzo", 3),
    ]


def test_segment_treats_heading_markers_without_required_space_as_paragraph_text() -> None:
    blocks = segment("#Titolo senza spazio\n\n#### Quattro marker")

    assert [block.block_type for block in blocks] == ["paragraph", "paragraph"]


def test_segment_empty_text_returns_no_blocks() -> None:
    assert segment("") == []
