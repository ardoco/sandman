"""Console: sessions, CSRF, CSP, escaping and the pages."""

import hashlib
import io
import json
import re
import tarfile
from pathlib import Path
from typing import Any

import httpx
from conftest import ADMIN_PASSWORD, Env
from helpers import INC_ID, LINK_ID, OTHER_LINK_ID, TS
from sandman_agent.llm import ChatMessage, ChatResponse, Usage
from sandman_agent.testing import ScriptedLlmClient
from sandman_query import impact


def csrf_of(html: str) -> str:
    match = re.search(r'name="csrf" value="([^"]+)"', html)
    assert match, html
    return match.group(1)


async def console_login(env: Env, user: str, password: str | None = None) -> httpx.Response:
    page = await env.http.get("/console/login")
    password = password or f"password-{user * 2}"
    return await env.http.post(
        "/console/login", data={"username": user, "password": password, "csrf": csrf_of(page.text)}
    )


async def logged_in(env: Env, user: str = "mia", roles: dict[str, str] | None = None, admin: bool = False) -> str:
    """Create the user, log in on the console and return the session's csrf token."""
    env.user(user, roles if roles is not None else {"alpha": "maintainer"}, admin=admin)
    assert (await console_login(env, user)).status_code == 303
    page = await env.http.get("/console/projects")
    assert page.status_code == 200
    return csrf_of(page.text)


async def post(env: Env, path: str, csrf: str | None, **data: Any) -> httpx.Response:
    return await env.http.post(path, data={**data, **({"csrf": csrf} if csrf is not None else {})})


async def test_session_cookie_flags_and_csp(env: Env) -> None:
    env.user("mia")
    page = await env.http.get("/console/login")
    assert page.headers["content-security-policy"] == "default-src 'self'"
    assert "httponly" in page.headers["set-cookie"].lower()
    resp = await console_login(env, "mia")
    assert resp.status_code == 303 and resp.headers["location"] == "/console/projects"
    cookie = next(c for c in resp.headers.get_list("set-cookie") if c.startswith("sandman_session"))
    assert "HttpOnly" in cookie and "SameSite=strict" in cookie and "Secure" not in cookie
    env.user("zoe")
    login = await env.http.get("/console/login")
    env.app.state.service.cookie_secure = True  # after the page: a Secure CSRF cookie is not sent over http
    zoe = await env.http.post(
        "/console/login", data={"username": "zoe", "password": "password-zoezoe", "csrf": csrf_of(login.text)}
    )
    assert any("Secure" in c for c in zoe.headers.get_list("set-cookie") if c.startswith("sandman_session"))
    projects = await env.http.get("/console/projects")
    assert projects.headers["content-security-policy"] == "default-src 'self'"


async def test_static_htmx_is_served_with_csp(env: Env) -> None:
    resp = await env.http.get("/static/htmx.min.js")
    assert resp.status_code == 200 and 'version:"2.0.4"' in resp.text
    assert resp.headers["content-security-policy"] == "default-src 'self'"
    assert "<script>" not in (await env.http.get("/console/login")).text.replace(
        '<script src="/static/htmx.min.js">', ""
    )


async def test_login_needs_csrf_and_rate_limits(env: Env) -> None:
    env.user("mia")
    body = {"username": "mia", "password": "password-miamia"}
    assert (await env.http.post("/console/login", data=body)).status_code == 403  # no token
    await env.http.get("/console/login")
    assert (await env.http.post("/console/login", data={**body, "csrf": "wrong"})).status_code == 403
    page = await env.http.get("/console/login")
    for _ in range(5):
        bad = await env.http.post("/console/login", data={**body, "password": "nope", "csrf": csrf_of(page.text)})
        assert bad.status_code == 401
    blocked = await env.http.post("/console/login", data={**body, "csrf": csrf_of(page.text)})
    assert blocked.status_code == 429


async def test_bootstrap_admin_must_change_password_before_anything_else(env: Env) -> None:
    resp = await console_login(env, "admin", ADMIN_PASSWORD)
    assert resp.status_code == 303 and resp.headers["location"] == "/console/password"
    for path in ("/console/projects", "/console/admin", "/console/tokens"):
        redirected = await env.http.get(path)
        assert redirected.status_code == 303 and redirected.headers["location"] == "/console/password"
    form = await env.http.get("/console/password")
    csrf = csrf_of(form.text)
    weak = await post(env, "/console/password", csrf, current=ADMIN_PASSWORD, new="short")
    assert weak.status_code == 400
    wrong = await post(env, "/console/password", csrf, current="nope", new="a-new-long-password")
    assert wrong.status_code == 400
    assert (
        await post(env, "/console/password", None, current=ADMIN_PASSWORD, new="a-new-long-password")
    ).status_code == 403
    done = await post(env, "/console/password", csrf, current=ADMIN_PASSWORD, new="a-new-long-password")
    assert done.status_code == 303 and done.headers["location"] == "/console/login"
    assert (await env.http.get("/console/projects")).status_code == 303  # the session was revoked
    assert (await console_login(env, "admin", ADMIN_PASSWORD)).status_code == 401
    ok = await console_login(env, "admin", "a-new-long-password")
    assert ok.headers["location"] == "/console/projects"
    assert (await env.http.get("/console/admin")).status_code == 200


async def test_forms_need_a_valid_csrf_token_and_logout_revokes_the_session(env: Env) -> None:
    csrf = await logged_in(env)
    sid = env.http.cookies["sandman_session"]
    assert (await post(env, "/console/logout", None)).status_code == 403
    assert (await post(env, "/console/logout", "wrong")).status_code == 403
    assert env.store.get_session(sid)
    out = await post(env, "/console/logout", csrf)
    assert out.status_code == 303 and out.headers["location"] == "/console/login"
    assert env.store.get_session(sid) is None
    env.http.cookies.set("sandman_session", sid)  # replaying the old cookie does not work
    assert (await env.http.get("/console/projects")).status_code == 303


async def test_expired_and_idle_sessions_are_rejected(env: Env) -> None:
    await logged_in(env)
    env.store.db.execute("UPDATE sessions SET expires_at = '2020-01-01T00:00:00Z'")
    assert (await env.http.get("/console/projects")).headers["location"] == "/console/login"
    await console_login(env, "mia")
    env.store.db.execute("UPDATE sessions SET last_seen = '2020-01-01T00:00:00Z'")
    assert (await env.http.get("/console/projects")).headers["location"] == "/console/login"


async def test_every_page_renders_for_a_member(env: Env) -> None:
    env.owner.items = [
        {
            "id": INC_ID,
            "projectId": "alpha",
            "type": "t",
            "severity": "error",
            "title": "A title",
            "status": "OPEN",
            "detector": "d",
            "createdAt": TS,
            "updatedAt": TS,
        }  # fmt: skip
    ]
    await logged_in(env, "mia", {"alpha": "maintainer"}, admin=True)
    for path in (
        "/console", "/console/projects", "/console/projects/alpha/inconsistencies",
        "/console/projects/alpha/inconsistencies?status=OPEN&severity=error&sort=updated",
        f"/console/inconsistencies/{INC_ID}", "/console/projects/alpha/upload", "/console/projects/alpha/ask",
        "/console/projects/alpha/workflows", "/console/tokens", "/console/admin",
    ):  # fmt: skip
        resp = await env.http.get(path, follow_redirects=True)
        assert resp.status_code == 200, path
        assert resp.headers["content-type"].startswith("text/html")
        assert resp.headers["content-security-policy"] == "default-src 'self'"
    assert "A title" in (await env.http.get("/console/projects/alpha/inconsistencies")).text


async def test_data_is_escaped(env: Env) -> None:
    evil = "<script>alert(1)</script>"
    element = {
        "id": "el_" + "1" * 32,
        "key": evil,
        "label": "Requirement",
        "name": evil,
        "artifactPath": evil,
        "excerpt": evil,
    }
    env.owner.detail_patch = {
        "title": evil, "description": evil, "evidence": {"x": evil},
        "involved": [{"role": evil, "element": element}],
        "history": [{"from": "OPEN", "to": "REJECTED", "actor": "user:x", "reason": evil,
                     "cause": "planned-change", "at": TS}],
    }  # fmt: skip
    await logged_in(env)
    page = (await env.http.get(f"/console/inconsistencies/{INC_ID}")).text
    assert evil not in page and "&lt;script&gt;alert(1)&lt;/script&gt;" in page
    assert "planned-change" in page
    assert page.count("<script") == 1  # only the vendored htmx
    env.reader.result = (["x"], [[evil]])
    ask = await env.http.post(
        "/console/projects/alpha/ask", data={"question": "untraced requirements", "csrf": csrf_of(page)}
    )
    assert ask.status_code == 200 and evil not in ask.text and "&lt;script&gt;" in ask.text


async def test_transition_form_posts_with_csrf_and_shows_conflicts(env: Env) -> None:
    csrf = await logged_in(env, "tina", {"alpha": "triager"})
    page = await env.http.get(f"/console/inconsistencies/{INC_ID}")
    assert (
        "Change status" in page.text and 'value="ACCEPTED"' in page.text and f'name="csrf" value="{csrf}"' in page.text
    )
    path = f"/console/inconsistencies/{INC_ID}/transition"
    fields = {"to": "ACCEPTED", "expectedStatus": "OPEN", "reason": "intended", "cause": "planned-change"}
    assert (await post(env, path, None, **fields)).status_code == 403
    assert (await post(env, path, "wrong", **fields)).status_code == 403
    assert not any(c["method"] == "POST" for c in env.owner.calls)
    missing = await post(env, path, csrf, to="REJECTED", expectedStatus="OPEN")
    assert missing.status_code == 400 and "reason is required" in missing.text
    for to in ("ACCEPTED", "REJECTED", "DEFERRED"):
        no_cause = await post(env, path, csrf, to=to, expectedStatus="OPEN", reason="r")
        assert no_cause.status_code == 400 and "cause is required" in no_cause.text
    assert not any(c["method"] == "POST" for c in env.owner.calls)
    done = await post(env, path, csrf, **fields)
    assert done.status_code == 303 and done.headers["location"] == f"/console/inconsistencies/{INC_ID}"
    sent = next(c for c in env.owner.calls if c["method"] == "POST")
    assert json.loads(sent["body"]) == fields
    assert sent["headers"]["x-sandman-actor"] == "user:tina" and "x-sandman-roles" not in sent["headers"]
    env.owner.transition_status = 409
    conflict = await post(env, path, csrf, **fields)
    assert conflict.status_code == 409 and "changed concurrently" in conflict.text


async def test_viewer_sees_no_transition_form_and_cannot_post(env: Env) -> None:
    csrf = await logged_in(env, "vic", {"alpha": "viewer"})
    assert "Change status" not in (await env.http.get(f"/console/inconsistencies/{INC_ID}")).text
    resp = await post(
        env,
        f"/console/inconsistencies/{INC_ID}/transition",
        csrf,
        to="ACCEPTED",
        expectedStatus="OPEN",
        reason="r",
        cause="intentional",
    )
    assert resp.status_code == 403
    assert (await env.http.get("/console/admin")).status_code == 403
    assert (await env.http.get("/console/projects/alpha/upload")).status_code == 403
    assert (await post(env, "/console/projects/alpha/workflows", csrf, type="full")).status_code == 403


async def test_unreadable_projects_are_404(env: Env) -> None:
    csrf = await logged_in(env, "sam", {"beta": "viewer"})
    pages = ("inconsistencies", "ask", "workflows", "upload")
    for path in (f"/console/projects/alpha/{p}" for p in pages):
        assert (await env.http.get(path)).status_code == 404, path
    other = env.owner.inconsistencies  # INC_ID belongs to alpha
    assert INC_ID in other and (await env.http.get(f"/console/inconsistencies/{INC_ID}")).status_code == 404
    assert (await post(env, "/console/projects/alpha/ask", csrf, question="open inconsistencies")).status_code == 404


async def test_last_visit_drives_the_new_badge(env: Env) -> None:
    env.owner.items = [
        {
            "id": INC_ID,
            "projectId": "alpha",
            "type": "t",
            "severity": "error",
            "title": "T",
            "status": "OPEN",
            "detector": "d",
            "createdAt": TS,
            "updatedAt": "2999-01-01T00:00:00Z",
        }  # fmt: skip
    ]
    await logged_in(env, "mia", {"alpha": "viewer"})
    assert 'class="badge"' not in (await env.http.get("/console/projects")).text  # never visited
    await env.http.get("/console/projects/alpha/inconsistencies")
    assert "alpha" in env.store.last_visits("mia")
    page = (await env.http.get("/console/projects")).text
    assert '<span class="badge">1</span>' in page
    assert env.owner.calls[-1]["query"] == "limit=1" or any("changedSince" in c["query"] for c in env.owner.calls)


def archive(files: dict[str, bytes]) -> bytes:
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tf:
        for name, data in files.items():
            info = tarfile.TarInfo(name)
            info.size = len(data)
            tf.addfile(info, io.BytesIO(data))
    return buf.getvalue()


async def test_upload_builds_the_manifest_and_streams_the_archive(env: Env) -> None:
    csrf = await logged_in(env)
    files = {"requirements/r.md": b"# R1\n", "src/main/A.java": b"class A {}"}
    data = archive(files)
    rules = "requirements/** = requirements:markdown\nsrc/** = code"
    resp = await env.http.post(
        "/console/projects/alpha/upload",
        data={"csrf": csrf, "mode": "full", "sourceRevision": "rev9", "kindRules": rules},
        files={"archive": ("a.tar.gz", data, "application/gzip")},
    )
    assert resp.status_code == 200 and "Upload completed" in resp.text
    call = next(c for c in env.owner.calls if c["path"].endswith("/ingestions"))
    assert data in call["body"] and call["headers"]["x-sandman-actor"] == "user:mia"
    manifest = re.search(rb'name="manifest".*?\r\n\r\n(\{.*?\})\r\n--', call["body"], re.S)
    assert manifest
    parsed = json.loads(manifest.group(1))
    assert parsed["mode"] == "full" and parsed["sourceRevision"] == "rev9"
    assert parsed["files"] == [{"path": p, "sha256": hashlib.sha256(files[p]).hexdigest()} for p in sorted(files)]
    assert parsed["kindRules"][0] == {"glob": "requirements/**", "kind": "requirements", "format": "markdown"}
    bad_rule = await env.http.post(
        "/console/projects/alpha/upload", data={"csrf": csrf, "kindRules": "x = nonsense"},
        files={"archive": ("a.tar.gz", data)},
    )  # fmt: skip
    assert bad_rule.status_code == 400 and "invalid kind rule" in bad_rule.text
    not_archive = await env.http.post(
        "/console/projects/alpha/upload", data={"csrf": csrf}, files={"archive": ("a", b"plain text")}
    )
    assert not_archive.status_code == 400
    no_csrf = await env.http.post("/console/projects/alpha/upload", files={"archive": ("a.tar.gz", data)})
    assert no_csrf.status_code == 403


async def test_ask_shows_cypher_and_rows(env: Env) -> None:
    csrf = await logged_in(env, "vic", {"alpha": "viewer"})
    env.reader.result = (["key", "name"], [["a#R1", "R1"]])
    resp = await post(env, "/console/projects/alpha/ask", csrf, question="Untraced requirements?")
    assert resp.status_code == 200 and "a#R1" in resp.text and "$projectId" in resp.text
    unknown = await post(env, "/console/projects/alpha/ask", csrf, question="why is the sky blue")
    assert unknown.status_code == 422 and "not understood" in unknown.text
    assert (await post(env, "/console/projects/alpha/ask", None, question="open inconsistencies")).status_code == 403


async def test_workflows_trigger_for_maintainers(env: Env) -> None:
    csrf = await logged_in(env)
    page = await env.http.get("/console/projects/alpha/workflows")
    assert "RUNNING" in page.text and 'value="detect"' in page.text
    done = await post(env, "/console/projects/alpha/workflows", csrf, type="detect")
    assert done.status_code == 303
    sent = next(c for c in env.owner.calls if c["method"] == "POST")
    assert json.loads(sent["body"]) == {"projectId": "alpha", "type": "detect", "force": False}
    assert (await post(env, "/console/projects/alpha/workflows", csrf, type="nonsense")).status_code == 400
    assert (await post(env, "/console/projects/alpha/workflows", None, type="full")).status_code == 403


async def test_token_management(env: Env) -> None:
    csrf = await logged_in(env, "mia", {"alpha": "viewer"})
    created = await post(env, "/console/tokens", csrf, name="ci", projectId="alpha", maxRole="viewer", expiresAt="")
    assert created.status_code == 200
    secret = re.search(r"<code>(sdm_[^<]+)</code>", created.text)
    assert secret
    me = await env.http.get("/v1/auth/me", headers={"authorization": f"Bearer {secret.group(1)}"})
    assert me.status_code == 200
    assert secret.group(1) not in (await env.http.get("/console/tokens")).text  # shown once
    assert (await post(env, "/console/tokens", csrf, name="")).status_code == 400
    assert (await post(env, "/console/tokens", csrf, name="x", expiresAt="tomorrow")).status_code == 400
    token_id = env.store.list_tokens("mia")[0]["id"]
    assert (await post(env, f"/console/tokens/{token_id}/revoke", None)).status_code == 403
    assert (await post(env, f"/console/tokens/{token_id}/revoke", csrf)).status_code == 303
    assert (
        await env.http.get("/v1/auth/me", headers={"authorization": f"Bearer {secret.group(1)}"})
    ).status_code == 401


async def test_administration(env: Env) -> None:
    csrf = await logged_in(env, "root", {}, admin=True)
    made = await post(env, "/console/admin/users", csrf, username="newbie", password="long-enough-pw")
    assert made.status_code == 303
    assert env.store.get_user("newbie")["must_change_password"]  # type: ignore[index]
    assert (
        await post(env, "/console/admin/users", csrf, username="newbie", password="long-enough-pw")
    ).status_code == 409
    assert (await post(env, "/console/admin/users", csrf, username="x", password="short")).status_code == 400
    assert (
        await post(env, "/console/admin/members", csrf, username="newbie", project="alpha", role="triager")
    ).status_code == 303
    assert env.store.memberships("newbie") == {"alpha": "triager"}
    assert "newbie" in (await env.http.get("/console/admin")).text
    token = env.token("newbie")
    assert (await env.http.get("/v1/auth/me", headers=token)).status_code == 403  # must change the password first
    env.store.update_user("newbie", must_change=False)
    assert (await env.http.get("/v1/auth/me", headers=token)).status_code == 200
    assert (await post(env, "/console/admin/users/newbie/disabled", csrf, disabled="true")).status_code == 303
    assert (await env.http.get("/v1/auth/me", headers=token)).status_code == 401
    assert (
        await post(env, "/console/admin/members/remove", csrf, username="newbie", project="alpha")
    ).status_code == 303
    assert env.store.memberships("newbie") == {}
    assert (
        await post(env, "/console/admin/users", None, username="evil", password="long-enough-pw")
    ).status_code == 403
    await post(env, "/console/logout", csrf)
    csrf2 = await logged_in(env, "plain", {"alpha": "viewer"})
    assert (
        await post(env, "/console/admin/users", csrf2, username="evil", password="long-enough-pw")
    ).status_code == 403
    assert env.store.get_user("evil") is None


async def test_static_console_css_is_served(env: Env) -> None:
    assert (await env.http.get("/static/console.css")).status_code == 200
    assert 'class="auth card"' in (await env.http.get("/console/login")).text


async def test_ask_strategy_answer_citations_and_escaping(env: Env) -> None:
    csrf = await logged_in(env, "vic", {"alpha": "viewer"})
    inc = "inc_" + "a" * 32
    evil = "<script>alert(1)</script>"
    env.reader.result = (["key", "name"], [["a#R1", evil], [inc, "x"]])

    def msg(**d: Any) -> ChatResponse:
        return ChatResponse(ChatMessage("assistant", json.dumps(d)), "stop", Usage(), "gw")

    client = ScriptedLlmClient(
        [
            msg(
                cypher="MATCH (r:Requirement {projectId: $projectId}) RETURN r.key AS key, r.name AS name",
                explanation="",
            ),
            msg(answer=f"See [[a#R1]], [[{inc}]] {evil}", citations=["a#R1", inc]),
        ]
    )
    env.app.state.service.nl.llm_factory = lambda policy: client
    resp = await post(env, "/console/projects/alpha/ask", csrf, question="which requirements", strategy="cypher")
    assert resp.status_code == 200 and '<option value="graphrag"' in resp.text
    assert 'href="#row-0"' in resp.text and f'href="/console/inconsistencies/{inc}"' in resp.text
    assert 'id="row-1"' in resp.text and "badge info" in resp.text and ">cypher<" in resp.text
    assert evil not in resp.text and "&lt;script&gt;" in resp.text
    bad = await post(env, "/console/projects/alpha/ask", csrf, question="which requirements", strategy="magic")
    assert bad.status_code == 400
    missing = await post(env, "/console/projects/alpha/ask", csrf, question="which requirements", strategy="explore")
    assert missing.status_code == 501


async def test_ask_auto_shows_classification_badge_with_escaped_reason(env: Env) -> None:
    csrf = await logged_in(env, "vic", {"alpha": "viewer"})
    nl = env.app.state.service.nl
    nl.config["graphrag"]["enabled"] = True
    evil = "<script>alert(1)</script>"

    async def stub(who: Any, project: str, question: str, mode: str, execute: bool) -> dict[str, Any]:
        return {
            "columns": [],
            "rows": [],
            "truncated": False,
            "elapsedMs": 0,
            "strategy": "graphrag",
            "attempts": [],
            "warnings": [],
        }

    nl.strategies["graphrag"] = stub
    verdict = json.dumps({"strategy": "graphrag", "confidence": 0.9, "reason": evil})
    client = ScriptedLlmClient([ChatResponse(ChatMessage("assistant", verdict), "stop", Usage(), "gw")])
    nl.llm_factory = lambda policy: client
    resp = await post(env, "/console/projects/alpha/ask", csrf, question="where is payment handled", strategy="auto")
    assert resp.status_code == 200 and "classified graphrag, confidence 0.9" in resp.text
    assert evil not in resp.text and "&lt;script&gt;" in resp.text


def test_console_templates_and_code_never_mark_text_safe() -> None:
    root = Path(__file__).parents[1] / "src" / "sandman_query"
    for path in [*root.glob("templates/*.html"), root / "console.py"]:
        text = path.read_text(encoding="utf-8")
        assert not re.search(r"\|\s*safe\b|\bMarkup\(|\bmark_safe\b|\bautoescape\s+false", text), path


def link_row(link_id: str, approach: str, confidence: float, **extra: Any) -> dict[str, Any]:
    return {"id": link_id, "approach": approach, "confidence": confidence, "status": "candidate",
            "rationale": "<b>why</b>", "reviewedBy": None, "reviewedAt": None, "reviewReason": None,
            "reviewOrigin": None, "sourceId": "el_s", "sourceKey": "req#1", "sourceName": "REQ-1",
            "sourceText": "Cache media", "targetId": "el_t", "targetKey": "code#M", "targetName": "MediaCache",
            "targetText": None} | extra  # fmt: skip


async def test_links_page_groups_pairs_escapes_rationale_and_reviews(env: Env) -> None:
    env.reader.link_rows = [
        link_row(LINK_ID, "lissa", 0.6),
        link_row("tl_" + "c" * 32, "stub-name-match", 0.9),
        link_row("tl_" + "d" * 32, "explicit-reference", 1.0),
    ]
    csrf = await logged_in(env, "tina", {"alpha": "triager"})
    page = await env.http.get("/console/projects/alpha/links")
    assert page.status_code == 200 and "MediaCache" in page.text and "0.90" in page.text
    assert "&lt;b&gt;why&lt;/b&gt;" in page.text and "<b>why</b>" not in page.text
    assert page.text.count('<form method="post"') == 2  # logout + one pair
    assert f"/links/{LINK_ID}/review" in page.text
    path = f"/console/projects/alpha/links/{LINK_ID}/review"
    assert (await post(env, path, None, status="confirmed")).status_code == 403
    no_reason = await post(env, path, csrf, status="rejected")
    assert no_reason.status_code == 400 and "reason is required" in no_reason.text
    assert not any(c["method"] == "POST" for c in env.owner.calls)
    done = await post(env, path, csrf, status="rejected", reason="wrong")
    assert done.status_code == 303 and done.headers["location"] == "/console/projects/alpha/links"
    sent = next(c for c in env.owner.calls if c["method"] == "POST")
    assert sent["path"] == f"/v1/links/{LINK_ID}/review" and json.loads(sent["body"]) == {
        "status": "rejected",
        "reason": "wrong",
    }
    assert sent["headers"]["x-sandman-actor"] == "user:tina"
    env.owner.link_problem = 409
    conflict = await post(env, path, csrf, status="confirmed")
    assert conflict.status_code == 409 and "explicit-reference" in conflict.text
    assert (
        await post(env, f"/console/projects/alpha/links/{OTHER_LINK_ID}/review", csrf, status="confirmed")
    ).status_code == 404


async def test_viewer_sees_links_without_review_buttons(env: Env) -> None:
    env.reader.link_rows = [link_row(LINK_ID, "lissa", 0.6, status="rejected", reviewedBy="user:bob")]
    csrf = await logged_in(env, "vic", {"alpha": "viewer"})
    page = await env.http.get("/console/projects/alpha/links")
    assert "user:bob" in page.text and "Confirm" not in page.text
    assert (
        await post(env, f"/console/projects/alpha/links/{LINK_ID}/review", csrf, status="confirmed")
    ).status_code == 403
    assert (await env.http.get("/console/projects/alpha/links?status=confirmed")).text.count("MediaCache") == 0


async def test_impact_page_shows_changes_banner_and_escapes(env: Env) -> None:
    from test_impact import ING, seed

    await logged_in(env, "mia", {"alpha": "viewer"})
    seed(env)
    env.reader.tx_data[impact.CURRENT][0]["name"] = "<b>x</b>"
    url = f"/console/projects/alpha/ingestions/{ING}/impact"
    page = await env.http.get(url)
    assert page.status_code == 200
    assert "art1#a" in page.text and "src/C.java" in page.text and "not complete" not in page.text
    assert "<b>x</b>" not in page.text and "/console/projects/alpha/graph?q=art2%23c" in page.text
    env.owner.workflows[0]["status"] = "RUNNING"  # type: ignore[index]
    assert "not complete" in (await env.http.get(url)).text
    assert (await env.http.get(url + "?depth=9")).status_code == 400
    assert (await env.http.get("/console/projects/alpha/ingestions/nope/impact")).status_code == 400
    assert (await env.http.get("/console/projects/beta/ingestions/" + ING + "/impact")).status_code in (403, 404)


def test_console_templates_have_no_inline_styles() -> None:
    root = Path(__file__).parents[1] / "src" / "sandman_query" / "templates"
    for path in root.glob("*.html"):
        text = path.read_text(encoding="utf-8")
        assert not re.search(r"\bstyle\s*=", text, re.IGNORECASE), path


class _StubGraph:
    labels = ["Requirement", "Run", "Ingestion"]
    rel_types = ["HAS_ELEMENT"]

    async def artifacts(self, project: str) -> list[dict[str, str]]:
        return [{"id": "art_1", "path": "<b>req.md</b>"}]


async def test_console_accessibility_navigation_and_ui_improvements(env: Env) -> None:
    from test_impact import ING, seed

    env.app.state.service.graph = _StubGraph()
    await logged_in(env, "mia", {"alpha": "maintainer"}, admin=True)
    seed(env)

    # Global navigation, skip link, viewport, password link, active nav
    projects = (await env.http.get("/console/projects")).text
    assert 'name="viewport"' in projects
    assert 'class="skip-link" href="#main-content"' in projects
    assert 'id="main-content"' in projects
    assert '<a class="brand" href="/console/projects">' in projects
    assert 'href="/console/password"' in projects
    assert 'href="/console/projects" aria-current="page"' in projects

    tokens = (await env.http.get("/console/tokens")).text
    assert 'href="/console/tokens" aria-current="page"' in tokens

    admin = (await env.http.get("/console/admin")).text
    assert 'href="/console/admin" aria-current="page"' in admin
    assert 'id="admin-users"' in admin and 'id="admin-projects"' in admin

    # Project sub-navigation across every project-scoped page
    expected_tabs = [
        ("/console/projects/alpha/inconsistencies", "/console/projects/alpha/inconsistencies"),
        (f"/console/inconsistencies/{INC_ID}", "/console/projects/alpha/inconsistencies"),
        ("/console/projects/alpha/links", "/console/projects/alpha/links"),
        ("/console/projects/alpha/ask", "/console/projects/alpha/ask"),
        ("/console/projects/alpha/graph", "/console/projects/alpha/graph"),
        ("/console/projects/alpha/upload", "/console/projects/alpha/upload"),
        ("/console/projects/alpha/workflows", "/console/projects/alpha/workflows"),
        (f"/console/projects/alpha/ingestions/{ING}/impact", "/console/projects/alpha/workflows"),
    ]
    for path, active_href in expected_tabs:
        html = (await env.http.get(path)).text
        assert 'class="project-nav"' in html, path
        assert f'href="{active_href}"' in html and 'aria-current="page"' in html, path

    # Graph explorer improvements: title, accessible legend outside #properties, empty state, expand button
    graph = (await env.http.get("/console/projects/alpha/graph")).text
    assert "<title>Knowledge graph — alpha — SANDMAN</title>" in graph
    assert 'id="legend-box"' in graph and 'id="graph-empty"' in graph and 'id="expand-node"' in graph

    # Impact incomplete warning uses .msg.error
    env.owner.workflows[0]["status"] = "RUNNING"  # type: ignore[index]
    impact_html = (await env.http.get(f"/console/projects/alpha/ingestions/{ING}/impact")).text
    assert 'class="msg error"' in impact_html

    # Workflows page links ingestionId to change impact
    env.owner.workflows = [
        {
            "id": "wf_" + "1" * 32,
            "projectId": "alpha",
            "ingestionId": ING,
            "trigger": {"kind": "event"},
            "status": "COMPLETED",
            "createdAt": TS,
            "updatedAt": TS,
        }
    ]
    wf_html = (await env.http.get("/console/projects/alpha/workflows")).text
    assert f"/console/projects/alpha/ingestions/{ING}/impact" in wf_html
    assert "status-COMPLETED" in wf_html


async def test_console_iteration2_polish_and_defect_fixes(env: Env) -> None:
    env.app.state.service.graph = _StubGraph()
    env.owner.items = [
        {
            "id": INC_ID,
            "projectId": "alpha",
            "type": "missing-doc",
            "severity": "MEDIUM",
            "title": "Medium finding",
            "status": "OPEN",
            "detector": "ardoco-id",
            "createdAt": "2026-10-06T12:05:00Z",
            "updatedAt": "2026-10-06T12:05:00Z",
        },
        {
            "id": "inc_" + "2" * 32,
            "projectId": "alpha",
            "type": "missing-impl",
            "severity": "HIGH",
            "title": "High finding",
            "status": "RESOLVED",
            "detector": "ardoco-id",
            "createdAt": "2026-10-06T12:00:00Z",
            "updatedAt": "2026-10-06T12:00:00Z",
        },
    ]
    env.owner.detail_patch = {"severity": "HIGH", "status": "OPEN"}
    csrf = await logged_in(env, "mia", {"alpha": "maintainer"}, admin=True)

    # Case-insensitive severity sorting & badges + formatted UTC timestamps + nowrap detector
    findings = (await env.http.get("/console/projects/alpha/inconsistencies")).text
    assert findings.index("High finding") < findings.index("Medium finding")
    assert '<span class="badge bad">HIGH</span>' in findings
    assert '<span class="badge warn">MEDIUM</span>' in findings
    assert 'datetime="2026-10-06T12:05:00Z"' in findings and "2026-10-06 12:05 UTC" in findings
    assert 'class="mono nowrap">ardoco-id</td>' in findings
    assert '<nav class="breadcrumb" aria-label="Breadcrumb">' in findings

    detail = (await env.http.get(f"/console/inconsistencies/{INC_ID}")).text
    assert '<span class="badge bad">HIGH</span>' in detail

    # Projects KPI strip, unified Findings terminology, no extra class="badge" when new == 0
    projects = (await env.http.get("/console/projects")).text
    assert "Findings by status" in projects and 'class="kpi-strip"' in projects
    assert 'href="/console/projects/alpha/inconsistencies">Findings</a>' in projects

    # Admin self-disable guard & inline password disclosure
    admin = (await env.http.get("/console/admin")).text
    assert "(current session)" in admin
    assert 'class="inline-disclosure"' in admin
    assert "Username" in admin and "User name" not in admin

    # Links accessibility, disabled state buttons, and filter preservation on POST
    env.reader.link_rows = [link_row(LINK_ID, "lissa", 0.85, status="confirmed")]
    links_html = (await env.http.get("/console/projects/alpha/links?status=confirmed&minConfidence=0.5")).text
    assert 'title="Number of approaches agreeing on this pair">Agreement</th>' in links_html
    assert 'aria-label="Review reason for REQ-1 to MediaCache"' in links_html
    assert 'name="status" value="confirmed" disabled' in links_html
    assert "Showing 1 trace link pair." in links_html
    assert 'name="returnQuery" value="status=confirmed&amp;minConfidence=0.5"' in links_html
    reviewed = await post(
        env,
        f"/console/projects/alpha/links/{LINK_ID}/review",
        csrf,
        status="candidate",
        returnQuery="status=confirmed&minConfidence=0.5&evil=1",
    )
    assert reviewed.status_code == 303
    assert reviewed.headers["location"] == "/console/projects/alpha/links?status=confirmed&minConfidence=0.5"

    # Ask quick questions starter prompts & Upload onboarding strip
    ask_html = (await env.http.get("/console/projects/alpha/ask")).text
    assert "Quick questions" in ask_html and "Show open inconsistencies" in ask_html
    upload_html = (await env.http.get("/console/projects/alpha/upload")).text
    assert 'class="steps-strip"' in upload_html

    # Graph aria-pressed toggles & zero DOM inline styles in graph.js
    graph_html = (await env.http.get("/console/projects/alpha/graph")).text
    assert 'aria-pressed="true"' in graph_html and 'class="toolbar-sep"' in graph_html
    graph_js = (Path(__file__).parents[1] / "src" / "sandman_query" / "static" / "graph.js").read_text(encoding="utf-8")
    assert ".style." not in graph_js


async def test_new_project_form_for_admin_and_creator(env: Env) -> None:
    csrf = await logged_in(env, "root", {}, admin=True)
    page = await env.http.get("/console/projects/new")
    assert page.status_code == 200 and "local-only" in page.text and "cloud-allowed" in page.text
    resp = await post(env, "/console/projects/new", csrf, id="gamma", name="Gamma", llmPolicy="cloud-allowed")
    assert resp.status_code == 200 and "Project gamma saved." in resp.text
    call = next(c for c in env.owner.calls if c["path"] == "/v1/projects/gamma")
    assert json.loads(call["body"]) == {"name": "Gamma", "llmPolicy": "cloud-allowed"}
    assert call["headers"]["x-sandman-actor"] == "user:root"
    assert env.store.memberships("root") == {}


async def test_new_project_form_for_project_creator(env: Env) -> None:
    env.user("cora", creator=True)
    assert (await console_login(env, "cora")).status_code == 303
    page = await env.http.get("/console/projects")
    assert "New project" in page.text and "Administration" not in page.text
    csrf = csrf_of(page.text)
    resp = await post(env, "/console/projects/new", csrf, id="gamma", name="Gamma", llmPolicy="local-only")
    assert resp.status_code == 200 and "Project gamma saved." in resp.text
    assert env.store.memberships("cora") == {"gamma": "maintainer"}
    env.owner.calls.clear()
    existing = await post(env, "/console/projects/new", csrf, id="alpha", name="A", llmPolicy="local-only")
    assert existing.status_code == 403 and "The project exists" in existing.text and 'value="alpha"' in existing.text
    assert not env.owner.calls and "alpha" not in env.store.memberships("cora")
    assert (await env.http.get("/console/admin")).status_code == 403


async def test_new_project_form_validates_input_and_csrf(env: Env) -> None:
    csrf = await logged_in(env, "root", {}, admin=True)
    env.owner.calls.clear()
    for fields in (
        {"id": "Bad_Id", "name": "N", "llmPolicy": "local-only"},
        {"id": "gamma", "name": "", "llmPolicy": "local-only"},
        {"id": "gamma", "name": "N", "llmPolicy": "open"},
    ):
        resp = await post(env, "/console/projects/new", csrf, **fields)
        assert resp.status_code == 400 and 'class="msg error"' in resp.text
    assert (
        await post(env, "/console/projects/new", None, id="gamma", name="N", llmPolicy="local-only")
    ).status_code == 403
    assert not env.owner.calls


async def test_new_project_form_is_closed_to_other_users(env: Env) -> None:
    csrf = await logged_in(env, "mia")
    env.owner.calls.clear()
    assert "New project" not in (await env.http.get("/console/projects")).text
    assert (await env.http.get("/console/projects/new")).status_code == 403
    resp = await post(env, "/console/projects/new", csrf, id="gamma", name="N", llmPolicy="local-only")
    assert resp.status_code == 403 and not [c for c in env.owner.calls if c["method"] == "PUT"]
