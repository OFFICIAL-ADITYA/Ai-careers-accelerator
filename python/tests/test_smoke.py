"""Phase 1 smoke test for Python AI skeleton."""

from app.main import get_service_metadata


def test_service_metadata() -> None:
    """Verify service metadata dictionary returns expected identifier."""
    meta = get_service_metadata()
    assert meta["name"] == "careerpilot-python-ai"
    assert meta["version"] == "0.1.0"
