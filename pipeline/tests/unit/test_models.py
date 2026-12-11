import pytest
from pydantic import ValidationError

from latex_pipeline.models import LlmResponse, parse_llm_response


def test_parse_llm_response_accepts_valid_response() -> None:
    raw = """
    {
      "block_id": "abc12345",
      "block_type": "paragraph",
      "latex": "Testo convertito.",
      "confidence": 0.9,
      "ambiguities": []
    }
    """

    response = parse_llm_response(raw, expected_block_id="abc12345")

    assert isinstance(response, LlmResponse)
    assert response.block_id == "abc12345"
    assert response.latex == "Testo convertito."


@pytest.mark.parametrize(
    "raw",
    [
        "{invalid",
        '{"block_id":"abc12345"}',
        """
        {
          "block_id": "different",
          "block_type": "paragraph",
          "latex": "Testo.",
          "confidence": 0.9,
          "ambiguities": []
        }
        """,
    ],
)
def test_parse_llm_response_rejects_invalid_response(raw: str) -> None:
    with pytest.raises((ValidationError, ValueError)):
        parse_llm_response(raw, expected_block_id="abc12345")
