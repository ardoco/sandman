# Projects and access

## Roles

A user has one role per project, plus optional global roles `admin` and `projectCreator`. Roles are cumulative.

| Role | Can additionally |
|---|---|
| `viewer` | list the project, read findings, workflows, trace links; run queries and exports; open the graph explorer |
| `triager` | change the triage status of findings (with a cause); confirm, reject or reset trace links |
| `maintainer` | upload artifacts (`sandman ingest`, console upload), trigger workflows |
| global `projectCreator` | create new projects with an unrestricted token; becomes `maintainer` of each project created. Cannot change an existing project |
| global `admin` | manage users, create projects, assign project roles; acts as `maintainer` in every project |

A user without a role in a project does not see it: its URLs answer `404 not found`, not `403`. A role that is too low answers `403` with `role <x> required`.

## Users (admin only)

Console: **Administration** (`/console/admin`, visible to admins only). It offers:

- **Create user**: user name (`[A-Za-z0-9._@-]`, 2 to 64 characters), initial password (at least 12 characters), optional "global admin" and optional "project creator". The user must change the password at the first login.
- **Disable / Enable**: a disabled user cannot log in and their tokens stop working; disabling ends their sessions.
- **Reset password**: sets a new password (at least 12 characters). A reset for another user forces a password change at their next login. There is no user deletion.
- **Set project role**: user name, project id, role (`viewer`, `triager`, `maintainer`). Setting a role again changes it. **Remove** next to a membership withdraws it. The console only checks the project id's format, not that the project exists yet.

The same operations exist in the REST API (admin token): `GET/POST /v1/admin/users`, `PATCH /v1/admin/users/{username}`, `PUT/DELETE /v1/admin/projects/{projectId}/members/{username}` with body `{"role":"viewer"}`. Example:

```sh
curl -X POST "$SANDMAN_URL/v1/admin/users" -H "Authorization: Bearer $SANDMAN_TOKEN" \
  -H 'Content-Type: application/json' -d '{"username":"alice","password":"a-long-initial-password"}'
curl -X PUT "$SANDMAN_URL/v1/admin/projects/demo/members/alice" -H "Authorization: Bearer $SANDMAN_TOKEN" \
  -H 'Content-Type: application/json' -d '{"role":"maintainer"}'
```

## Projects

Projects are created through the API only. The console has no create-project form. Use an admin token, or an unrestricted token of a user with the global role `projectCreator`. See [getting-started.md](getting-started.md):
`PUT /v1/admin/projects/{projectId}` with `{"name": "...", "llmPolicy": "cloud-allowed" | "local-only"}`. Project ids match `^[a-z0-9][a-z0-9-]{1,62}$`. A `projectCreator` can create only a new project. For an existing project, the request answers `403`. The creator becomes `maintainer` of the new project. In the console, an admin or a `projectCreator` opens **New project** in the navigation bar. The form asks for the project id, the name and the LLM policy (`local-only` or `cloud-allowed`). The form checks the id with the same pattern as the API. If the project exists, a `projectCreator` sees an error and nothing changes. An admin grants the role with `globalRoles` (`["projectCreator"]`) on `POST` or `PATCH /v1/admin/users`, or in the console. Existing users and tokens do not get the role. The console page **Projects** lists the projects you can read, with your role, finding counts per status, the number of findings that are new or reopened since your last visit to the project's findings page, and the status of the latest workflow. Links lead to findings, **Links** (trace links and their review), **Ask**, **Graph** (graph explorer), **Workflows** and (for maintainers and admins) **Upload**. A viewer sees the links page without review buttons.

## Personal API tokens

The REST API and the CLI accept only bearer tokens. Session cookies work only in the console.

Console: **Tokens** (`/console/tokens`). Fields:

| Field | Meaning |
|---|---|
| Name | label, 1 to 100 characters |
| Project (optional) | restricts the token to one project |
| Max role (optional) | caps the token's role: `viewer`, `triager` or `maintainer`; the effective role is the lower of your role and the cap |
| Expires (optional) | ISO timestamp such as `2027-01-01T00:00:00Z` |

The secret (`sdm_...`) is shown once; only its hash is stored. The table lists name, project, cap, creation, expiry and last use, with **Revoke**. A token that is restricted (project or cap) cannot create or revoke tokens, cannot act as admin and cannot create projects. A token with the cap `viewer` cannot review links or change the status of findings. Use a restricted token for CI jobs: for example project `demo`, cap `maintainer`.

```sh
curl -H "Authorization: Bearer $SANDMAN_TOKEN" http://127.0.0.1:8080/v1/auth/me
```

Tokens also work via `POST /v1/auth/tokens` (body `name`, `projectId`, `maxRole`, `expiresAt`), `GET /v1/auth/tokens` and `DELETE /v1/auth/tokens/{tokenId}`.

`POST /v1/auth/login-token` exchanges a user name and password for a token. The body has `username` and `password`, and optionally `name`, `projectId`, `maxRole` and `expiresAt`. The default name is `desktop`. The default expiry is 90 days. The maximum expiry is 365 days. The route uses the same failed-login limit as `/v1/auth/login`. It sets no cookie.

Caution: In the graph explorer and in `POST /v1/query/cypher`, users without the global `admin` flag cannot see nodes with the labels `Run` and `Ingestion`. A statement that names these labels is refused ([querying.md](querying.md#cypher-box)).

Failures to expect: `401` for an unknown, revoked or expired token or a disabled user; `403 password change required` when the token's owner has not yet changed their initial password.
