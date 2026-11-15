# Graph Report - sandman  (2026-11-15)

## Corpus Check
- 992 files · ~713,171 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 164 file(s) not represented in the graph (top: .csv 63, (none) 30, .repository 12)

## Summary
- 13022 nodes · 34384 edges · 573 communities (428 shown, 145 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 2475 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c43bad5e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Settings
- LlmClient
- create_app
- by_name
- planner.py
- TriageService
- query-service/tests/test_traverse.py
- C7: sandman_dashboard/static/cytoscape.min.js, a(), ah
- Raw
- list
- json
- C11: sandman_query/static/cytoscape.min.js, a(), ah()
- C12: Fl(), k(), uplot.min.js
- TransarcApproach.java
- C14: sandman_dashboard/static/htmx.min.js, A(), ae()
- typing
- validate
- tools.jackson.databind.JsonNode
- REST API
- C19: sandman_query/static/htmx.min.js, A(), ae()
- pytest
- rules.py
- test_query_path.py
- test_rules_unit.py
- Orchestrator
- DetectionService
- C26: bearer_token, classify_code, consumer_backoff
- C27: Config, context, E
- C28: actor_from_metadata, Authenticator, canonical_json
- llm-replay/tests/test_app.py
- C30: B, K, kg.rs
- C31: required, type, required
- stats.py
- org.junit.jupiter.api.Test
- Poller
- ArdocodeApproach
- C36: go_pkg_github_com_neo4j_neo4j_go_driver_v6_neo4j_a
- SkillExecutor.java
- Principal
- time
- sandman_cli/classification.py
- TlrContext
- C42: stack.rs, CANCELLED, classifies_states()
- C43: environment, environment, JAVA_TOOL_OPTIONS
- test_rules.py
- managed.rs
- a2a.py
- .runApproach
- C48: description, required, type
- Reader
- ScriptedLlmClient
- Parser
- test_query.py
- test_build_site.py
- C54: required, type, required
- System Overview
- build_router
- requirements.py
- document-converter/tests/test_app.py
- test_units.py
- Env
- sandman_cli/__main__.py
- FakeGraph
- edu.kit.kastel.mcse.ardoco.core.api.models.ModelFormat
- C64: btreeset, digest, event_from_json
- C65: description, required, type
- C66: config.json, chat_completion, chat_completion_stre
- clear
- C68: nlquery.py, baseline(), classify()
- ElementMapping
- C70: keys.rs, account(), dedupes_same_kind_and_value_on
- C71: sandman-agent/package.json, dependencies, @a2a-js/
- A2aServerTest
- CodeModelClient
- os
- A2aClient
- C76: vectorCase, go_pkg_github_com_nats_io_nats_go, go_
- removal.py
- DecisionMentionTest
- A2aServerTest
- test_console.py
- x-agent-env
- Run 3: full benchmark set with `openai/gpt-6-luna` (2026-11-13)
- A2aClient
- store.rs
- C85: async_trait, build_event, default_contracts_dir
- dev.langchain4j.data.embedding.Embedding
- Element
- C88: newRunId(), kg.ts, isMemoryLimit()
- ArdocoIncrementalTest
- .cypher
- text.py
- C92: mediacache, mini/src/main/java/mini/MediaCache.jav
- test_documents.py
- C94: Example, Feedback, .escape()
- C95: resources/approaches.yaml, approaches, ardoco
- C96: callerKey, executor, .agentMessage()
- a2a.test.ts
- cli/tests/test_classification.py
- C100: EventPublisher, fakeMsg, .Ack()
- C101: pages.yml, runs-on, steps
- test_console_graph_traverse.py
- RecoverTraceLinks
- create_app
- C105: rules.yaml, debounceSeconds, source
- C106: go_pkg_crypto_rand, go_pkg_crypto_sha256, go_pkg_e
- test_alerts.py
- C108: Knowledge graph page template, History page templa
- create_app
- .check
- src-tauri/src/lib.rs
- test_enrichment.py
- embed
- test_extraction.py
- CodeService
- test_authz.py
- C117: ambiguous_python_import_0f11bdba2b85, ambiguous_py
- i18n.ts
- C119: desktop/package.json, dependencies, cytoscape@^3.3
- C120: cmd(), hasToken(), KeyInfo
- C121: TokenVerifier, .Caller(), .CallerFromHeader()
- C122: context, dockerfile, build
- C123: condition, required, depends_on
- UserStore
- io
- Stack
- C127: test_dashboard.py, compose_command(), dashboard()
- Classifier
- C129: required, type, properties
- a2a.ts
- CodeModelEquivalenceTest
- protocol.rs
- ArdocoIdDetector
- C134: test_planner.py, Harness, .calls()
- C135: ambiguous_python_import_2d2c25cb8c66, test_auto.py
- C136: description, owner, properties
- ArdocoIdDetectionTest
- gateway.py
- KgClient
- TransitionTableTest
- t24_guided.py
- GraphError
- test_stubs.py
- Env
- test_models.py
- C146: description, required, type
- recover-trace-links skill (one Run per approach)
- C148: go_pkg_github_com_openai_openai_go_v3, go_pkg_gith
- document-converter/tests/test_app.py
- C150: sink, .count(), .Publish()
- Upstream
- dashboard/tests/test_traverse.py
- C153: schema.yaml, description, owner
- RecoverTraceLinksTest
- C155: traceview.js, applyFilters(), build()
- classify_tree.py
- test_corenlp_gateway.py
- C158: ambiguous_python_import_df7ecd1e44a4, test_impact.
- C159: env.rs, appends_missing_key_and_no_overwrite_witho
- C160: go_pkg_context, go_pkg_github_com_neo4j_neo4j_go_d
- Service
- FakeGateway
- components.yaml
- DeriveSkill
- C165: description, owner, properties
- C166: required, type, description
- T-classification-review Classification overview and correction
- re
- C169: arc, constanttimeeq, auth.rs
- C170: inconsistency/plugins.yaml, enabled, params
- with_span
- C172: sandman_query/static/graph.js, add(), applyFilters
- metrics_t27.py
- test_server.py
- test_traceview.py
- Task routing map
- C177: cap_add, cap_drop, depends_on
- .load
- SkillError
- C180: Testing index, Testing and CI, Path-filtered GitHu
- ProjectStats
- test_check_env.py
- C183: concepts.schema.json, additionalProperties, items
- Spike
- LissaApproach
- C186: tlr-agent THIRD-PARTY licenses, ArDoCo (MIT, 2.1.0
- C187: ambiguous_python_import_ff583931b56e, test_asof.py
- AppState
- classification.js
- Query Service
- CorenlpClientTest
- C192: events.ts, buildEvent(), connectJetStream()
- C193: Outer.java, Inner, .go()
- test_graphview.py
- SkillContext
- OrchestratorClient
- C197: Env, Error, .Error()
- test_workflows.py
- extract
- C200: tauri.conf.json, app, security
- C201: approaches, ardoco, ardocode
- extraction-agent/tests/test_derive.py
- Self-contained desktop app (download on first use)
- DetectionScenarioTest
- C205: g(), h(), m()
- ArDoCo 2.1.0 release
- C207: strategies.yaml, classifierThreshold, enabled
- C208: healthcheck, healthcheck, healthcheck
- ArtemisApproachTest
- C210: status.rs, formats_known_unix_times(), now_rfc3339
- C211: ids.ts, byUtf8(), canonicalJson()
- C212: sandman_dashboard/static/graph.js, add(), applyFil
- mount
- Password login that returns a token, and a login switch in the desktop app
- sys
- tests/test_console_graph.py
- test_evidence.py
- now
- test_embedding.py
- C220: cap_drop, environment, group_add
- C221: config.ts, ConfigError, DEFAULT_CONTRACTS_DIR
- build_site.py
- C223: test_decisions.py, Any, parametrize
- Runner
- InconsistencyDetector
- C226: Cytoscape MIT license, htmx Zero-Clause BSD licens
- C227: site fonts README (SIL OFL 1.1), Inter font, JetBr
- ArdocodeApproachTest
- export.rs
- ArtemisIdDetector
- C231: extraction/plugins.yaml, builtin, converter
- C232: models.yaml, openrouterProviders, anthropic/claude
- test_impact_traverse.py
- test_evaluation_nlquery.py
- Artifact
- test_sampler.py
- test_sandman_ingest.py
- client.py
- resources.py
- StubNameMatch
- tokenMessage
- C242: if, needs, runs-on
- C243: steps, python, rust
- HostileInputTest
- C245: contracts.rs, ContractError, .fmt()
- Graph model and Cypher
- create_app
- sha256_hex
- ContractError
- AnyResultAggregator
- MCP code tools: query the code model from agents
- C252: enrichment.yaml, concurrency, elements
- C253: extraction-agent, inconsistency-agent, tlr-agent
- C254: run, defaults, if
- TransarcApproach
- Query strategies
- Telemetry
- Version
- build_server
- register
- config.rs
- pytest
- RateLimiter
- ingest.rs
- C265: desktop/tsconfig.json, compilerOptions, lib
- Evaluation protocol D-8
- C267: APP_HOST, APP_PORT, LOG_LEVEL
- C268: docx, reportlab_lib_pagesizes, reportlab_lib_style
- C269: io.github.ardoco:sandman-agent-lib, io.github.ardo
- TaskSnapshot
- h
- ArdocoApproach
- flows
- ardoco-shadow
- C275: sandman-knowledge.yaml, elements, id
- seed_kg.py
- ADR-0010 Minimal agent library per language
- libs
- C279: description, required, type
- Greeter
- C281: sandman-agent/tsconfig.json, compilerOptions, allo
- fixture
- C283: TeaStore description PDF fixture, ArDoCo/Benchmark
- test_explicit_links.py
- routes
- C286: INPUT_BASE, INPUT_IMPACT_SUMMARY, INPUT_MODE
- Knowledge
- ADR-0012 Pluggable TLR approaches, extractors and detectors
- C289: llm-gateway, condition, build
- C290: orchestrator, condition, build
- C291: with, cache, cache-dependency-path
- agent-lib-a2a
- test_text.py
- ADR-0018 Query strategies and automatic selection
- C295: test_extraction_models.py, components(), current()
- dev.langchain4j.model.chat.ChatModel
- T3.9 ArTEMiS inconsistency detectors and ArTEMiS as the default
- Cypher guard note (T0.9)
- C299: CredentialStore component, MediaCache component, R
- C300: default, description, inputs
- C301: description, value, outputs
- ADR-0019 Desktop application
- C303: embedding.yaml, batchSize, concurrency
- C304: description, labels, owner
- ModelCodeDetectorTest
- T2.7 SAD-code metrics
- C307: ci.yml, if, needs
- C308: if, runs-on, steps
- T2.7 ExArch-derived and TransArC SAD-code
- C310: el(), kl(), wl()
- otel-lgtm
- C312: summary.schema.json, additionalProperties, propert
- components
- C314: el(), kl(), wl()
- cAdvisor resources profile note (T1.11)
- T3.6 Labeling study
- A2aClient
- C318: traverse-health, depends_on, entrypoint
- C319: dataset.yaml, items, author
- C320: outputs, compose, contracts
- C321: sandman, sandman-cli, sandman-dashboard
- test_history.py
- .__init__
- test_knowledge_links.py
- register
- C327: group_add, mem_limit, networks
- C328: docker-compose.dev.yml, networks, ports
- services
- C330: dashboards.yaml, apiVersion, path
- conventions
- setup_logging
- PluginDetector
- plugins
- LlmTestApproach
- clear
- SANDMAN
- extraction-agent
- C339: corpus.yaml, reject, id
- T3.8 ArTEMiS TLR approaches, ArTEMiS SAD-SAM-code approaches and the new code extractor
- C341: steps, id, run
- Checked
- log.ts
- params
- T4.2 NL query evaluation set
- ReasoningClassifierPrompt
- C347: config:recommended, docker:pinDigests, renovate.js
- C348: backup-common.sh, dc(), die()
- C349: Element, SentenceRendering, .assertHashes()
- ADR-0005 KG schema, provenance and artifact versioning
- C351: query-service, details, flow
- zones
- Notifications.java
- C354: default.json, description, identifier
- C355: gen-secrets.sh, fix_log_modes(), rand()
- code-extractor-ardoco
- goldstandard_sad_diagram_2016.json
- C358: fakeJS, .PublishMsg(), .PublishMsg()
- C359: typescript/package.json, engines, node
- User docs index
- C361: Document converter selfcheck PDF, Document convert
- C362: Auth service, Image Provider service, PersistenceP
- goldstandard_sad_diagram_2021.json
- Client
- goldstandard_sad_diagram_2018.json
- create_detect_app
- mcp-server
- C368: details, flow, summary
- C369: details, flow, summary
- compare
- C371: corenlp-gateway, details, flow
- C372: corenlp-provider, details, flow
- C373: dashboard, details, flow
- C374: desktop, details, flow
- C375: docker-socket-proxy, details, flow
- C376: document-converter, details, flow
- infra
- C378: extraction-agent, details, flow
- C379: inconsistency-agent, details, flow
- C380: kg-migrate, details, flow
- C381: llm-gateway, details, flow
- C382: llm-replay, details, flow
- C383: nats, details, flow
- C384: ollama, details, flow
- C385: orchestrator, details, flow
- CodeModelWithCompilationUnitsAndPackages
- C387: plugin-stubs, details, flow
- C388: sandman-agent, details, flow
- C389: tlr-agent, details, flow
- C390: traverse, details, flow
- C391: traverse-health, details, flow
- test_requirements.py
- nlp
- C394: blurb, col, glyph
- test_evaluation_removal.py
- test_rest.py
- C397: callerInterceptor, .Before(), github.com/a2aprojec
- C398: action.yml, description, name
- C399: intents.yaml, intents, cypher
- embeddingModel
- C401: dockerclientfactory, Docker.java, Docker
- beets/code/README.md
- Draft: upstream issue, ChatModel injection for the Artemis checks
- C404: if, needs, runs-on
- C405: on, pull_request, push
- bigbluebutton/code/README.md
- C407: restore.sh, field(), in_volume()
- to_markdown
- C409: MediaStore benchmark documentation, Facade compone
- SessionStore
- C411: check-env.sh, get(), otel()
- C412: docker-compose.resources-desktop.yml, volumes, ser
- .run
- coronawarnapp/code/README.md
- engine.cpp
- C416: Benchmark code list for CodeModelEquivalenceTest, 
- C417: build.sh, build(), check_it()
- collect
- jabref/code/README.md
- C420: Database component, MediaAccess component, UserDBA
- C421: extraction-agent/tests/test_actor_forwarding.py, A
- C422: resources/plugins.yaml, detectors, stub-untraced
- mediastore/code/README.md
- rod/code/README.md
- C426: s1/sandman.yaml, kindRules, glob
- C427: s2/sandman.yaml, kindRules, glob
- C428: s3/sandman.yaml, kindRules, glob
- C429: ADR 1: Keep media files in the MediaCache, MediaCa
- C430: s4/sandman.yaml, kindRules, glob
- C431: ADR 1: Keep media files in the MediaCache, MediaCa
- C432: s5/sandman.yaml, kindRules, glob
- scripts/run.sh
- scons/code/README.md
- C435: default, description, impact-summary
- C436: mode, default, description
- C437: path, default, description
- C438: project, description, required
- C439: revision, default, description
- C440: token, description, required
- C441: wait, default, description
- C442: AGENTS.md OpenWiki instructions, OpenWiki generate
- .run
- teammates/code/README.md
- C445: MdcKeys.java, MdcKeys, .MdcKeys()
- C446: backup.sh, backup.sh script, sqlite_backup()
- C447: history.js, draw(), merge()
- C448: ARTIFACT_TEXT data delimiter (prompt injection gua
- C449: inconsistency-agent third-party licenses, ArDoCo d
- logic.ts
- C451: FileTypePredictor.java, FileTypePredictor, .FileTy
- C452: budget_check.sh, call(), budget_check.sh script
- C453: sandman-ingest/run.sh, run.sh script
- C455: Sandman Desktop App Icon (128x128), Light blue cir
- C457: examples.yaml, examples
- C458: corenlp-gateway/entrypoint.sh, entrypoint.sh scrip
- C459: corenlp-provider/entrypoint.sh, entrypoint.sh scri
- C461: sandman-agent/guard.sh, guard.sh script
- C462: rust/guard.sh, guard.sh script
- C463: ardoco-id-bootstrap.sh, ardoco-id-bootstrap.sh scr
- C464: removal_t73/run.sh, run.sh script
- C465: TeaStore benchmark documentation, Rendered TeaStor
- C466: mini/src/test/java/mini/MediaCacheTest.java, Media
- com.acme:mixed
- C468: zu(), .run()
- C469: REQ-1 Cache media files, REQ-2 Print invoices into
- C470: CredentialStore component, REQ-3 Encrypt user pass
- C471: CredentialStore component, REQ-3 Encrypt user pass
- C472: Desktop app icon 128x128@2x (light blue circle on 
- C473: Desktop app 32x32 icon (blue circle on dark backgr
- C474: Desktop app icon (light blue circle on dark navy)
- teastore/code/README.md
- stub-name-match
- zengarden/code/README.md
- Override
- Document converter
- C480: sandman-agent
- C482: sandman-agent
- C484: OpenWiki generation instructions
- C485: github.com/ArDoCo/sandman/libs/go/sandman-agent
- C486: io.github.ardoco:sandman-parent
- C487: sandman-desktop
- C488: sandman.spikes:spike-t0-12
- C490: Mapping fixture notes.txt (plain text, no extracta
- C492: Cytoscape license
- C493: uPlot license
- C495: TEAMMATES benchmark documentation
- C496: Mini architecture fixture
- C497: Mini old notes fixture
- C498: Mini requirements fixture
- C499: Rendered structure fixture
- C500: Wrapped text fixture
- C502: REQ-3 Encrypt user passwords
- C503: REQ-2 Print invoices into cache
- C504: REQ-2 Print invoices into cache
- Desktop app: settings screen with app settings, project settings and German
- Run 3: full benchmark set with `openai/gpt-6-luna` (2026-11-13)
- Dashboard
- search_code
- TextCacheTest
- Contracts
- extraction-agent/tests/conftest.py
- orchestrator/tests/conftest.py
- Classifier
- test_guard_corpus.py
- LissaEmbedder
- test_component_listing.py
- LLM policy routes chat-default and chat-local
- Auto workflow: extract, recover-trace-links, detect-inconsistencies
- Finding statuses, causes and transitions
- load_project
- .detect
- docker.ts
- Separate admin-only dashboard service
- CappedHttpClientTest
- Agent access through MCP
- SentenceRendering
- progress.py
- test_knowledge_extract.py
- inconsistency-agent
- tlr-agent
- StubUntracedDetector
- Desktop app
- element
- telemetry.py
- FakeMsg
- UnavailableApproach
- hidden_in
- WholeProjectApproach
- ArtifactStore
- test_gateway_config.py
- NlService
- kind_rule
- MCP code tools: query the code model from agents
- .reproducesUpstreamPrecisionRecallAndF1
- Contracts
- Mock
- ArdocodeApproach
- main
- Color
- test_ingest_result.py
- derive.py
- PluginError

## God Nodes (most connected - your core abstractions)
1. `t()` - 97 edges
2. `TlrContext` - 96 edges
3. `Env` - 95 edges
4. `Contracts` - 85 edges
5. `KgClient` - 84 edges
6. `h()` - 82 edges
7. `Contracts` - 81 edges
8. `LlmClient` - 77 edges
9. `create_app()` - 77 edges
10. `en()` - 76 edges

## Surprising Connections (you probably didn't know these)
- `Data sources` --references--> `GraphService`  [INFERRED]
  openwiki/services/dashboard.md → libs/python/sandman-agent/src/sandman_agent/graphview.py
- `Steps` --references--> `LoginToken`  [INFERRED]
  docs/tasks/T-desktop-password-login.md → services/query-service/src/sandman_query/service.py
- `Equivalence with the standalone upstream runner (TeaStore)` --references--> `TransarcEquivalenceTest`  [INFERRED]
  docs/notes/eval-T3.9.md → services/tlr-agent/approach-ardoco/src/test/java/edu/kit/kastel/mcse/ardoco/sandman/tlr/ardoco/TransarcEquivalenceTest.java
- `Why `artemis-transarc` and `artemis-exarch` gave 0 links with `qwen3:4b`` --references--> `MixedLanguagesTest`  [INFERRED]
  docs/notes/eval-T3.9.md → services/code-extractor-ardoco/src/test/java/edu/kit/kastel/mcse/ardoco/sandman/code/MixedLanguagesTest.java
- `Result table` --references--> `MixedLanguagesTest`  [INFERRED]
  docs/notes/spike-T3.8.md → services/code-extractor-ardoco/src/test/java/edu/kit/kastel/mcse/ardoco/sandman/code/MixedLanguagesTest.java

## Import Cycles
- 1-file cycle: `libs/rust/sandman-agent/src/status.rs -> libs/rust/sandman-agent/src/status.rs`
- 2-file cycle: `libs/python/sandman-agent/src/sandman_agent/__init__.py -> libs/python/sandman-agent/src/sandman_agent/events.py -> libs/python/sandman-agent/src/sandman_agent/__init__.py`
- 2-file cycle: `libs/python/sandman-agent/src/sandman_agent/__init__.py -> libs/python/sandman-agent/src/sandman_agent/a2a.py -> libs/python/sandman-agent/src/sandman_agent/__init__.py`
- 2-file cycle: `libs/rust/sandman-agent/src/a2a/mod.rs -> libs/rust/sandman-agent/src/a2a/protocol.rs -> libs/rust/sandman-agent/src/a2a/mod.rs`
- 2-file cycle: `apps/desktop/src-tauri/src/managed.rs -> apps/desktop/src-tauri/src/stack.rs -> apps/desktop/src-tauri/src/managed.rs`
- 3-file cycle: `libs/python/sandman-agent/src/sandman_agent/__init__.py -> libs/python/sandman-agent/src/sandman_agent/a2a.py -> libs/python/sandman-agent/src/sandman_agent/events.py -> libs/python/sandman-agent/src/sandman_agent/__init__.py`
- 3-file cycle: `libs/python/sandman-agent/src/sandman_agent/__init__.py -> libs/python/sandman-agent/src/sandman_agent/a2a.py -> libs/python/sandman-agent/src/sandman_agent/llm.py -> libs/python/sandman-agent/src/sandman_agent/__init__.py`

## Hyperedges (group relationships)
- **a2a-java interop findings W-1 to W-4** — spikes_t0_4_java_a2a_result_w1_path, spikes_t0_4_java_a2a_result_w2_extension, spikes_t0_4_java_a2a_result_w3_authorization, spikes_t0_4_java_a2a_result_w4_numbers [EXTRACTED 1.00]
- **Extract, trace-link recovery and detection chain** — openwiki_workflows_analysis_pipeline_extract_step, openwiki_workflows_analysis_pipeline_tlr_step, openwiki_workflows_analysis_pipeline_detect_step [EXTRACTED 1.00]
- **Prompts guarding ARTIFACT_TEXT data** — services_extraction_agent_src_sandman_extraction_prompts_concepts, services_extraction_agent_src_sandman_extraction_prompts_summary, services_extraction_agent_prompts_artifact_text_delimiter [EXTRACTED 1.00]
- **Network-membership egress control** — openwiki_operations_deployment_four_networks, openwiki_operations_deployment_edge_proxy, openwiki_integrations_llm_gateway, openwiki_services_llm_replay [EXTRACTED 1.00]
- **Dashboard pages using Cytoscape** — services_dashboard_src_sandman_dashboard_templates_graph, services_dashboard_src_sandman_dashboard_templates_traceview, services_dashboard_templates_cytoscape [EXTRACTED 1.00]
- **Dashboard pages polling HTMX fragments every 5s** — services_dashboard_templates_events, services_dashboard_templates_experiments, services_dashboard_templates_gateway, services_dashboard_templates_base [EXTRACTED 1.00]
- **Analysis pipeline owner agents driven by the orchestrator** — openwiki_services_extraction_agent, openwiki_services_tlr_agent, openwiki_services_inconsistency_agent, openwiki_services_orchestrator [EXTRACTED 1.00]
- **Query-service console templates extending base.html** — services_query_service_src_sandman_query_templates_links, services_query_service_src_sandman_query_templates_login, services_query_service_src_sandman_query_templates_projects, services_query_service_src_sandman_query_templates_upload, services_query_service_src_sandman_query_templates_workflows [EXTRACTED 1.00]
- **ArDoCo integration decisions L2, S3, B1** — adr_0015_ardoco_integration_all_approach_links, adr_0015_ardoco_integration_sentence_rendering, adr_0015_ardoco_integration_pinned_build [EXTRACTED 1.00]
- **Event-driven pipeline: A2A commands, NATS events, rule-based orchestrator** — adr_0002_use_a2a_for_agent_commands_a2a_protocol, adr_0003_nats_jetstream_event_bus_nats_jetstream, adr_0006_rule_based_orchestration_rules_table, adr_0003_nats_jetstream_event_bus_completion_events [EXTRACTED 1.00]
- **Read-only project-scoped query safety guards** — adr_0009_nl_to_cypher_scope_guard, adr_0009_nl_to_cypher_read_transaction, adr_0009_nl_to_cypher_pipeline, adr_0018_query_strategies [EXTRACTED 1.00]
- **TeaStore services** — services_extraction_agent_tests_fixtures_benchmark_teastore_teastore_webui, services_extraction_agent_tests_fixtures_benchmark_teastore_teastore_imageprovider, services_extraction_agent_tests_fixtures_benchmark_teastore_teastore_auth, services_extraction_agent_tests_fixtures_benchmark_teastore_teastore_recommender, services_extraction_agent_tests_fixtures_benchmark_teastore_teastore_persistenceprovider [EXTRACTED 1.00]
- **Contracts, vectors and KG ids enforcing cross-language parity** — openwiki_architecture_contracts_validation_pipeline, openwiki_architecture_agent_libraries_conformance_vectors, openwiki_architecture_knowledge_graph_deterministic_ids [INFERRED 0.85]
- **Pre-registered evaluation protocol components** — experiments_protocol_statistics, experiments_protocol_variance_pilot, experiments_protocol_contamination_probe [INFERRED 0.85]
- **Pluggable SPI plus config registry pattern** — openwiki_services_tlr_agent_approach_spi, openwiki_services_inconsistency_agent_detector_spi, openwiki_services_extraction_agent_extract_skill, openwiki_concepts_plugins [INFERRED 0.85]
- **Desktop application documentation** — apps_desktop_readme, apps_desktop_index, docs_tasks_t_desktop_app, adr_readme_adr_0019_desktop_app [INFERRED 0.85]
- **A2A skill invocation flow with completion event** — openwiki_concepts_a2a_skills_invocation_convention, openwiki_concepts_a2a_skills_completion_event_rule, openwiki_architecture_agent_libraries_validate_publish_complete [INFERRED 0.95]

## Communities (573 total, 145 thin omitted)

### Community 0 - "Settings"
Cohesion: 0.03
Nodes (22): EventSink, TelemetryBridge, Events, Recover, TestAgent, Event, EventConsumer, Handler (+14 more)

### Community 1 - "LlmClient"
Cohesion: 0.05
Nodes (21): Live run with `openai/gpt-6-luna` (2026-11-12, TeaStore), Not used from upstream, Open, Result, Spike T3.9: programming-language and architectural-style checks, ChatResult, LlmClient, ArtemisRunner (+13 more)

### Community 2 - "create_app"
Cohesion: 0.03
Nodes (18): build(), create_app(), access(), check_ingestion(), create_ingestion(), create_token(), export_inconsistencies(), get_workflow() (+10 more)

### Community 3 - "by_name"
Cohesion: 0.08
Nodes (15): by_name(), clean(), FakeMsg, FakeSession, FakeTx, Js, metric_points(), _noop() (+7 more)

### Community 4 - "planner.py"
Cohesion: 0.19
Nodes (7): goal_block(), PlanError, PlanInvalid, prompt_hash(), propose(), response_schema(), system_prompt()

### Community 5 - "TriageService"
Cohesion: 0.17
Nodes (5): InconsistencyStore, Item, Filter, TriageException, TriageService

### Community 6 - "query-service/tests/test_traverse.py"
Cohesion: 0.15
Nodes (25): count(), history(), ids(), mg(), nl_as_of(), q(), seed(), test_accepted_queries_run_on_traverse() (+17 more)

### Community 7 - "C7: sandman_dashboard/static/cytoscape.min.js, a(), ah"
Cohesion: 0.04
Nodes (92): a(), ah(), Ai(), b(), Be(), c(), cc(), Ce() (+84 more)

### Community 8 - "Raw"
Cohesion: 0.17
Nodes (9): Mapping, ModelEl, ModelHit, Raw, RunResult, Sentence, TargetWord, WordHit (+1 more)

### Community 9 - "list"
Cohesion: 0.05
Nodes (9): ArtifactStore, LlmAccess, CorenlpProvider, TraceLink, KeyGenerator, ApproachUnavailableException, ScopeMode, PAIRWISE (+1 more)

### Community 10 - "json"
Cohesion: 0.03
Nodes (81): ChatMessage, ChatRequest, ChatResponse, LlmClient, OpenAiLlmClient, Usage, llm_span(), trace_headers() (+73 more)

### Community 11 - "C11: sandman_query/static/cytoscape.min.js, a(), ah()"
Cohesion: 0.04
Nodes (82): a(), ah(), Ai(), b(), Be(), c(), cc(), Ce() (+74 more)

### Community 12 - "C12: Fl(), k(), uplot.min.js"
Cohesion: 0.05
Nodes (97): Fl(), k(), A(), Ae(), Al(), B(), bl(), bt() (+89 more)

### Community 13 - "TransarcApproach.java"
Cohesion: 0.03
Nodes (6): LlmUnavailableException, CorenlpClient, CorenlpUnavailableException, MetricsDriver, KindPair, ArdocoProbe

### Community 14 - "C14: sandman_dashboard/static/htmx.min.js, A(), ae()"
Cohesion: 0.08
Nodes (100): A(), ae(), an(), at(), B(), be(), bn(), bt() (+92 more)

### Community 15 - "typing"
Cohesion: 0.02
Nodes (40): build_event(), Event, fingerprint(), new_run_id(), new_workflow_id(), GraphService, Unreachable, Cadvisor (+32 more)

### Community 16 - "validate"
Cohesion: 0.14
Nodes (29): validate(), login(), login_token(), sent(), test_admin_user_and_membership_management(), test_approval_is_refused_before_forwarding_without_maintainer_on_the_workflow_project(), test_bootstrap_admin_must_change_password(), test_disabled_user_and_forced_password_change_block_tokens() (+21 more)

### Community 17 - "tools.jackson.databind.JsonNode"
Cohesion: 0.03
Nodes (14): ids, Skill, SkillContext, SkillException, SkillResult, BudgetExceededException, Ids, Jcs (+6 more)

### Community 18 - "REST API"
Cohesion: 0.05
Nodes (42): Account, Administration (role admin), checkIngestion (READ, maintainer), createIngestion (CHANGE, maintainer), createRequest (CHANGE, maintainer), createSuggestion (CHANGE, triager), createToken (CHANGE, any role), createUser (CHANGE, admin) (+34 more)

### Community 19 - "C19: sandman_query/static/htmx.min.js, A(), ae()"
Cohesion: 0.09
Nodes (90): A(), ae(), an(), at(), B(), bn(), bt(), c() (+82 more)

### Community 20 - "pytest"
Cohesion: 0.09
Nodes (39): test_manifest_accepts_documentation_and_rejects_ignored_rule(), check(), GuardError, tokenize(), test_accepted(), test_admin_cannot_use_denied_clauses(), test_admin_skips_only_anchoring(), test_all_fixed_templates_pass_the_guard() (+31 more)

### Community 21 - "rules.py"
Cohesion: 0.07
Nodes (25): expand(), derive(), detect(), Graph, ids(), KindPair, manual(), merge() (+17 more)

### Community 22 - "test_query_path.py"
Cohesion: 0.08
Nodes (35): Checked, alice(), ask(), entries(), hostile_queries(), HostileLlm, strategy(), test_authz_before_strategy_for_cypher_endpoint() (+27 more)

### Community 23 - "test_rules_unit.py"
Cohesion: 0.11
Nodes (40): ModelDerivation, aid(), event(), vid(), test_no_step_starts_while_another_of_the_project_runs(), test_tracelink_reviewed_detects_source_and_target_artifacts(), test_tracelinks_updated_detects_source_and_target_artifacts(), extraction() (+32 more)

### Community 24 - "Orchestrator"
Cohesion: 0.06
Nodes (8): plan_outcome(), action_key(), Conflict, error(), Orchestrator, PlanForbidden, workflow_status(), test_upgrade_from_v1_keeps_rows_and_is_atomic()

### Community 25 - "DetectionService"
Cohesion: 0.03
Nodes (20): RunInfo, RunRecorder, Finding, Involved, DetectionService, Edge, Prepared, Request (+12 more)

### Community 26 - "C26: bearer_token, classify_code, consumer_backoff"
Cohesion: 0.05
Nodes (36): default_contracts_dir(), auth_maps_bearer_tokens_to_callers(), chat_request(), config_reads_settings_and_file_secrets(), config_require_accepts_every_configured_name_and_flags_each_missing_one(), contracts(), delivery(), env() (+28 more)

### Community 27 - "C27: Config, context, E"
Cohesion: 0.06
Nodes (30): async_nats::jetstream::Context, build_event(), connect_jetstream(), CONSUMER_ACK_WAIT, CONSUMER_BACKOFF, consumer_config(), CONSUMER_MAX_DELIVER, Delivery (+22 more)

### Community 28 - "C28: actor_from_metadata, Authenticator, canonical_json"
Cohesion: 0.07
Nodes (32): ACTIVITY_INTERVAL, ACTOR_KEY, agent_card(), AppState, bearer(), ERROR_KEY, Executor, finish() (+24 more)

### Community 29 - "llm-replay/tests/test_app.py"
Cohesion: 0.07
Nodes (41): canonical(), cassette_key(), create_app(), authorized(), counted(), dispatch(), log(), passthrough() (+33 more)

### Community 30 - "C30: B, K, kg.rs"
Cohesion: 0.09
Nodes (25): classify_code(), KgBackend, KgClient, KgClient<B>, KgClient<Neo4rsBackend>, KgError, MemoryLimit, Other (+17 more)

### Community 31 - "C31: required, type, required"
Cohesion: 0.05
Nodes (41): description, required, type, required, type, required, type, description (+33 more)

### Community 32 - "stats.py"
Cohesion: 0.07
Nodes (22): _agreement(), load_exports(), sample(), score(), stratum(), view(), cohens_g(), cohens_kappa() (+14 more)

### Community 33 - "org.junit.jupiter.api.Test"
Cohesion: 0.04
Nodes (15): EventsTest, IntegrationTest, LibraryTest, LlmClientTest, SmokeTest, SentenceRenderingTest, ElementMappingTest, AgentTest (+7 more)

### Community 34 - "Poller"
Cohesion: 0.13
Nodes (7): clean(), nats_details(), Poller, check(), _reason(), valid_status(), test_nats_details_ignores_other_shapes()

### Community 35 - "ArdocodeApproach"
Cohesion: 0.11
Nodes (7): BenchmarkEquivalenceTest, CorenlpClient, Case, ExarchPortTest, Case, TransarcEquivalenceTest, TlrInput

### Community 36 - "C36: go_pkg_github_com_neo4j_neo4j_go_driver_v6_neo4j_a"
Cohesion: 0.08
Nodes (18): Client, Driver, fakeDriver, fakeSession, fakeTx, MemoryLimitError, neo4jDriver, neo4jSession (+10 more)

### Community 37 - "SkillExecutor.java"
Cohesion: 0.03
Nodes (16): A2aServer, Outcome, Seen, SkillExecutor, UnitTest, Stored, ForbiddenException, ServiceAuth (+8 more)

### Community 38 - "Principal"
Cohesion: 0.11
Nodes (19): endpoint(), authorize(), plugin_principal(), Principal, code(), test_actor_and_unrestricted_admin(), test_admin_operations_need_unrestricted_admin(), test_deny_messages() (+11 more)

### Community 39 - "time"
Cohesion: 0.07
Nodes (36): Compose, count_workload(), docker_api(), evaluate(), file_mix(), filler_schema(), generate(), http_latency() (+28 more)

### Community 40 - "sandman_cli/classification.py"
Cohesion: 0.15
Nodes (29): _ask(), build_update(), classify(), edits_of(), _file_json(), _hit(), _how(), interactive() (+21 more)

### Community 41 - "TlrContext"
Cohesion: 0.08
Nodes (8): Acm, ArdocoRuns, Out, Entry, TextCache, TransarcApproachTest, CandidateLink, TlrContext

### Community 42 - "C42: stack.rs, CANCELLED, classifies_states()"
Cohesion: 0.07
Nodes (57): CANCELLED, classifies_states(), classify(), command(), Container, containers(), diagnose(), diagnoses_known_failures() (+49 more)

### Community 43 - "C43: environment, environment, JAVA_TOOL_OPTIONS"
Cohesion: 0.10
Nodes (55): environment, environment, JAVA_TOOL_OPTIONS, OTEL_EXPORTER_OTLP_ENDPOINT, OTEL_SDK_DISABLED, QUARKUS_OTEL_EXPORTER_OTLP_ENDPOINT, QUARKUS_OTEL_SDK_DISABLED, SANDMAN_ADMIN_PASSWORD_FILE (+47 more)

### Community 44 - "test_rules.py"
Cohesion: 0.19
Nodes (21): ingestion(), skills(), test_created_versions_alone_do_not_derive(), test_deleted_artifacts_derive(), test_derivation_ingestion_never_derives(), test_derived_model_version_never_derives(), test_disabled_derives_nothing(), test_other_kinds_do_not_derive() (+13 more)

### Community 45 - "managed.rs"
Cohesion: 0.06
Nodes (58): add(), AppUpdate, archive(), builds_cli_image_commands(), builds_compose_commands(), builds_download_url_and_curl_args(), builds_release_curl_args(), bundle_invalid() (+50 more)

### Community 46 - "a2a.py"
Cohesion: 0.05
Nodes (9): _Authenticator, _authenticator(), load_card(), _RequireToken, serve(), Skill, EventSink, status_route() (+1 more)

### Community 47 - ".runApproach"
Cohesion: 0.08
Nodes (8): Version, TraceLinkApproach, Changed, LinkRow, LinkStore, PendingEvent, Reviewed, FailingApproach

### Community 48 - "C48: description, required, type"
Cohesion: 0.04
Nodes (52): description, required, type, description, required, type, description, enum (+44 more)

### Community 49 - "Reader"
Cohesion: 0.10
Nodes (12): resolve(), change_set(), _limited(), paths(), report(), work(), traverse(), Reader (+4 more)

### Community 50 - "ScriptedLlmClient"
Cohesion: 0.26
Nodes (18): answer(), ask(), call(), explore_queries(), setup(), test_budgets_stop_the_loop_without_rows(), test_cypher_only_runs_nothing(), test_disabled_strategy_is_501() (+10 more)

### Community 51 - "Parser"
Cohesion: 0.13
Nodes (4): Parser, Part, src_text(), Tok

### Community 52 - "test_query.py"
Cohesion: 0.14
Nodes (28): validate_shared(), ask(), cypher(), llm(), test_cypher_binds_project_and_limit(), test_exports_with_empty_graph(), test_forged_row_of_another_project_is_rejected_and_logged(), test_guard_rejection_is_422_problem() (+20 more)

### Community 53 - "test_build_site.py"
Cohesion: 0.09
Nodes (17): strings(), sync_problems(), chromium(), comp(), data(), meta(), test_anchor_slugs(), test_build_does_not_use_git_tags() (+9 more)

### Community 54 - "C54: required, type, required"
Cohesion: 0.04
Nodes (50): required, type, required, type, description, required, type, required (+42 more)

### Community 55 - "System Overview"
Cohesion: 0.14
Nodes (17): Agent Libraries (Python and Java), Cross-language conformance vectors, KgClient and RunRecorder, Contract-First Interfaces, Five event types catalog, validate_contracts.py validation pipeline, Architecture wiki index, Knowledge Graph Schema and Persistence (+9 more)

### Community 56 - "build_router"
Cohesion: 0.09
Nodes (50): answer_parts(), build_router(), admin(), admin_create_user(), admin_disable(), admin_only(), admin_page(), admin_remove_member() (+42 more)

### Community 57 - "requirements.py"
Cohesion: 0.10
Nodes (15): add_warnings(), clean_kind(), component_listing(), document_format(), drop_lines(), extract(), extract_document(), stub() (+7 more)

### Community 58 - "document-converter/tests/test_app.py"
Cohesion: 0.08
Nodes (29): create_app(), ConversionError, Limits, blob(), fake(), pdf_pages(), _status_error(), test_converter_env_has_no_secrets() (+21 more)

### Community 59 - "test_units.py"
Cohesion: 0.08
Nodes (15): ConfigError, llm_mode(), value(), _GroupLogHandler, FlakyJs, RecordingKg, test_config_loaders_validate_against_contract_schemas(), test_group_log_file_is_0660_under_umask_and_symlinks_are_refused() (+7 more)

### Community 60 - "Env"
Cohesion: 0.07
Nodes (40): Env, test_cookie_secure_flag(), test_csrf_required_on_post(), test_cypher_endpoint_with_csrf(), test_fragment_polling_does_not_extend_the_idle_session(), test_html_routes_redirect_to_login(), test_json_routes_return_401(), test_login_body_is_capped() (+32 more)

### Community 61 - "sandman_cli/__main__.py"
Cohesion: 0.11
Nodes (24): fetch_rows(), read_file(), build_mapping(), rename(), build_archive(), build_manifest(), _cell(), eval_compare() (+16 more)

### Community 62 - "FakeGraph"
Cohesion: 0.08
Nodes (20): env(), FakeGraph, FakeKg, make_app(), test_rate_limit_keys_on_forwarded_client_of_trusted_proxy(), viewer_env(), replay_env(), test_down() (+12 more)

### Community 63 - "edu.kit.kastel.mcse.ardoco.core.api.models.ModelFormat"
Cohesion: 0.13
Nodes (8): ExternalLink, ExternalLinksStep, Stats, IdRunner, NormalForm, Findings, StandaloneBaseline, TlrLinksEquivalenceTest

### Community 64 - "C64: btreeset, digest, event_from_json"
Cohesion: 0.09
Nodes (27): canonical_json(), collapse_ws(), evidence_hash(), fingerprint(), new_run_id(), normalize_concept_name(), section_local_key(), sentence_local_key() (+19 more)

### Community 65 - "C65: description, required, type"
Cohesion: 0.05
Nodes (42): description, required, type, required, type, required, type, description (+34 more)

### Community 66 - "C66: config.json, chat_completion, chat_completion_stre"
Cohesion: 0.05
Nodes (44): chat_completion, chat_completion_stream, embedding, admin_password, admin_username, is_enabled, client, enable_logging (+36 more)

### Community 67 - "clear"
Cohesion: 0.12
Nodes (50): api(), ApiError, cypher(), StackState, lastLines(), latestWorkflow(), needsCause(), reviewable() (+42 more)

### Community 68 - "C68: nlquery.py, baseline(), classify()"
Cohesion: 0.10
Nodes (25): baseline(), classify(), cmd_baseline(), cmd_classifier(), cmd_classify(), cmd_exec(), cmd_retrieval(), cmd_validate() (+17 more)

### Community 69 - "ElementMapping"
Cohesion: 0.20
Nodes (5): Artifact, ElementMapping, Located, Result, TypeInfo

### Community 70 - "C70: keys.rs, account(), dedupes_same_kind_and_value_on"
Cohesion: 0.11
Nodes (35): account(), dedupes_same_kind_and_value_only(), delete(), delete_key(), FILE, get_key_value(), get_value(), hint() (+27 more)

### Community 71 - "C71: sandman-agent/package.json, dependencies, @a2a-js/"
Cohesion: 0.06
Nodes (40): dependencies, @a2a-js/sdk@^1.3.0, ajv@^8.20.0, ajv-formats@^3.0.1, canonicalize@^5.1.0, @nats-io/jetstream@^3.4.0, @nats-io/transport-node@^3.4.0, neo4j-driver@^6.3.0 (+32 more)

### Community 73 - "CodeModelClient"
Cohesion: 0.05
Nodes (16): ArtemisApproach, ArtemisApproachBase, Flavor, CLASS, COMPONENT, DATAFILE, EXARCH, TRANSARC (+8 more)

### Community 74 - "os"
Cohesion: 0.05
Nodes (37): write_atomic(), test_write_atomic_failure_keeps_target(), test_write_atomic_replaces_and_leaves_nothing(), connect(), export(), _fetch(), _jcs(), main() (+29 more)

### Community 75 - "A2aClient"
Cohesion: 0.10
Nodes (10): A2aClient, snapshot(), TaskSnapshot, A2aPluginClient, client_span(), test_a2a_client_to_server_shares_trace(), test_failed_task_is_marked(), wait() (+2 more)

### Community 76 - "C76: vectorCase, go_pkg_github_com_nats_io_nats_go, go_"
Cohesion: 0.12
Nodes (23): vectorCase, errorCode(), find(), send(), setup(), stateOf(), taskOf(), TestAgentCardAndStatusRoute() (+15 more)

### Community 77 - "removal.py"
Cohesion: 0.11
Nodes (24): agreement(), baseline_agreement(), baseline_links(), components(), counts(), detect(), drop_component(), drop_files() (+16 more)

### Community 78 - "DecisionMentionTest"
Cohesion: 0.16
Nodes (4): Element, DecisionMention, DecisionMentionTest, GroundingTest

### Community 79 - "A2aServerTest"
Cohesion: 0.11
Nodes (7): CappedHttpClient, A2AHttpResponse, Delete, Get, Post, Req, TooLargeException

### Community 80 - "test_console.py"
Cohesion: 0.15
Nodes (30): archive(), console_login(), csrf_of(), link_row(), logged_in(), post(), test_administration(), test_ask_auto_shows_classification_badge_with_escaped_reason() (+22 more)

### Community 81 - "x-agent-env"
Cohesion: 0.12
Nodes (15): name, x-agent-env, OTEL_EXPORTER_OTLP_ENDPOINT, OTEL_SDK_DISABLED, SANDMAN_ARTIFACT_STORE, SANDMAN_CONFIG_DIR, SANDMAN_KG_PASSWORD_FILE, SANDMAN_KG_URI (+7 more)

### Community 82 - "Run 3: full benchmark set with `openai/gpt-6-luna` (2026-11-13)"
Cohesion: 0.10
Nodes (18): Cost, Cost and time, Decision and evidence limits (2026-11-12), Evaluation T3.9: classic against ArTEMiS, MediaStore (SAD to SAM, 31 gold links), Not done in run 1, Result: trace links, SAD to SAM, Run 1: `qwen3:4b` (local), TeaStore (+10 more)

### Community 83 - "A2aClient"
Cohesion: 0.12
Nodes (10): TaskSnapshot, CodeModelClientTest, Script, Script, Script, Script, Script, Supplier<> (+2 more)

### Community 84 - "store.rs"
Cohesion: 0.06
Nodes (50): paths(), app_settings_defaults_and_round_trip(), app_settings_tolerate_bad_files(), AppSettings, check_version(), checkout_needs_compose_file(), checkout_version(), checkout_version_check() (+42 more)

### Community 85 - "C85: async_trait, build_event, default_contracts_dir"
Cohesion: 0.11
Nodes (9): answers_a_repeated_message_id_without_running_the_skill_again(), completes_a_valid_invocation_with_one_result_artifact_and_one_event(), Harness, harness(), RecoverSkill, rejects_invalid_invocations_from_the_vectors(), rejects_requests_without_a_valid_token(), serves_the_agent_card_and_the_status_route() (+1 more)

### Community 86 - "dev.langchain4j.data.embedding.Embedding"
Cohesion: 0.10
Nodes (5): ArtemisChatModel, Connection, AbstractExecutionStage, ChatBridge, Connection

### Community 87 - "Element"
Cohesion: 0.14
Nodes (7): ElementStore, SourceElementStore, CosineSimilarity, RetrievalStrategy, TargetElementStore, Element, Pair

### Community 88 - "C88: newRunId(), kg.ts, isMemoryLimit()"
Cohesion: 0.09
Nodes (14): llmMode(), newRunId(), isMemoryLimit(), KgClient, KgDriver, KgSession, KgTx, MemoryLimitError (+6 more)

### Community 89 - "ArdocoIncrementalTest"
Cohesion: 0.13
Nodes (3): ArdocoIncrementalTest, Seeded, PruneTraceLinksTest

### Community 90 - ".cypher"
Cohesion: 0.15
Nodes (8): work(), jsonable(), is_memory_limit(), MemoryLimitError, guarded(), work(), unit(), rows()

### Community 91 - "text.py"
Cohesion: 0.11
Nodes (14): sentence_local_key(), _blocks(), extract(), _finish_sections(), _normalize(), _pieces(), _plain_blocks(), render_sentences() (+6 more)

### Community 92 - "C92: mediacache, mini/src/main/java/mini/MediaCache.jav"
Cohesion: 0.11
Nodes (11): MediaCache, MediaCache, MediaCacheTest, MediaCache, MediaCacheTest, MediaCache, MediaCacheTest, MediaCache (+3 more)

### Community 93 - "test_documents.py"
Cohesion: 0.11
Nodes (13): ConversionError, converter_client(), to_markdown(), client(), run_skill(), test_converter_down_falls_back(), test_converter_rejection_falls_back_and_others_extract(), test_error_detail_is_bounded_and_network_errors_are_wrapped() (+5 more)

### Community 94 - "C94: Example, Feedback, .escape()"
Cohesion: 0.14
Nodes (5): Example, Feedback, Entry, FeedbackAdaptation, FeedbackAdaptationTest

### Community 95 - "C95: resources/approaches.yaml, approaches, ardoco"
Cohesion: 0.06
Nodes (34): approaches, ardoco, ardocode, decision-mention, lissa, stub-name-match, test-environment-down, test-failing (+26 more)

### Community 96 - "C96: callerKey, executor, .agentMessage()"
Cohesion: 0.11
Nodes (14): callerKey, executor, Options, outcome, schemaRefs, seenEntry, Skill, SkillContext (+6 more)

### Community 98 - "a2a.test.ts"
Cohesion: 0.08
Nodes (19): CALLS, deref(), DIR, docs, load(), operations(), props(), responseSchema() (+11 more)

### Community 99 - "cli/tests/test_classification.py"
Cohesion: 0.24
Nodes (20): env(), ingest(), project(), run(), server(), test_check_exit_code_and_pin_legacy(), test_edited_block_needs_force(), test_files_and_json() (+12 more)

### Community 100 - "C100: EventPublisher, fakeMsg, .Ack()"
Cohesion: 0.10
Nodes (15): EventPublisher, fakeMsg, Handle, Handler, Msg, Publisher, PublishError, Connect() (+7 more)

### Community 101 - "C101: pages.yml, runs-on, steps"
Cohesion: 0.06
Nodes (33): runs-on, steps, concurrency, cancel-in-progress, group, environment, needs, permissions (+25 more)

### Community 102 - "test_console_graph_traverse.py"
Cohesion: 0.20
Nodes (19): bulk(), by_key(), get(), labels_of(), mg(), node_id(), nodes_of(), post_query() (+11 more)

### Community 103 - "RecoverTraceLinks"
Cohesion: 0.13
Nodes (5): Approaches, Entry, RecoverTraceLinks, ApproachesFallbackTest, Fake

### Community 104 - "create_app"
Cohesion: 0.17
Nodes (15): ready(), create_app(), actor(), admin(), cancel_workflow(), create_request(), create_workflow(), decide_approval() (+7 more)

### Community 105 - "C105: rules.yaml, debounceSeconds, source"
Cohesion: 0.06
Nodes (32): debounceSeconds, source, target, maxConcurrentPerAgent, modelDerivation, enabled, projects, planner (+24 more)

### Community 106 - "C106: go_pkg_crypto_rand, go_pkg_crypto_sha256, go_pkg_e"
Cohesion: 0.12
Nodes (22): canonCases, vecFile, load(), TestConformance(), TestGeneratedIDs(), asciiLower(), CanonicalJSON(), CanonicalJSONBytes() (+14 more)

### Community 107 - "test_alerts.py"
Cohesion: 0.13
Nodes (16): Alert, AlertEngine, budget_alert(), Clock, clock(), engine(), entries(), lines() (+8 more)

### Community 108 - "C108: Knowledge graph page template, History page templa"
Cohesion: 0.08
Nodes (33): Knowledge graph page template, History page template, Login page template, Project detail page template, Projects list page template, Resources page template (traverse and cAdvisor), Services page template, _services.html fragment (+25 more)

### Community 109 - "create_app"
Cohesion: 0.06
Nodes (39): create_app(), alerts_fragment(), api_cypher(), api_services(), gateway_fragment(), gateway_page(), graph_page(), http_error() (+31 more)

### Community 110 - ".check"
Cohesion: 0.10
Nodes (6): ArchitecturalStyleIdDetector, CodeStatementDetector, Validator, Verdict, ProgrammingLanguageIdDetector, CodeStatementToolsTest

### Community 111 - "src-tauri/src/lib.rs"
Cohesion: 0.11
Nodes (18): AppState, delete_project(), forget_system(), get_defaults(), list_projects(), load_app_settings(), open_external(), pick_files() (+10 more)

### Community 112 - "test_enrichment.py"
Cohesion: 0.12
Nodes (33): BudgetExceededError, _gateway_error(), PolicyError, deny(), embed(), embed(), counts(), cypher() (+25 more)

### Community 113 - "embed"
Cohesion: 0.10
Nodes (16): embed(), one(), EmbedConfig, embedding_text(), _reusable(), _select(), _write(), work() (+8 more)

### Community 114 - "test_extraction.py"
Cohesion: 0.08
Nodes (53): helper(), Service, match_references(), art(), classified(), created(), cypher(), cypher_write() (+45 more)

### Community 115 - "CodeService"
Cohesion: 0.06
Nodes (18): Code extractor (ArDoCo), Determinism, Element mapping, Flow, Image, Input safety, Limits and resources, Skills and callers (+10 more)

### Community 116 - "test_authz.py"
Cohesion: 0.11
Nodes (11): detail(), any_route(), validate_problem(), validate_projects(), workflow(), headers_for(), _matches(), _operations() (+3 more)

### Community 117 - "C117: ambiguous_python_import_0f11bdba2b85, ambiguous_py"
Cohesion: 0.18
Nodes (17): ask(), embed_graph(), FakeLlm, graph(), onehot(), test_citation_outside_rows_and_evidence_is_dropped(), test_cloud_project_uses_default_route(), test_cypher_only_and_dry_run_embed_nothing() (+9 more)

### Community 118 - "i18n.ts"
Cohesion: 0.17
Nodes (12): de, en, Key, CATALOGUES, getLanguage(), Params, setLanguage(), translate() (+4 more)

### Community 119 - "C119: desktop/package.json, dependencies, cytoscape@^3.3"
Cohesion: 0.08
Nodes (30): dependencies, cytoscape@^3.34.4, @tauri-apps/api@^2.12.4, devDependencies, @tauri-apps/cli@^2.12.4, @types/cytoscape@^3.21.9, @types/node@^26.6.6, typescript@^7.0.2 (+22 more)

### Community 120 - "C120: cmd(), hasToken(), KeyInfo"
Cohesion: 0.12
Nodes (40): AppUpdate, cmd(), connectSystem(), createManagedProject(), Ctx, hasToken(), Lifecycle, loadAppSettings() (+32 more)

### Community 121 - "C121: TokenVerifier, .Caller(), .CallerFromHeader()"
Cohesion: 0.10
Nodes (14): TokenVerifier, Serve(), ActorFromMetadata(), AuthenticatorFor(), BearerToken(), Authenticator, NewTokenVerifier(), TestActorOnlyFromOrchestrator() (+6 more)

### Community 122 - "C122: context, dockerfile, build"
Cohesion: 0.15
Nodes (20): context, dockerfile, build, build, build, build, build, build (+12 more)

### Community 123 - "C123: condition, required, depends_on"
Cohesion: 0.12
Nodes (24): condition, required, depends_on, code-extractor-ardoco, kg-migrate, llm-replay, nats, plugin-stubs (+16 more)

### Community 124 - "UserStore"
Cohesion: 0.07
Nodes (5): Decisions, now(), _later(), row_dict(), UserStore

### Community 125 - "io"
Cohesion: 0.09
Nodes (23): export_tracelinks(), to_csv(), test_inconsistencies_csv_has_cause_column(), _lissa_id(), _local_key(), read_links(), rows_to_links(), _sort_key() (+15 more)

### Community 126 - "Stack"
Cohesion: 0.07
Nodes (21): swap(), impact(), test_second_ingestion_reports_changed_requirement_and_linked_elements(), test_decision_is_linked_and_listed_when_the_named_file_changes(), test_declared_link_is_confirmed_and_resolves_the_untraced_requirement(), console(), links(), post_form() (+13 more)

### Community 127 - "C127: test_dashboard.py, compose_command(), dashboard()"
Cohesion: 0.14
Nodes (24): compose_command(), dashboard(), e2e_project(), password(), run(), services(), test_events_page_shows_the_ingestion_event(), seen() (+16 more)

### Community 128 - "Classifier"
Cohesion: 0.16
Nodes (5): Message, ClassificationResult, LissaChat, ReasoningClassifier, SimpleClassifier

### Community 129 - "C129: required, type, properties"
Cohesion: 0.07
Nodes (30): required, type, properties, description, required, type, description, required (+22 more)

### Community 130 - "a2a.ts"
Cohesion: 0.08
Nodes (25): express@^5.3.0, ACTOR_KEY, CardRaw, dataPart(), ERROR_KEY, Executor, Outcome, serve() (+17 more)

### Community 131 - "CodeModelEquivalenceTest"
Cohesion: 0.16
Nodes (3): BenchmarkCode, Entry, CodeModelEquivalenceTest

### Community 132 - "protocol.rs"
Cohesion: 0.16
Nodes (20): TaskState, Completed, Failed, Rejected, Submitted, Working, error_body(), Invocation (+12 more)

### Community 133 - "ArdocoIdDetector"
Cohesion: 0.09
Nodes (12): ArdocoIdDetector, Cached, KgInput, LinkPair, ModelElement, Sentence, Version, ArdocoIdDetectorTest (+4 more)

### Community 134 - "C134: test_planner.py, Harness, .calls()"
Cohesion: 0.14
Nodes (21): TokenVerifier, PlannerConfig, h(), Harness, reply(), step(), test_approval_needs_a_user_actor(), test_approve_runs_exactly_once() (+13 more)

### Community 135 - "C135: ambiguous_python_import_2d2c25cb8c66, test_auto.py"
Cohesion: 0.23
Nodes (18): ask(), enable(), Router, _stub(), test_auto_dispatches_to_each_enabled_strategy(), stub(), test_auto_end_to_end_cypher_and_explore(), test_classifier_failure_falls_back_to_cypher() (+10 more)

### Community 136 - "C136: description, owner, properties"
Cohesion: 0.07
Nodes (29): description, owner, properties, required, type, description, required, type (+21 more)

### Community 138 - "gateway.py"
Cohesion: 0.10
Nodes (21): add_rates(), Budget, GatewayClient, GatewaySnapshot, _group(), parse_budgets(), parse_metrics(), quantile() (+13 more)

### Community 139 - "KgClient"
Cohesion: 0.09
Nodes (11): KgClient, work(), work(), _migrate(), _no_retry_on_memory_limit(), RunRecorder, test_cleanup_stale_removes_only_facts_created_by_unfinished_runs(), test_init_schema_is_idempotent() (+3 more)

### Community 140 - "TransitionTableTest"
Cohesion: 0.12
Nodes (9): Lifecycle, Status, ACCEPTED, DEFERRED, OPEN, REJECTED, REOPENED, RESOLVED (+1 more)

### Community 141 - "t24_guided.py"
Cohesion: 0.09
Nodes (21): build_updates(), code_files(), copy_back(), f1_of(), failed_steps(), git_head(), Guide, main() (+13 more)

### Community 142 - "GraphError"
Cohesion: 0.28
Nodes (5): GraphError, GraphService, in_project(), ConsoleGraph, visible()

### Community 143 - "test_stubs.py"
Cohesion: 0.19
Nodes (15): artifact(), detect_client(), extract_input(), fake_query_service(), plugin_client(), test_detect_auth_validation_and_manifest(), test_detect_counts_elements_via_query_service_with_own_token(), test_detect_non_ascii_token_and_bad_port_are_client_errors() (+7 more)

### Community 144 - "Env"
Cohesion: 0.16
Nodes (31): Env, run_manual(), statuses(), test_action_key_vectors(), test_agent_activity_is_stored_while_running_and_dropped_after(), test_blocked_workflow_retry_resumes_and_non_blocked_conflicts(), test_budget_exceeded_blocks_step(), test_cancel_sends_cancel_task() (+23 more)

### Community 145 - "test_models.py"
Cohesion: 0.19
Nodes (17): keys(), pairs(), pcm(), test_duplicate_ids_first_wins(), test_every_key_occurs_in_source(), test_file_key_id_is_skipped_and_names_bounded(), test_hostile_xml_is_rejected(), test_malformed_xml_raises() (+9 more)

### Community 146 - "C146: description, required, type"
Cohesion: 0.07
Nodes (28): description, required, type, properties, description, required, type, enum (+20 more)

### Community 147 - "recover-trace-links skill (one Run per approach)"
Cohesion: 0.14
Nodes (16): Plugin System (Extractors and Detectors), deploy/gen-secrets.sh secret generation, extract-artifact-versions skill, DetectionService single-transaction run, InconsistencyDetector SPI and DetectorRegistry, Fingerprint and evidenceHash identity, StubUntracedDetector, Cassette keying (RFC 8785 JCS body hash) (+8 more)

### Community 148 - "C148: go_pkg_github_com_openai_openai_go_v3, go_pkg_gith"
Cohesion: 0.10
Nodes (10): gatewayError(), traceOpts(), Traceparent(), BudgetExceededError, ChatRequest, ChatResponse, Client, Message (+2 more)

### Community 149 - "document-converter/tests/test_app.py"
Cohesion: 0.16
Nodes (22): blob(), env(), Env, fake(), make(), test_conversion_errors_are_422_with_bounded_detail(), test_conversions_are_serialized(), test_convert() (+14 more)

### Community 150 - "C150: sink, .count(), .Publish()"
Cohesion: 0.13
Nodes (8): sink, Error, Contracts, leaves(), normalize(), BuildEvent(), Event, PublishOptions

### Community 151 - "Upstream"
Cohesion: 0.15
Nodes (14): Upstream, make(), test_all_up_with_infrastructure(), test_gateway_outage_clears_snapshot_and_rates(), test_infrastructure_down_and_error_bodies_not_kept(), test_invalid_status_document_is_degraded(), test_loop_survives_errors_and_stops(), test_not_ready_is_down() (+6 more)

### Community 152 - "dashboard/tests/test_traverse.py"
Cohesion: 0.32
Nodes (15): count(), node_names(), seed(), service(), test_cartesian_product_hits_the_memory_limit(), test_cypher_box_rejects(), test_cypher_box_returns_table_and_graph(), test_database_errors_are_mapped_to_short_messages() (+7 more)

### Community 153 - "C153: schema.yaml, description, owner"
Cohesion: 0.09
Nodes (21): description, owner, description, owner, description, owner, description, owner (+13 more)

### Community 155 - "C155: traceview.js, applyFilters(), build()"
Cohesion: 0.18
Nodes (25): applyFilters(), build(), checked(), clearSelection(), columnOf(), columnsLayout(), el(), filterLinks() (+17 more)

### Community 156 - "classify_tree.py"
Cohesion: 0.05
Nodes (54): 3.1 One shared classifier (uniform result), 3.2 New kind `documentation`, 8. Work packages and order, guess(), heuristic(), found(), _hit(), _is_test_name() (+46 more)

### Community 157 - "test_corenlp_gateway.py"
Cohesion: 0.14
Nodes (12): caller(), compose_service(), gateway(), networks(), request(), test_a_container_on_internal_cannot_reach_the_gateway_but_a_caller_on_corenlp_can(), test_allowed_requests_carry_only_the_gateway_credentials(), test_credentials_are_in_no_compose_file_or_container_setting() (+4 more)

### Community 158 - "C158: ambiguous_python_import_df7ecd1e44a4, test_impact."
Cohesion: 0.20
Nodes (18): current(), el(), get(), seed(), test_bad_bounds_are_400(), test_bad_ingestion_id_is_rejected(), test_complete_follows_workflow_status(), test_depth_limit_and_same_artifact_filter() (+10 more)

### Community 159 - "C159: env.rs, appends_missing_key_and_no_overwrite_witho"
Cohesion: 0.10
Nodes (22): appends_missing_key_and_no_overwrite_without_value(), apply(), default_view(), DOTENV, GATEWAY, get_var(), keeps_unrelated_lines_and_comments(), rejects_injection() (+14 more)

### Community 160 - "C160: go_pkg_context, go_pkg_github_com_neo4j_neo4j_go_d"
Cohesion: 0.14
Nodes (13): neo4jTx, RunRecorder, RunStart, Usage, Writer, NewWithDriver(), Now(), neoErr() (+5 more)

### Community 161 - "Service"
Cohesion: 0.12
Nodes (4): relay(), _evidence_item(), _json(), Service

### Community 162 - "FakeGateway"
Cohesion: 0.24
Nodes (3): ClassificationTask, ClassifierTest, FakeGateway

### Community 163 - "components.yaml"
Cohesion: 0.13
Nodes (14): edges, from, kind, to, glossary, term, text, intro (+6 more)

### Community 164 - "DeriveSkill"
Cohesion: 0.08
Nodes (11): DeriveSkill, listing(), head_of(), ingest(), apply(), KindRule, Manifest, manifest_of() (+3 more)

### Community 165 - "C165: description, owner, properties"
Cohesion: 0.05
Nodes (38): properties, description, required, type, description, required, type, description (+30 more)

### Community 166 - "C166: required, type, description"
Cohesion: 0.07
Nodes (28): description, required, type, required, type, description, required, type (+20 more)

### Community 167 - "T-classification-review Classification overview and correction"
Cohesion: 0.09
Nodes (22): 10. Decisions on the open points, 11. Risks, 2. Goals and non-goals, 3.3 Ignored files, 3.4 Folder tree and folding, 3.5 From decisions to rules, 3.6 The managed block in `sandman.yaml`, 3.7 Feature parity (+14 more)

### Community 168 - "re"
Cohesion: 0.04
Nodes (54): evidence_hash(), normalize_concept_name(), section_local_key(), _slug(), run_conformance(), outputs(), test_changed_outputs_need_new_classifier_version(), test_golden_cases() (+46 more)

### Community 169 - "C169: arc, constanttimeeq, auth.rs"
Cohesion: 0.11
Nodes (16): required, type, agent, actor_from_metadata(), Authenticator, authenticator_for(), bearer_token(), ct_eq() (+8 more)

### Community 170 - "C170: inconsistency/plugins.yaml, enabled, params"
Cohesion: 0.09
Nodes (29): enabled, params, enabled, fallbackFor, params, enabled, params, detectors (+21 more)

### Community 171 - "with_span"
Cohesion: 0.11
Nodes (7): LlmClient, LlmError, BudgetExceeded, Gateway, Policy, trace_headers(), with_span()

### Community 172 - "C172: sandman_query/static/graph.js, add(), applyFilters"
Cohesion: 0.16
Nodes (16): add(), applyFilters(), checked(), drawLegend(), fail(), fill(), get(), hue() (+8 more)

### Community 173 - "metrics_t27.py"
Cohesion: 0.08
Nodes (21): answers(), enroll(), evaluate(), gold_file(), logged_names(), macro(), main(), predicted() (+13 more)

### Community 174 - "test_server.py"
Cohesion: 0.18
Nodes (14): session(), Ctx, call(), open_session(), recording(), handler(), test_all_tools_are_listed(), test_both_as_of_values_are_rejected_without_a_request() (+6 more)

### Community 175 - "test_traceview.py"
Cohesion: 0.33
Nodes (7): element_row(), finding_row(), link_row(), test_element_detail_validates(), test_unknown_element_is_404_and_bad_id_is_400(), test_view_groups_findings_and_validates(), test_view_truncates_at_cap()

### Community 176 - "Task routing map"
Cohesion: 0.13
Nodes (21): Spike T0.4 gateway and A2A interop, NATS JetStream Event Bus, OpenWiki root index, LLM Gateway (Bifrost), Configuration and Environment Variables, Deployment and Compose Stack, Single-server Docker Compose stack, Dev overlay and make infra (+13 more)

### Community 177 - "C177: cap_add, cap_drop, depends_on"
Cohesion: 0.09
Nodes (22): cap_add, cap_drop, depends_on, entrypoint, environment, group_add, image, mem_limit (+14 more)

### Community 179 - "SkillError"
Cohesion: 0.12
Nodes (7): _Executor, json_value(), SkillError, _struct(), actor_from_metadata(), bind(), reset()

### Community 180 - "C180: Testing index, Testing and CI, Path-filtered GitHu"
Cohesion: 0.12
Nodes (21): Testing index, Testing and CI, Path-filtered GitHub Actions CI pipeline, Cross-language conformance vectors, Contract validation (validate_contracts.py), e2e walking skeleton test, Make targets (test, lint, guard, contracts, e2e), Network-free in-process unit tests (ASGITransport, MockTransport) (+13 more)

### Community 181 - "ProjectStats"
Cohesion: 0.12
Nodes (11): _count(), _grouped(), ProjectStats, one(), Stats, seed(), test_failing_queries_show_na_only_for_that_figure(), test_figures_match_hand_computed_values() (+3 more)

### Community 182 - "test_check_env.py"
Cohesion: 0.15
Nodes (21): run(), run_without_creating(), test_compose_ollama_without_key_ok(), test_corenlp_local_does_not_check_the_remote_file(), test_corenlp_mode_read_from_dotenv(), test_corenlp_other_mode_fails(), test_corenlp_remote_needs_real_credentials(), test_corenlp_url_must_be_https_or_the_compose_provider() (+13 more)

### Community 183 - "C183: concepts.schema.json, additionalProperties, items"
Cohesion: 0.09
Nodes (21): additionalProperties, items, maxItems, type, maximum, minimum, type, additionalProperties (+13 more)

### Community 186 - "C186: tlr-agent THIRD-PARTY licenses, ArDoCo (MIT, 2.1.0"
Cohesion: 0.13
Nodes (22): tlr-agent THIRD-PARTY licenses, ArDoCo (MIT, 2.1.0), Caddy corenlp-gateway, Stanford CoreNLP (GPL-3.0-or-later), stanfordcorenlp-provider-service container, LangChain4j (Apache-2.0), LiSSA-RATLR vendored classes (MIT), wrapped.md fixture (+14 more)

### Community 187 - "C187: ambiguous_python_import_ff583931b56e, test_asof.py"
Cohesion: 0.17
Nodes (11): ask(), day(), test_api_errors(), test_before_first_ingestion_is_empty_when_nothing_was_pruned(), test_exactly_one_input(), test_intent_runs_scoped_to_the_version_ids(), test_older_than_retention_is_a_clear_error(), test_replay_activation_change_revert_and_delete() (+3 more)

### Community 188 - "AppState"
Cohesion: 0.16
Nodes (29): admin_password(), api(), ApiResponse, check_token(), client(), connect_empty_list_changes_nothing(), connect_never_overwrites_local_or_other_system(), connect_restricted_token_adds_one_project() (+21 more)

### Community 189 - "classification.js"
Cohesion: 0.22
Nodes (21): closeConfirm(), confirmWrite(), copy(), currentEdits(), drawSummary(), drawTree(), effective(), el() (+13 more)

### Community 190 - "Query Service"
Cohesion: 0.11
Nodes (24): Authentication, Roles and Trusted Forwarding, Cypher Guard and NL Querying, Inconsistency Lifecycle (ADR-0007), Concepts index, SANDMAN CLI, Optional compose profiles (dashboard, obs, local-llm, stubs, resources), Admin dashboard (ADR-0016, M1), StatusTracker and /v1/status contract (+16 more)

### Community 191 - "CorenlpClientTest"
Cohesion: 0.16
Nodes (8): Eolonly, AUTO, FALSE, TRUE, Provider, CorenlpClientTest, Reply, Seen

### Community 192 - "C192: events.ts, buildEvent(), connectJetStream()"
Cohesion: 0.09
Nodes (25): buildEvent(), CONSUMER_BACKOFF, consumerConfig(), eventFromJson(), eventToJson(), handleMessage(), Handler, JetStreamHandle (+17 more)

### Community 193 - "C193: Outer.java, Inner, .go()"
Cohesion: 0.13
Nodes (5): Inner, Outer, Shape, Helper, OuterTest

### Community 194 - "test_graphview.py"
Cohesion: 0.16
Nodes (8): Entity, Plan, Refused, service(), guard(), test_cypher_scopes_the_guard_and_binds_the_project(), test_guard_error_becomes_graph_error(), test_long_text_is_cut_and_marked()

### Community 195 - "SkillContext"
Cohesion: 0.12
Nodes (13): SkillContext, SkillResult, run(), run(), run(), run(), client(), Extract (+5 more)

### Community 197 - "C197: Env, Error, .Error()"
Cohesion: 0.17
Nodes (10): Env, Error, DefaultContractsDir(), errf(), FromEnv(), LLMMode(), readFile(), env() (+2 more)

### Community 198 - "test_workflows.py"
Cohesion: 0.14
Nodes (20): FakeOrchestrator, orch(), _steps(), test_activity_text_is_shown_when_present_and_escaped(), test_cancel_needs_csrf_and_forwards_with_audit_log(), test_cancel_problems_are_messages(), test_detail_escapes_and_refreshes_only_while_active(), test_detail_renders_timeline_per_state() (+12 more)

### Community 199 - "extract"
Cohesion: 0.20
Nodes (7): _attr(), extract(), _Lines, _local(), _parse(), _pcm_items(), _uml_items()

### Community 200 - "C200: tauri.conf.json, app, security"
Cohesion: 0.10
Nodes (19): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+11 more)

### Community 201 - "C201: approaches, ardoco, ardocode"
Cohesion: 0.06
Nodes (31): approaches, ardoco, ardocode, artemis, artemis-class, artemis-datafile, artemis-exarch, artemis-transarc (+23 more)

### Community 202 - "extraction-agent/tests/test_derive.py"
Cohesion: 0.19
Nodes (17): current(), derive_task(), enable(), factory(), extract_current(), FakeLlm, prepare(), snapshot() (+9 more)

### Community 203 - "Self-contained desktop app (download on first use)"
Cohesion: 0.13
Nodes (14): A: Bundle everything, B: Tag tarball and build on first start, C: Registry images, Confirmation, Consequences, Considered Options, Context and Problem Statement, Contract (+6 more)

### Community 205 - "C205: g(), h(), m()"
Cohesion: 0.13
Nodes (17): g(), h(), m(), Mu(), v(), w(), y(), be() (+9 more)

### Community 207 - "C207: strategies.yaml, classifierThreshold, enabled"
Cohesion: 0.11
Nodes (17): classifierThreshold, enabled, intentsFirst, maxExamples, maxRepairs, enabled, dimension, enabled (+9 more)

### Community 208 - "C208: healthcheck, healthcheck, healthcheck"
Cohesion: 0.42
Nodes (18): healthcheck, healthcheck, healthcheck, healthcheck, healthcheck, interval, retries, start_period (+10 more)

### Community 210 - "C210: status.rs, formats_known_unix_times(), now_rfc3339"
Cohesion: 0.17
Nodes (5): formats_known_unix_times(), now_rfc3339(), rfc3339_from_unix(), State, StatusTracker

### Community 211 - "C211: ids.ts, byUtf8(), canonicalJson()"
Cohesion: 0.13
Nodes (21): authenticatorFor(), bearerToken(), ORCHESTRATOR, PLUGIN_PREFIX, QUERY_SERVICE, TokenVerifier, byUtf8(), canonicalJson() (+13 more)

### Community 212 - "C212: sandman_dashboard/static/graph.js, add(), applyFil"
Cohesion: 0.16
Nodes (11): add(), applyFilters(), checked(), fail(), fill(), filters(), get(), hue() (+3 more)

### Community 213 - "mount"
Cohesion: 0.16
Nodes (13): schema_names(), listed(), mount(), access(), expand(), graph(), numbers(), page() (+5 more)

### Community 214 - "Password login that returns a token, and a login switch in the desktop app"
Cohesion: 0.22
Nodes (8): Acceptance criteria, Constraints, Context, Goal, Password login that returns a token, and a login switch in the desktop app, Risks, Rollback, Steps

### Community 215 - "sys"
Cohesion: 0.06
Nodes (20): download(), main(), sha256(), verify(), with_retry(), apply_limits(), convert(), converter() (+12 more)

### Community 216 - "tests/test_console_graph.py"
Cohesion: 0.19
Nodes (9): stub(), StubGraph, test_assets_are_served(), test_hidden_labels_depend_on_the_admin_flag(), test_missing_graph_answers_503_and_the_page_shows_the_reason(), test_page_has_no_inline_script_and_escapes_values(), test_page_needs_a_session_and_a_role(), test_projects_page_links_to_the_graph_without_boost() (+1 more)

### Community 217 - "test_evidence.py"
Cohesion: 0.24
Nodes (8): involved(), mg(), page(), test_changed_sentence_shows_text_position_links_runs_and_escapes(), test_gone_element_and_model_element_without_links(), test_kg_failure_renders_notice_and_keeps_the_form(), test_no_access_gets_404_and_runs_no_evidence_query(), test_unchanged_sentence_is_current_and_no_involved_element_renders()

### Community 218 - "now"
Cohesion: 0.07
Nodes (18): canonical_json(), sha256_hex(), stable_id(), ExtractSkill, key(), work(), input_key(), work() (+10 more)

### Community 219 - "test_embedding.py"
Cohesion: 0.22
Nodes (22): fit(), cypher(), embedded(), enable(), factory(), FakeEmbedder, ingest_and_extract(), ingest_more() (+14 more)

### Community 220 - "C220: cap_drop, environment, group_add"
Cohesion: 0.11
Nodes (18): cap_drop, environment, group_add, image, mem_limit, networks, pids_limit, read_only (+10 more)

### Community 221 - "C221: config.ts, ConfigError, DEFAULT_CONTRACTS_DIR"
Cohesion: 0.18
Nodes (12): actorFromMetadata(), ForbiddenError, ConfigError, DEFAULT_CONTRACTS_DIR, Env, LLM_MODES, LlmMode, readFile() (+4 more)

### Community 222 - "build_site.py"
Cohesion: 0.16
Nodes (20): build(), classify(), compose_comments(), describe_dir(), doc_links(), file_entry(), file_role(), first_paragraph() (+12 more)

### Community 223 - "C223: test_decisions.py, Any, parametrize"
Cohesion: 0.18
Nodes (10): run(), test_madr2_bullets(), test_madr3_front_matter(), test_name_falls_back_to_file_stem(), test_no_decision_section_keeps_element_and_warns(), test_nygard(), test_repository_adrs(), test_superseded() (+2 more)

### Community 224 - "Runner"
Cohesion: 0.12
Nodes (4): Intents, Runner, with_agreement(), test_agreement_count_is_the_number_of_distinct_approaches_per_pair()

### Community 225 - "InconsistencyDetector"
Cohesion: 0.09
Nodes (6): InconsistencyDetector, ScopeMode, PAIRWISE, WHOLE_PROJECT, ModelCodeDetector, ScriptedDetector

### Community 226 - "C226: Cytoscape MIT license, htmx Zero-Clause BSD licens"
Cohesion: 0.15
Nodes (17): Cytoscape MIT license, htmx Zero-Clause BSD license, admin.html user administration page, ask.html question page, base.html console layout, error.html error page, evidence.html evidence fragment, graph.html knowledge graph explorer (+9 more)

### Community 227 - "C227: site fonts README (SIL OFL 1.1), Inter font, JetBr"
Cohesion: 0.12
Nodes (15): site fonts README (SIL OFL 1.1), Inter font, JetBrains Mono font, SANDMAN Architecture Map (index.html), components.json data source, init(), layout() zone grid layout, mark() highlight and tour state (+7 more)

### Community 228 - "ArdocodeApproachTest"
Cohesion: 0.15
Nodes (3): ArdocodeApproachTest, CorenlpClient, CodeModelClient.Calls

### Community 229 - "export.rs"
Cohesion: 0.12
Nodes (30): token(), coded(), coded_text_keeps_the_english_fallback(), plain(), SEP, bad_option(), benchmark_args(), benchmark_args_hold_no_token_and_gate_the_options() (+22 more)

### Community 231 - "C231: extraction/plugins.yaml, builtin, converter"
Cohesion: 0.12
Nodes (15): builtin, converter, enabled, timeoutSeconds, explicitReferences, patterns, kinds, plugins (+7 more)

### Community 232 - "C232: models.yaml, openrouterProviders, anthropic/claude"
Cohesion: 0.20
Nodes (9): openrouterProviders, anthropic/claude-haiku-5.5, openai/gpt-4o-mini, routes, chat-alt, chat-default, chat-local, embed-default (+1 more)

### Community 233 - "test_impact_traverse.py"
Cohesion: 0.29
Nodes (8): impact(), mg(), test_changes_and_distance_two_path(), test_depth_one_hides_distance_two(), test_first_ingestion_lists_all_as_added(), test_foreign_ingestion_id_is_404(), test_limit_truncates(), test_rejected_link_same_artifact_and_foreign_project_are_excluded()

### Community 234 - "test_evaluation_nlquery.py"
Cohesion: 0.18
Nodes (10): item(), test_baseline_matches_like_the_service(), test_classify_posts_auto_and_records_errors(), test_cli_end_to_end(), test_confusion(), test_counts_do_not_claim_target(), test_exec_accuracy(), test_leakage() (+2 more)

### Community 235 - "Artifact"
Cohesion: 0.20
Nodes (7): Artifact, ArtifactType, REQUIREMENT, SOFTWARE_ARCHITECTURE_DOCUMENTATION, SOFTWARE_ARCHITECTURE_MODEL, SOURCE_CODE, SingleArtifactPreprocessor

### Community 236 - "test_sampler.py"
Cohesion: 0.38
Nodes (11): Entry, Clock, make(), poller(), rows(), test_gateway_counters_are_summed_per_virtual_key(), test_missing_entries_and_no_gateway_do_not_break_sampling(), test_one_row_set_per_interval_with_health_and_tasks() (+3 more)

### Community 237 - "test_sandman_ingest.py"
Cohesion: 0.38
Nodes (12): run(), server(), test_empty_token_fails_before_any_request(), test_failed_workflow_fails_step_with_status(), test_http_error_fails_with_status_code(), test_impact_failure_only_warns(), test_impact_summary_can_be_disabled_and_needs_success(), test_impact_summary_is_written_after_success() (+4 more)

### Community 238 - "client.py"
Cohesion: 0.24
Nodes (8): ApiError, client_for(), test_connection_error_hides_details(), test_error_carries_status_and_problem_detail(), test_error_without_problem_body_uses_reason(), test_get_sends_url_params_and_bearer_header(), handler(), test_post_sends_json_body()

### Community 239 - "resources.py"
Cohesion: 0.23
Nodes (7): cpu_rate(), _number(), parse(), _seconds(), Usage, test_parse_garbage(), test_parse_maps_compose_services_limits_and_cpu()

### Community 241 - "tokenMessage"
Cohesion: 0.06
Nodes (41): saveToken(), ASK_EXAMPLES, ASK_STRATEGIES, askErrorMessage(), AskForm, asOfSummary(), buildAskBody(), pushHistory() (+33 more)

### Community 242 - "C242: if, needs, runs-on"
Cohesion: 0.14
Nodes (15): if, needs, runs-on, steps, if, needs, runs-on, steps (+7 more)

### Community 243 - "C243: steps, python, rust"
Cohesion: 0.16
Nodes (15): steps, python, rust, if, needs, runs-on, steps, if (+7 more)

### Community 244 - "HostileInputTest"
Cohesion: 0.10
Nodes (3): Staging, SimpleFileVisitor<>, HostileInputTest

### Community 245 - "C245: contracts.rs, ContractError, .fmt()"
Cohesion: 0.24
Nodes (3): ContractError, Contracts, SCHEMA_FILES

### Community 246 - "Graph model and Cypher"
Cohesion: 0.25
Nodes (7): Code elements, Findings, Graph model and Cypher, Guard messages, Rules, Trace links, Versions of one file

### Community 247 - "create_app"
Cohesion: 0.07
Nodes (21): require_service(), trusted_actor(), create_app(), check(), create_ingestion(), get_ingestion(), get_project(), http_problem() (+13 more)

### Community 248 - "sha256_hex"
Cohesion: 0.20
Nodes (6): aliases_by_reference(), extract(), KnowledgeError, parse(), _pointer(), validate()

### Community 249 - "ContractError"
Cohesion: 0.12
Nodes (4): ContractError, load_plugin_grants(), test_config_files_are_validated_against_their_schemas(), test_strategies_config()

### Community 251 - "MCP code tools: query the code model from agents"
Cohesion: 0.10
Nodes (17): Considered Options, Context and Problem Statement, Decision Drivers, MCP server and agent skill, More Information, Acceptance criteria, Agent skill: use SANDMAN through MCP or REST, Context (+9 more)

### Community 252 - "C252: enrichment.yaml, concurrency, elements"
Cohesion: 0.14
Nodes (13): concurrency, elements, kind, label, enabled, maxConceptsPerElement, maxElementsPerRun, maxInputChars (+5 more)

### Community 253 - "C253: extraction-agent, inconsistency-agent, tlr-agent"
Cohesion: 0.13
Nodes (15): extraction-agent, inconsistency-agent, tlr-agent, condition, condition, depends_on, group_add, image (+7 more)

### Community 254 - "C254: run, defaults, if"
Cohesion: 0.14
Nodes (14): run, defaults, if, needs, runs-on, defaults, desktop, typescript (+6 more)

### Community 255 - "TransarcApproach"
Cohesion: 0.15
Nodes (3): CachedArCoTL, TransarcApproach, TransarcRunner

### Community 256 - "Query strategies"
Cohesion: 0.29
Nodes (7): As-of reads, Availability, How auto chooses, Query strategies, Related pages, Shared safety rules, Strategies

### Community 257 - "Telemetry"
Cohesion: 0.04
Nodes (8): A2aTelemetryTest, PublishException, KgClient, MemoryLimitException, Body, Instruments, Telemetry, TelemetryTest

### Community 258 - "Version"
Cohesion: 0.14
Nodes (5): KgGraph, Version, FakeGraph, test_manual_derive_runs_even_when_disabled(), test_kg_graph_versions_and_current()

### Community 259 - "build_server"
Cohesion: 0.20
Nodes (14): Tools, build_server(), ask(), get_element(), get_inconsistency(), get_ingestion_impact(), get_schema(), get_workflow() (+6 more)

### Community 260 - "register"
Cohesion: 0.19
Nodes (10): memory_ratio(), parse_size(), register(), api_history(), chosen(), history_page(), project_page(), projects_page() (+2 more)

### Community 261 - "config.rs"
Cohesion: 0.23
Nodes (10): ConfigError, Env, llm_mode(), LLM_MODES, process_env(), read_file(), Settings, settings_from_env() (+2 more)

### Community 262 - "pytest"
Cohesion: 0.04
Nodes (39): Capture, test_enrichment_on_recorded_model_output(), counts(), prune(), seed(), test_prune_removes_old_and_keeps_referenced(), client(), test_actor_header_from_non_forwarder_is_forbidden() (+31 more)

### Community 263 - "RateLimiter"
Cohesion: 0.16
Nodes (7): RateLimiter, Clock, clock(), test_rate_limiter_blocks_at_limit_and_expires(), test_rate_limiter_defaults(), test_rate_limiter_fail_counts_every_key_and_reset_clears_one(), test_rate_limiter_window_is_sliding()

### Community 264 - "ingest.rs"
Cohesion: 0.12
Nodes (23): builds_scan_and_rules_commands(), classify_args(), classify_rules(), classify_scan(), Edit, edits_json(), run(), serializes_edits_for_stdin() (+15 more)

### Community 265 - "C265: desktop/tsconfig.json, compilerOptions, lib"
Cohesion: 0.15
Nodes (12): compilerOptions, lib, module, moduleResolution, noEmit, noUnusedLocals, noUnusedParameters, skipLibCheck (+4 more)

### Community 266 - "Evaluation protocol D-8"
Cohesion: 0.28
Nodes (9): Ask intents and LLM cypher strategy, NL query evaluation set authoring guide, Independent human authors for test split, Evaluation protocol D-8, Contamination probe (perturbed benchmark), Feedback adaptation protocol (T8.2), Removal protocol for model-code detector (T7.3), Paired bootstrap, McNemar, Holm statistics (+1 more)

### Community 267 - "C267: APP_HOST, APP_PORT, LOG_LEVEL"
Cohesion: 0.15
Nodes (13): APP_HOST, APP_PORT, LOG_LEVEL, LOG_STYLE, env_file, environment, image, mem_limit (+5 more)

### Community 268 - "C268: docx, reportlab_lib_pagesizes, reportlab_lib_style"
Cohesion: 0.22
Nodes (5): paragraphs(), selfcheck_pdf(), structure_docx(), teastore_docx(), teastore_pdf()

### Community 269 - "C269: io.github.ardoco:sandman-agent-lib, io.github.ardo"
Cohesion: 0.29
Nodes (13): io.github.ardoco:sandman-agent-lib, io.github.ardoco:sandman-agent-lib-a2a, io.github.ardoco:sandman-ardoco-shadow, io.github.ardoco:sandman-ardoco-text, io.github.ardoco:sandman-code-extractor-ardoco, io.github.ardoco:sandman-inconsistency-agent, io.github.ardoco:sandman-inconsistency-detector-ardoco, io.github.ardoco:sandman-inconsistency-detector-spi (+5 more)

### Community 270 - "TaskSnapshot"
Cohesion: 0.20
Nodes (5): PluginCodeModelSourceTest, PluginCodeModelSource.Calls, PluginCodeModelSource.Calls, PluginCodeModelSource.Calls, PluginCodeModelSource.Calls

### Community 271 - "h"
Cohesion: 0.20
Nodes (29): KeyInfo, formatDateTime(), availableFormats(), dashboardUrl(), defaultKeyLabel(), exportFileName(), exportSummary(), KEY_KINDS (+21 more)

### Community 273 - "flows"
Cohesion: 0.22
Nodes (9): flows, blurb, id, steps, title, always, components, text (+1 more)

### Community 274 - "ardoco-shadow"
Cohesion: 0.33
Nodes (6): details, flow, summary, title, zone, ardoco-shadow

### Community 275 - "C275: sandman-knowledge.yaml, elements, id"
Cohesion: 0.15
Nodes (12): elements, id, kind, label, name, text, links, rationale (+4 more)

### Community 276 - "seed_kg.py"
Cohesion: 0.24
Nodes (11): build(), cmd_gold(), cmd_run(), execute(), work(), inc(), jsonable(), load() (+3 more)

### Community 277 - "ADR-0010 Minimal agent library per language"
Cohesion: 0.15
Nodes (19): ADR-0004 LLM gateway: Bifrost, LiteLLM fallback, Bifrost LLM gateway, LiteLLM proxy (runner-up), local-only LLM policy (self-hosted Ollama), Per-component virtual keys with budgets and rate limits, ADR-0008 Monorepo layout with shared contracts, Monorepo (uv workspace + Maven aggregator), ADR-0010 Minimal agent library per language (+11 more)

### Community 278 - "libs"
Cohesion: 0.29
Nodes (7): blurb, col, glyph, row, span, title, libs

### Community 279 - "C279: description, required, type"
Cohesion: 0.17
Nodes (12): description, required, type, SchemaVersion, appliedAt, version, description, owner (+4 more)

### Community 281 - "C281: sandman-agent/tsconfig.json, compilerOptions, allo"
Cohesion: 0.17
Nodes (11): compilerOptions, allowImportingTsExtensions, module, moduleResolution, noEmit, noUncheckedIndexedAccess, skipLibCheck, strict (+3 more)

### Community 282 - "fixture"
Cohesion: 0.05
Nodes (34): contracts(), settings(), _bolt_ping(), _nats_ping(), nats_url(), test_memory_limit_is_not_retried(), test_publish_consume_round_trip_with_deduplication(), traverse() (+26 more)

### Community 283 - "C283: TeaStore description PDF fixture, ArDoCo/Benchmark"
Cohesion: 0.20
Nodes (12): TeaStore description PDF fixture, ArDoCo/Benchmark repository, JabRef model/logic/gui layered architecture, TeaStore, ExArch prompt step 1 (elaborate components), ExArch prompt step 2 (component name list), BigBlueButton architecture text, JabRef architecture text (+4 more)

### Community 284 - "test_explicit_links.py"
Cohesion: 0.36
Nodes (11): created(), _current_links(), cypher(), _extract(), _sentence(), test_config_files_match_contract_schemas(), test_links_of_elements_without_stored_references_survive_re_resolution(), test_re_resolution_runs_only_for_requirements_artifacts_and_counts_changes() (+3 more)

### Community 285 - "routes"
Cohesion: 0.20
Nodes (9): openrouterProviders, anthropic/claude-haiku-5.5, openai/gpt-4o-mini, routes, chat-alt, chat-default, chat-local, embed-default (+1 more)

### Community 286 - "C286: INPUT_BASE, INPUT_IMPACT_SUMMARY, INPUT_MODE"
Cohesion: 0.18
Nodes (11): INPUT_BASE, INPUT_IMPACT_SUMMARY, INPUT_MODE, INPUT_PATH, INPUT_REVISION, INPUT_TIMEOUT, INPUT_WAIT, SANDMAN_PROJECT (+3 more)

### Community 288 - "ADR-0012 Pluggable TLR approaches, extractors and detectors"
Cohesion: 0.12
Nodes (20): ADR-0001 Implementation language per component, ADR-0002 Use A2A for commands to agents, A2A protocol 1.0 JSON-RPC binding, a2a-java on Quarkus for Java agents, SANDMAN skill invocation convention (sandman.skill metadata), ADR-0003 NATS JetStream as event bus, Completion events as the only chaining signal, Single-writer rule (+12 more)

### Community 289 - "C289: llm-gateway, condition, build"
Cohesion: 0.18
Nodes (11): llm-gateway, condition, depends_on, group_add, image, mem_limit, networks, restart (+3 more)

### Community 290 - "C290: orchestrator, condition, build"
Cohesion: 0.18
Nodes (11): orchestrator, condition, depends_on, group_add, image, mem_limit, networks, restart (+3 more)

### Community 291 - "C291: with, cache, cache-dependency-path"
Cohesion: 0.18
Nodes (11): with, cache, cache-dependency-path, distribution, filters, go-version-file, java-version, key (+3 more)

### Community 292 - "agent-lib-a2a"
Cohesion: 0.33
Nodes (6): details, flow, summary, title, zone, agent-lib-a2a

### Community 293 - "test_text.py"
Cohesion: 0.24
Nodes (15): keys(), run(), sentences(), test_abbreviations_and_hard_wrapped_lines(), test_crlf_empty_and_invalid_bytes(), test_dispatch_by_format_extension_kind_and_fallback(), test_duplicates_get_occurrence_suffix_and_insertion_changes_no_other_key(), test_headings_setext_nesting_and_duplicates() (+7 more)

### Community 294 - "ADR-0018 Query strategies and automatic selection"
Cohesion: 0.11
Nodes (27): ADR-0009 NL-to-Cypher approach, Schema-grounded single-shot Cypher generation with validation and repair, Driver read transaction as primary write guard, Parse-tree scope guard (project anchoring), ADR-0011 User interface for inconsistencies, Server-rendered console in query-service (FastAPI, Jinja2, htmx), ADR-0013 Users and roles, X-Sandman-Actor forwarding by trusted query-service (+19 more)

### Community 295 - "C295: test_extraction_models.py, components(), current()"
Cohesion: 0.47
Nodes (8): components(), current(), extract(), requirement_count(), test_csv_without_id_column_warns(), test_hostile_xml_falls_back_to_file_element(), test_model_relations_and_reextraction(), test_model_warnings_do_not_make_run_partial()

### Community 296 - "dev.langchain4j.model.chat.ChatModel"
Cohesion: 0.20
Nodes (4): LangChain4jOutsideArdocoPackage, ModuleRulesTest, LangChain4jOutsideArdocoPackage, StanfordPipelineOutsideProvider

### Community 297 - "T3.9 ArTEMiS inconsistency detectors and ArTEMiS as the default"
Cohesion: 0.18
Nodes (10): Acceptance criteria, Constraints, Context, Decisions (defaults taken 2026-11-12), Goal, Results (2026-11-13), Risks, Rollback (+2 more)

### Community 299 - "C299: CredentialStore component, MediaCache component, R"
Cohesion: 0.25
Nodes (11): CredentialStore component, MediaCache component, REQ-1 Cache media files, REQ-3 Encrypt user passwords, s1 architecture.md, s1 old-notes.md, s1 requirements.md, s2 architecture.md (+3 more)

### Community 300 - "C300: default, description, inputs"
Cohesion: 0.20
Nodes (10): default, description, inputs, base, timeout, url, default, description (+2 more)

### Community 301 - "C301: description, value, outputs"
Cohesion: 0.20
Nodes (10): description, value, outputs, ingestion-id, status, workflow-id, description, value (+2 more)

### Community 302 - "ADR-0019 Desktop application"
Cohesion: 0.16
Nodes (16): ADR-0019 Desktop application, Named key store with OS keychain secrets, Tauri 2 shell with own UI calling /v1 via Rust, ADR-0019 Desktop application, Desktop Vite entry page, SANDMAN desktop app guide, Desktop Ingest tab (uv run sandman ingest), OS keychain token store (sandman-desktop) (+8 more)

### Community 303 - "C303: embedding.yaml, batchSize, concurrency"
Cohesion: 0.20
Nodes (9): batchSize, concurrency, dimension, elements, kind, label, enabled, maxElementsPerRun (+1 more)

### Community 304 - "C304: description, labels, owner"
Cohesion: 0.20
Nodes (10): description, labels, owner, CodeUnit, Decision, ModelElement, Requirement, TestCase (+2 more)

### Community 307 - "C307: ci.yml, if, needs"
Cohesion: 0.20
Nodes (9): if, needs, runs-on, steps, jobs, contracts, name, permissions (+1 more)

### Community 308 - "C308: if, runs-on, steps"
Cohesion: 0.20
Nodes (10): if, runs-on, steps, if, needs, runs-on, steps, changes (+2 more)

### Community 310 - "C310: el(), kl(), wl()"
Cohesion: 0.40
Nodes (10): el(), kl(), wl(), c(), d(), f(), g(), h() (+2 more)

### Community 311 - "otel-lgtm"
Cohesion: 0.33
Nodes (6): otel-lgtm, details, flow, summary, title, zone

### Community 312 - "C312: summary.schema.json, additionalProperties, propert"
Cohesion: 0.20
Nodes (9): additionalProperties, properties, summary, required, $schema, maxLength, minLength, type (+1 more)

### Community 313 - "components"
Cohesion: 0.15
Nodes (13): details, flow, summary, title, zone, components, agent-lib, edge-proxy (+5 more)

### Community 314 - "C314: el(), kl(), wl()"
Cohesion: 0.40
Nodes (10): el(), kl(), wl(), c(), d(), f(), g(), h() (+2 more)

### Community 317 - "A2aClient"
Cohesion: 0.07
Nodes (4): A2aClient, ArdocodeIncrementalTest, Seeded, ClientCli

### Community 318 - "C318: traverse-health, depends_on, entrypoint"
Cohesion: 0.22
Nodes (9): traverse-health, depends_on, entrypoint, group_add, image, mem_limit, networks, restart (+1 more)

### Community 319 - "C319: dataset.yaml, items, author"
Cohesion: 0.22
Nodes (8): items, author, cypher, id, project, question, split, strategy

### Community 320 - "C320: outputs, compose, contracts"
Cohesion: 0.22
Nodes (9): outputs, compose, contracts, desktop, go, java, python, rust (+1 more)

### Community 321 - "C321: sandman, sandman-cli, sandman-dashboard"
Cohesion: 0.22
Nodes (10): sandman, sandman-cli, sandman-dashboard, sandman-document-converter, sandman-extraction-agent, sandman-llm-replay, sandman-mcp, sandman-orchestrator (+2 more)

### Community 322 - "test_history.py"
Cohesion: 0.11
Nodes (14): collect(), counter_series(), gauge_series(), history(), _history(), Sampler, db_with(), test_counter_deltas_and_reset_are_not_negative() (+6 more)

### Community 324 - "test_knowledge_links.py"
Cohesion: 0.47
Nodes (8): art(), declared(), run(), test_declared_links_are_active_confirmed_and_follow_new_versions(), test_deleting_the_knowledge_file_deactivates_its_links(), test_reference_to_a_path_of_another_project_resolves_to_nothing(), test_unresolved_reference_gives_one_warning_and_no_link(), ver()

### Community 325 - "register"
Cohesion: 0.27
Nodes (8): register(), api_traceview(), api_traceview_element(), project_of(), traceview_page(), tx_rows(), rows(), test_traceview_adapter_maps_columns_to_dicts()

### Community 327 - "C327: group_add, mem_limit, networks"
Cohesion: 0.22
Nodes (9): group_add, image, mem_limit, networks, profiles, restart, secrets, volumes (+1 more)

### Community 328 - "C328: docker-compose.dev.yml, networks, ports"
Cohesion: 0.25
Nodes (7): networks, ports, services, nats, traverse, networks, ports

### Community 329 - "services"
Cohesion: 0.08
Nodes (26): group_add, image, mem_limit, networks, pids_limit, restart, secrets, volumes (+18 more)

### Community 330 - "C330: dashboards.yaml, apiVersion, path"
Cohesion: 0.25
Nodes (7): apiVersion, path, providers, allowUiUpdates, name, options, type

### Community 331 - "conventions"
Cohesion: 0.20
Nodes (10): conventions, active_facts, current, derivations, evidence_hash, fingerprint, keys, provenance (+2 more)

### Community 332 - "setup_logging"
Cohesion: 0.13
Nodes (8): enabled(), JsonFormatter, setup_logging(), _trace_ids(), lifespan(), lifespan(), lifespan(), lifespan()

### Community 334 - "plugins"
Cohesion: 0.29
Nodes (7): blurb, col, external, glyph, row, title, plugins

### Community 336 - "clear"
Cohesion: 0.15
Nodes (24): columnLabel(), columnOf(), COLUMNS, columnsLayout(), filterLinks(), findingOpen(), worstSeverity(), Detail (+16 more)

### Community 337 - "SANDMAN"
Cohesion: 0.22
Nodes (8): Change state, Check the setup, Choose the path, Handle errors, Know the limits, Reference files, SANDMAN, Use Cypher

### Community 338 - "extraction-agent"
Cohesion: 0.25
Nodes (8): group_add, image, mem_limit, networks, restart, secrets, volumes, extraction-agent

### Community 339 - "C339: corpus.yaml, reject, id"
Cohesion: 0.25
Nodes (7): reject, id, message, query, threat, why, version

### Community 340 - "T3.8 ArTEMiS TLR approaches, ArTEMiS SAD-SAM-code approaches and the new code extractor"
Cohesion: 0.11
Nodes (15): Live run on TeaStore (2026-11-12, `qwen3:4b`, `local-only`), Live run on TeaStore and MediaStore (2026-11-12, `openai/gpt-6-luna`, `cloud-allowed`), Mapping notes, Result table, Scope, Spike T3.8: ArTEMiS runners and the new code extractor, U2: source analysis, U3: determinism (+7 more)

### Community 341 - "C341: steps, id, run"
Cohesion: 0.29
Nodes (7): steps, id, run, shell, uses, with, python-version

### Community 343 - "log.ts"
Cohesion: 0.21
Nodes (8): SecretsState, LogBook, book, CHANNELS, listeners, logBegin(), logEnd(), notify()

### Community 344 - "params"
Cohesion: 0.29
Nodes (7): lissa, enabled, params, classifier, concurrency, retrieval, k

### Community 346 - "ReasoningClassifierPrompt"
Cohesion: 0.29
Nodes (4): ReasoningClassifierPrompt, REASON_WITH_NAME, REASON_WITH_NAME_CONCEIVABLE, REASON_WITH_NAME_YES_IF_CERTAIN

### Community 347 - "C347: config:recommended, docker:pinDigests, renovate.js"
Cohesion: 0.29
Nodes (6): config:recommended, docker:pinDigests, enabledManagers, extends, pinDigests, $schema

### Community 348 - "C348: backup-common.sh, dc(), die()"
Cohesion: 0.38
Nodes (4): dc(), kg_version(), backup-common.sh script, traverse_image()

### Community 350 - "ADR-0005 KG schema, provenance and artifact versioning"
Cohesion: 0.24
Nodes (10): ADR-0005 KG schema, provenance and artifact versioning, Run nodes for provenance, Immutable artifact version snapshots with stable element keys, Reified TraceLink nodes, ADR-0007 Inconsistency lifecycle and re-detection, evidenceHash, Inconsistency fingerprint over element keys, Inconsistency states (OPEN, DEFERRED, ACCEPTED, REJECTED, RESOLVED, REOPENED) (+2 more)

### Community 351 - "C351: query-service, details, flow"
Cohesion: 0.29
Nodes (7): query-service, details, flow, planned, summary, title, zone

### Community 352 - "zones"
Cohesion: 0.08
Nodes (25): blurb, col, glyph, row, title, blurb, col, glyph (+17 more)

### Community 354 - "C354: default.json, description, identifier"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

### Community 355 - "C355: gen-secrets.sh, fix_log_modes(), rand()"
Cohesion: 0.60
Nodes (5): fix_log_modes(), rand(), gen-secrets.sh script, upper(), write()

### Community 356 - "code-extractor-ardoco"
Cohesion: 0.33
Nodes (6): details, flow, summary, title, zone, code-extractor-ardoco

### Community 359 - "C359: typescript/package.json, engines, node"
Cohesion: 0.33
Nodes (5): engines, node, name, private, workspaces

### Community 360 - "User docs index"
Cohesion: 0.39
Nodes (16): Plugin guide (ADR-0012), T2.4 Reproduction study, Derived architecture models, Desktop app guide, Key store (OS keychain plus keystore.json), Evaluation guide (T2.4 reproduction study), Getting started, Ingesting artifacts (+8 more)

### Community 361 - "C361: Document converter selfcheck PDF, Document convert"
Cohesion: 0.47
Nodes (6): Document converter selfcheck PDF, Document converter third-party licenses, Docling, docling-layout-heron model, docling-models TableFormer, torch CPU wheel

### Community 362 - "C362: Auth service, Image Provider service, PersistenceP"
Cohesion: 0.33
Nodes (6): Auth service, Image Provider service, PersistenceProvider service, Recommender service, Registry, WebUI service

### Community 364 - "Client"
Cohesion: 0.21
Nodes (6): MCP server and agent skill, Server, Skill, Tests, Client, _detail()

### Community 366 - "create_detect_app"
Cohesion: 0.12
Nodes (9): create_detect_app(), detect(), create_extract_app(), Extract, healthz(), _origin(), _problem(), main() (+1 more)

### Community 367 - "mcp-server"
Cohesion: 0.33
Nodes (6): mcp-server, details, flow, summary, title, zone

### Community 368 - "C368: details, flow, summary"
Cohesion: 0.33
Nodes (6): details, flow, summary, title, zone, ardoco-text

### Community 369 - "C369: details, flow, summary"
Cohesion: 0.33
Nodes (6): details, flow, summary, title, zone, cadvisor

### Community 370 - "compare"
Cohesion: 0.09
Nodes (9): compare(), identical(), holm(), odds_ratio(), row(), test_cli_export_and_compare(), test_compare_and_identical(), test_fetch_rows_pages() (+1 more)

### Community 371 - "C371: corenlp-gateway, details, flow"
Cohesion: 0.33
Nodes (6): corenlp-gateway, details, flow, summary, title, zone

### Community 372 - "C372: corenlp-provider, details, flow"
Cohesion: 0.33
Nodes (6): corenlp-provider, details, flow, summary, title, zone

### Community 373 - "C373: dashboard, details, flow"
Cohesion: 0.33
Nodes (6): dashboard, details, flow, summary, title, zone

### Community 374 - "C374: desktop, details, flow"
Cohesion: 0.33
Nodes (6): desktop, details, flow, summary, title, zone

### Community 375 - "C375: docker-socket-proxy, details, flow"
Cohesion: 0.33
Nodes (6): docker-socket-proxy, details, flow, summary, title, zone

### Community 376 - "C376: document-converter, details, flow"
Cohesion: 0.33
Nodes (6): document-converter, details, flow, summary, title, zone

### Community 377 - "infra"
Cohesion: 0.33
Nodes (6): blurb, col, glyph, row, title, infra

### Community 378 - "C378: extraction-agent, details, flow"
Cohesion: 0.33
Nodes (6): extraction-agent, details, flow, summary, title, zone

### Community 379 - "C379: inconsistency-agent, details, flow"
Cohesion: 0.33
Nodes (6): inconsistency-agent, details, flow, summary, title, zone

### Community 380 - "C380: kg-migrate, details, flow"
Cohesion: 0.33
Nodes (6): kg-migrate, details, flow, summary, title, zone

### Community 381 - "C381: llm-gateway, details, flow"
Cohesion: 0.33
Nodes (6): llm-gateway, details, flow, summary, title, zone

### Community 382 - "C382: llm-replay, details, flow"
Cohesion: 0.33
Nodes (6): llm-replay, details, flow, summary, title, zone

### Community 383 - "C383: nats, details, flow"
Cohesion: 0.33
Nodes (6): nats, details, flow, summary, title, zone

### Community 384 - "C384: ollama, details, flow"
Cohesion: 0.33
Nodes (6): ollama, details, flow, summary, title, zone

### Community 385 - "C385: orchestrator, details, flow"
Cohesion: 0.33
Nodes (6): orchestrator, details, flow, summary, title, zone

### Community 387 - "C387: plugin-stubs, details, flow"
Cohesion: 0.33
Nodes (6): plugin-stubs, details, flow, summary, title, zone

### Community 388 - "C388: sandman-agent, details, flow"
Cohesion: 0.33
Nodes (6): sandman-agent, details, flow, summary, title, zone

### Community 389 - "C389: tlr-agent, details, flow"
Cohesion: 0.33
Nodes (6): tlr-agent, details, flow, summary, title, zone

### Community 390 - "C390: traverse, details, flow"
Cohesion: 0.33
Nodes (6): traverse, details, flow, summary, title, zone

### Community 391 - "C391: traverse-health, details, flow"
Cohesion: 0.33
Nodes (6): traverse-health, details, flow, summary, title, zone

### Community 392 - "test_requirements.py"
Cohesion: 0.26
Nodes (12): reqs(), test_csv_empty_and_header_only(), test_csv_missing_column_and_limits_raise(), test_csv_quoting_bom_crlf_and_lines(), test_csv_wide_header_fast(), test_markdown_duplicate_id_warns(), test_markdown_heading_in_fenced_code_is_ignored(), test_markdown_levels_ids_and_bodies() (+4 more)

### Community 393 - "nlp"
Cohesion: 0.33
Nodes (6): blurb, col, glyph, row, title, nlp

### Community 394 - "C394: blurb, col, glyph"
Cohesion: 0.33
Nodes (6): blurb, col, glyph, row, title, llm

### Community 395 - "test_evaluation_removal.py"
Cohesion: 0.30
Nodes (9): evaluate(), test_baseline_findings_are_not_false_positives_and_skip_runs(), test_components_and_drop_component(), test_perfect_links_give_perfect_scores(), test_relinked_file_is_a_false_negative(), test_units_decode_and_drop_files(), unit(), write_acm() (+1 more)

### Community 396 - "test_rest.py"
Cohesion: 0.29
Nodes (13): auth(), check(), client(), test_actor_header_from_non_forwarder_is_403(), test_auth(), test_dashboard_may_cancel_and_replay_but_other_callers_may_not(), test_dead_events_and_replay(), test_errors() (+5 more)

### Community 398 - "C398: action.yml, description, name"
Cohesion: 0.40
Nodes (4): description, name, runs, using

### Community 399 - "C399: intents.yaml, intents, cypher"
Cohesion: 0.40
Nodes (4): intents, cypher, id, pattern

### Community 400 - "embeddingModel"
Cohesion: 0.40
Nodes (5): description, internal, required, type, embeddingModel

### Community 403 - "Draft: upstream issue, ChatModel injection for the Artemis checks"
Cohesion: 0.25
Nodes (7): Acceptance, Current workaround, Draft: upstream issue, ChatModel injection for the Artemis checks, Evidence, Problem, Proposal, Title

### Community 404 - "C404: if, needs, runs-on"
Cohesion: 0.40
Nodes (5): if, needs, runs-on, steps, go

### Community 405 - "C405: on, pull_request, push"
Cohesion: 0.40
Nodes (5): on, pull_request, push, workflow_dispatch, branches

### Community 407 - "C407: restore.sh, field(), in_volume()"
Cohesion: 0.70
Nodes (3): in_volume(), put(), restore.sh script

### Community 408 - "to_markdown"
Cohesion: 0.15
Nodes (7): Worker process, ConvertRequest, ConvertResponse, convert(), _read(), to_markdown(), worker_env()

### Community 409 - "C409: MediaStore benchmark documentation, Facade compone"
Cohesion: 0.40
Nodes (5): MediaStore benchmark documentation, Facade component, MediaManagement component, TagWatermarking component, MediaStore endpoints list

### Community 411 - "C411: check-env.sh, get(), otel()"
Cohesion: 0.83
Nodes (3): get(), otel(), check-env.sh script

### Community 412 - "C412: docker-compose.resources-desktop.yml, volumes, ser"
Cohesion: 0.50
Nodes (3): volumes, services, cadvisor

### Community 416 - "C416: Benchmark code list for CodeModelEquivalenceTest, "
Cohesion: 0.50
Nodes (3): Benchmark code list for CodeModelEquivalenceTest, Third-party components of code-extractor-ardoco image, Magika and ONNX Runtime

### Community 417 - "C417: build.sh, build(), check_it()"
Cohesion: 0.83
Nodes (3): build(), check_it(), build.sh script

### Community 418 - "collect"
Cohesion: 0.25
Nodes (7): cap(), collect(), edge_element(), eid(), node_element(), _props(), Node

### Community 420 - "C420: Database component, MediaAccess component, UserDBA"
Cohesion: 0.50
Nodes (4): Database component, MediaAccess component, UserDBAdapter component, UserManagement component

### Community 422 - "C422: resources/plugins.yaml, detectors, stub-untraced"
Cohesion: 0.50
Nodes (3): detectors, stub-untraced, enabled

### Community 426 - "C426: s1/sandman.yaml, kindRules, glob"
Cohesion: 0.50
Nodes (3): kindRules, glob, kind

### Community 427 - "C427: s2/sandman.yaml, kindRules, glob"
Cohesion: 0.50
Nodes (3): kindRules, glob, kind

### Community 428 - "C428: s3/sandman.yaml, kindRules, glob"
Cohesion: 0.50
Nodes (3): kindRules, glob, kind

### Community 429 - "C429: ADR 1: Keep media files in the MediaCache, MediaCa"
Cohesion: 0.50
Nodes (4): ADR 1: Keep media files in the MediaCache, MediaCache component, MediaCache component, REQ-1 Cache media files

### Community 430 - "C430: s4/sandman.yaml, kindRules, glob"
Cohesion: 0.50
Nodes (3): kindRules, glob, kind

### Community 431 - "C431: ADR 1: Keep media files in the MediaCache, MediaCa"
Cohesion: 0.50
Nodes (4): ADR 1: Keep media files in the MediaCache, MediaCache component, MediaCache component, REQ-1 Cache media files

### Community 432 - "C432: s5/sandman.yaml, kindRules, glob"
Cohesion: 0.50
Nodes (3): kindRules, glob, kind

### Community 435 - "C435: default, description, impact-summary"
Cohesion: 0.67
Nodes (3): default, description, impact-summary

### Community 436 - "C436: mode, default, description"
Cohesion: 0.67
Nodes (3): mode, default, description

### Community 437 - "C437: path, default, description"
Cohesion: 0.67
Nodes (3): path, default, description

### Community 438 - "C438: project, description, required"
Cohesion: 0.67
Nodes (3): project, description, required

### Community 439 - "C439: revision, default, description"
Cohesion: 0.67
Nodes (3): revision, default, description

### Community 440 - "C440: token, description, required"
Cohesion: 0.67
Nodes (3): token, description, required

### Community 441 - "C441: wait, default, description"
Cohesion: 0.67
Nodes (3): wait, default, description

### Community 442 - "C442: AGENTS.md OpenWiki instructions, OpenWiki generate"
Cohesion: 0.67
Nodes (3): AGENTS.md OpenWiki instructions, OpenWiki generated evidence index, CLAUDE.md OpenWiki section

### Community 443 - ".run"
Cohesion: 0.28
Nodes (4): _DryRun, batch(), rollback(), work()

### Community 449 - "C449: inconsistency-agent third-party licenses, ArDoCo d"
Cohesion: 0.67
Nodes (3): inconsistency-agent third-party licenses, ArDoCo dependency (MIT), CoreNLP (GPL, separate container)

### Community 450 - "logic.ts"
Cohesion: 0.06
Nodes (73): none, rows, formatNumber(), formatTime(), t(), AppSettingsLike, ASK_HISTORY_MAX, BENCHMARK_FORMATS (+65 more)

### Community 476 - "stub-name-match"
Cohesion: 0.40
Nodes (5): stub-name-match, confidence, minTokenLength, enabled, params

### Community 478 - "Override"
Cohesion: 0.24
Nodes (3): CodeModelClient.Calls, CorenlpClient, CorenlpClient

### Community 479 - "Document converter"
Cohesion: 0.20
Nodes (8): API, Deployment, Document converter, Models, Path and file safety, Queue, Tests, open_in()

### Community 510 - "Desktop app: settings screen with app settings, project settings and German"
Cohesion: 0.18
Nodes (11): AppSettings, Acceptance criteria, Constraints, Context, Decisions, Desktop app: settings screen with app settings, project settings and German, Goal, Open items (+3 more)

### Community 511 - "Run 3: full benchmark set with `openai/gpt-6-luna` (2026-11-13)"
Cohesion: 0.17
Nodes (12): Cassette goldens and KG tests for the new detectors, Code input: directory against ACM (language and style detectors), Cost: calls, Equivalence with the standalone upstream runner (TeaStore), Inconsistencies: new detectors against the gold, Inconsistencies: undocumented model elements (UME gold), `ardoco-id` against `artemis-id`, Not done in run 3, Run 3: full benchmark set with `openai/gpt-6-luna` (2026-11-13) (+4 more)

### Community 512 - "Dashboard"
Cohesion: 0.17
Nodes (9): Access, Alerts, Dashboard, Data sources, History, Pages, Tests, Writes (+1 more)

### Community 513 - "search_code"
Cohesion: 0.23
Nodes (19): Confirmation, Consequences, Decision Outcome, Tools, Code tools, Tools, Code tools, Tools (+11 more)

### Community 515 - "Contracts"
Cohesion: 0.06
Nodes (9): ContractException, Contracts, HttpPluginClient, PluginException, RemovalDriver, BenchmarkEquivalenceTest, CorenlpInterimSplitTest, CorenlpParityTest (+1 more)

### Community 516 - "extraction-agent/tests/conftest.py"
Cohesion: 0.04
Nodes (18): headers(), Env, FakeConverter, FakePlugin, mini(), nats_url(), openapi_validate(), _retrieve() (+10 more)

### Community 518 - "orchestrator/tests/conftest.py"
Cohesion: 0.10
Nodes (7): contracts(), env(), Bus, FakeSkill, output_and_event(), Router, wf()

### Community 520 - "test_guard_corpus.py"
Cohesion: 0.29
Nodes (5): expand(), test_bounded_entry_accepted_by_guard(), test_oversized_query_is_refused_before_tokenizing(), test_reject_entry_refused(), test_reject_entry_refused_after_mutation()

### Community 521 - "LissaEmbedder"
Cohesion: 0.22
Nodes (3): LlmCallException, LissaEmbedder, LissaEmbedderTest

### Community 525 - "Finding statuses, causes and transitions"
Cohesion: 0.67
Nodes (3): Finding statuses, causes and transitions, Rater guidelines labeling study T3.6, Finding types undocumented-model-element and missing-model-element

### Community 526 - "load_project"
Cohesion: 0.27
Nodes (6): default_ignored(), git_files(), _head(), load_project(), scan(), test_manifest_of_mini_s1()

### Community 528 - "docker.ts"
Cohesion: 0.43
Nodes (7): DockerStatus, dockerBanner(), DockerBox, dockerBox(), check(), show(), progressBar()

### Community 529 - "Separate admin-only dashboard service"
Cohesion: 0.40
Nodes (5): CloudEvents 1.0 envelope with correlation and causation ids, NATS JetStream stream SANDMAN, Separate admin-only dashboard service, GET /v1/status ServiceStatus endpoint, Dashboard trace viewer page

### Community 531 - "Agent access through MCP"
Cohesion: 0.40
Nodes (5): Agent access through MCP, Install the skill, Limits, Set up, Transports

### Community 533 - "progress.py"
Cohesion: 0.50
Nodes (4): duration(), problem(), progress(), _time()

### Community 534 - "test_knowledge_extract.py"
Cohesion: 0.53
Nodes (4): by_key(), test_alias_elements_hold_all_names_of_one_reference(), test_content_hashes_do_not_depend_on_key_order(), test_declared_elements_get_decl_keys_under_the_file_element()

### Community 535 - "inconsistency-agent"
Cohesion: 0.25
Nodes (8): group_add, image, mem_limit, networks, restart, secrets, volumes, inconsistency-agent

### Community 536 - "tlr-agent"
Cohesion: 0.25
Nodes (8): tlr-agent, group_add, image, mem_limit, networks, restart, secrets, volumes

### Community 538 - "Desktop app"
Cohesion: 0.20
Nodes (8): Architecture, Build and test, Desktop app, Ingestion, Projects and the stack, Secrets and keys, Tabs, Integrations index

### Community 539 - "element"
Cohesion: 0.31
Nodes (3): _compact(), element(), trace_view()

### Community 541 - "telemetry.py"
Cohesion: 0.06
Nodes (16): PublishError, a2a_task_span(), context_from(), context_from_traceparent(), continued_span(), event_consume_span(), event_publish_span(), event_published() (+8 more)

### Community 549 - "ArtifactStore"
Cohesion: 0.11
Nodes (4): ArtifactStore, ModelSelector, test_artifact_store_is_content_addressed(), build()

### Community 552 - "NlService"
Cohesion: 0.08
Nodes (15): NlService, schema_text(), auto(), candidates(), classify(), register(), valid(), arguments() (+7 more)

### Community 553 - "kind_rule"
Cohesion: 0.40
Nodes (5): 1. Problem, kind_rule(), kind_of(), test_adr_rules_come_after_user_rules(), test_kind_rule_matching()

### Community 554 - "MCP code tools: query the code model from agents"
Cohesion: 0.33
Nodes (6): Acceptance criteria, Context, Decisions, Goal, MCP code tools: query the code model from agents, Steps

### Community 556 - "Contracts"
Cohesion: 0.19
Nodes (22): Settings, Contracts, InMemoryEventBus, Recover, setup(), test_actor_rejected_from_non_orchestrator(), test_card_is_public(), test_eviction_never_drops_pending_entries() (+14 more)

### Community 558 - "ArdocodeApproach"
Cohesion: 0.08
Nodes (13): Acceptance criteria, Constraints, Context, Decisions (defaults taken 2026-11-12), Findings (2026-11-12, source of `21ef682`), Goal, Risks, Rollback (+5 more)

### Community 559 - "main"
Cohesion: 0.47
Nodes (3): main(), test_empty_token_exits(), test_missing_token_exits_with_message()

### Community 564 - "Color"
Cohesion: 0.40
Nodes (3): Color, GREEN, RED

### Community 566 - "derive.py"
Cohesion: 0.04
Nodes (13): ensure_stream(), EventConsumer, EventPublisher, handle_message(), Service, _camel_case(), DeriveConfig, Item (+5 more)

## Knowledge Gaps
- **222 isolated node(s):** `PAIRWISE`, `WHOLE_PROJECT`, `Completed`, `Failed`, `Rejected` (+217 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 3815 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **145 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `auth_rejects_plugin_callers_on_agents_and_accepts_the_inbound_token_on_plugins()` connect `C169: arc, constanttimeeq, auth.rs` to `C64: btreeset, digest, event_from_json`, `C26: bearer_token, classify_code, consumer_backoff`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **What connects `PAIRWISE`, `WHOLE_PROJECT`, `Completed` to the rest of the system?**
  _222 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Settings` be split into smaller, more focused modules?**
  _Cohesion score 0.031154684095860568 - nodes in this community are weakly interconnected._
- **Why does `agent` connect `C169: arc, constanttimeeq, auth.rs` to `C31: required, type, required`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `LlmClient` be split into smaller, more focused modules?**
  _Cohesion score 0.052947052947052944 - nodes in this community are weakly interconnected._
- **Why does `properties` connect `C31: required, type, required` to `C136: description, owner, properties`, `C153: schema.yaml, description, owner`, `C169: arc, constanttimeeq, auth.rs`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `create_app` be split into smaller, more focused modules?**
  _Cohesion score 0.034722222222222224 - nodes in this community are weakly interconnected._