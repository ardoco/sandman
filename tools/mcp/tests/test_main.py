import pytest
from sandman_mcp.__main__ import main


def test_missing_token_exits_with_message(monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]) -> None:
    monkeypatch.delenv("SANDMAN_TOKEN", raising=False)

    with pytest.raises(SystemExit) as info:
        main([])

    assert info.value.code == 2
    assert "no token: set SANDMAN_TOKEN" in capsys.readouterr().err


def test_empty_token_exits(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SANDMAN_TOKEN", "")

    with pytest.raises(SystemExit):
        main([])
