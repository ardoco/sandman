import pytest
from sandman_mcp.code import GET, OVERVIEW, SEARCH
from sandman_query.guard import GuardError, check

QUERIES = {"search": SEARCH, "get": GET, "overview": OVERVIEW}


@pytest.mark.parametrize("cypher", QUERIES.values(), ids=QUERIES.keys())
def test_guard_accepts_query(cypher: str) -> None:
    check(cypher)


@pytest.mark.parametrize("cypher", QUERIES.values(), ids=QUERIES.keys())
def test_guard_requires_project_anchor(cypher: str) -> None:
    with pytest.raises(GuardError):
        check(cypher.replace("projectId: $projectId", "x: 1").replace(", x: 1", ""))


@pytest.mark.parametrize("cypher", QUERIES.values(), ids=QUERIES.keys())
def test_query_returns_no_embedding_and_no_whole_node(cypher: str) -> None:
    assert "embedding" not in cypher.lower()
    assert "RETURN e," not in cypher
    assert "RETURN e\n" not in cypher


@pytest.mark.parametrize("cypher", QUERIES.values(), ids=QUERIES.keys())
def test_query_avoids_pattern_expression_in_size(cypher: str) -> None:
    assert "size(" not in cypher.lower()
