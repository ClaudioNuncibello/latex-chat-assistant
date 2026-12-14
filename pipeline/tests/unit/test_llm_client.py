import json
import socket

import pytest

from latex_pipeline.llm_client import (
    RESPONSE_SCHEMA,
    FakeLlmClient,
    LlmError,
    LlmUnavailableError,
    llm_response_schema,
)
from latex_pipeline.models import parse_llm_response


@pytest.mark.parametrize(
    ("block_type", "text_it", "expected_latex"),
    [
        ("paragraph", "Somma due numeri", "Paragrafo convertito dall'LLM finto."),
        ("heading", "Introduzione", r"\section*{Introduzione}"),
        (
            "list",
            "- primo\n- secondo",
            "\\begin{itemize}\n\\item Elemento convertito dall'LLM finto\n\\end{itemize}",
        ),
    ],
)
def test_fake_llm_is_repeatable_and_returns_valid_json(
    block_type: str,
    text_it: str,
    expected_latex: str,
) -> None:
    client = FakeLlmClient()
    payload = json.dumps({"block_id": "abc12345", "block_type": block_type, "text_it": text_it})

    first = client.complete_json("", payload, schema=llm_response_schema())
    second = client.complete_json("", payload, schema=llm_response_schema())

    assert first.text == second.text
    response = parse_llm_response(first.text, expected_block_id="abc12345")
    assert response.block_id == "abc12345"
    assert response.block_type == block_type
    assert response.latex == expected_latex
    assert response.confidence == 1.0
    assert response.ambiguities == []


def test_fake_llm_schema_is_flat_without_refs() -> None:
    def assert_no_refs(value: object) -> None:
        if isinstance(value, dict):
            assert "$ref" not in value
            assert "$defs" not in value
            for nested in value.values():
                assert_no_refs(nested)
        elif isinstance(value, list):
            for nested in value:
                assert_no_refs(nested)

    schema = llm_response_schema()

    assert schema["type"] == "object"
    assert_no_refs(schema)
    assert llm_response_schema() == RESPONSE_SCHEMA
    assert_no_refs(RESPONSE_SCHEMA)


def test_fake_llm_records_last_payload() -> None:
    client = FakeLlmClient()
    payload = json.dumps({"block_id": "last0001", "block_type": "paragraph", "text_it": "Test"})

    client.complete_json("", payload, schema=RESPONSE_SCHEMA)

    assert client.last_payload == {
        "block_id": "last0001",
        "block_type": "paragraph",
        "text_it": "Test",
    }


def test_fake_llm_rejects_schema_without_contract() -> None:
    client = FakeLlmClient()
    payload = json.dumps({"block_id": "schema01", "block_type": "paragraph", "text_it": "Test"})

    with pytest.raises(LlmError):
        client.complete_json("", payload, schema={"type": "object"})


def test_fake_llm_does_not_open_network_connections(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def reject_socket(*args: object, **kwargs: object) -> None:
        raise AssertionError("network access is not allowed")

    monkeypatch.setattr(socket, "create_connection", reject_socket)
    client = FakeLlmClient()
    payload = json.dumps({"block_id": "net00001", "block_type": "paragraph", "text_it": "Test"})

    reply = client.complete_json("", payload, schema=llm_response_schema())

    assert parse_llm_response(reply.text, "net00001").latex


def test_fake_llm_rejects_malformed_payload() -> None:
    client = FakeLlmClient()

    with pytest.raises(LlmError):
        client.complete_json("", "{}", schema=llm_response_schema())


def test_unavailable_error_is_a_llm_error() -> None:
    assert issubclass(LlmUnavailableError, LlmError)
