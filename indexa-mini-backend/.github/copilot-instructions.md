## Stack conventions

- Backend: NestJS + TypeScript.
- Data: PostgreSQL + Prisma.
- Cache: Redis/Memorystore.
- Runtime: Google Cloud Run.
- Events: Pub/Sub.
- Secrets: Secret Manager.
- Observability: OpenTelemetry + Cloud Logging/Trace/Monitoring.

## Navigating the codebase with graphify

A persistent knowledge graph lives in `graphify-out/`. Use it before diving into files:

- **Quick orientation:** open `graphify-out/graph.html` in a browser for an interactive map.
- **Find connections:** run `/graphify query "<question>"` to BFS-traverse the graph.
- **Trace paths:** run `/graphify path "ConceptA" "ConceptB"` to find how two ideas connect.
- **Rebuild after changes:** run `/graphify . --update` to incrementally re-extract.

The graph identifies 11 communities (Agent Architecture, API Contracts, Data Layer, Policy Engine, etc.) and god nodes like `SofiIA Orchestrator` (16 edges) and `Architecture Dossier Alpha` (19 edges). Prefer graph queries over grep when understanding cross-module relationships.

<!-- headroom:rtk-instructions -->

# RTK (Rust Token Killer) - Token-Optimized Commands

When running shell commands, **always prefix with `rtk`**. This reduces context
usage by 60-90% with zero behavior change. If rtk has no filter for a command,
it passes through unchanged — so it is always safe to use.

## Key Commands

```bash
# Git (59-80% savings)
rtk git status          rtk git diff            rtk git log

# Files & Search (60-75% savings)
rtk ls <path>           rtk read <file>         rtk grep <pattern>
rtk find <pattern>      rtk diff <file>

# Test (90-99% savings) — shows failures only
rtk pytest tests/       rtk cargo test          rtk test <cmd>

# Build & Lint (80-90% savings) — shows errors only
rtk tsc                 rtk lint                rtk cargo build
rtk prettier --check    rtk mypy                rtk ruff check

# Analysis (70-90% savings)
rtk err <cmd>           rtk log <file>          rtk json <file>
rtk summary <cmd>       rtk deps                rtk env

# GitHub (26-87% savings)
rtk gh pr view <n>      rtk gh run list         rtk gh issue list

# Infrastructure (85% savings)
rtk docker ps           rtk kubectl get         rtk docker logs <c>

# Package managers (70-90% savings)
rtk pip list            rtk pnpm install        rtk npm run <script>
```

## Rules

- In command chains, prefix each segment: `rtk git add . && rtk git commit -m "msg"`
- For debugging, use raw command without rtk prefix
- `rtk proxy <cmd>` runs command without filtering but tracks usage
    <!-- /headroom:rtk-instructions -->

Do not create test files even if specified in the task. Only modify if needed.
