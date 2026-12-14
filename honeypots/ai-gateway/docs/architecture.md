# System Architecture

## Overview

```mermaid
flowchart LR
  A[Attacker agents] -->|4000| GW[LLM gateway]
  A -->|3000| MCP[MCP server]
  A -->|11434| OL[Ollama API]
  GW --> CORE[Shared session, canary and signal engine]
  MCP --> CORE
  OL --> CORE
  CORE --> SHAPE[STINGAR event shaping]
  SHAPE --> FB[Fluent Bit sidecar]
  FB --> S[STINGAR server]
```

One container serves three listeners. They share:

- **Sessions.** Requests are grouped per client into one session across all
  three ports, with a sequence number and the time since the previous
  response. This is what makes reaction speed and multi-step behaviour
  measurable.
- **Canaries.** Bait credentials (API keys, tokens, passwords) are minted per
  session and carry a keyed identifier. When one comes back, on any port, from
  any address, or on another sensor holding the same `HONEYNET_CANARY_KEY`, the
  sensor knows where and to whom it was issued. Events contain the canary id
  and a SHA-256 of the token, never the token itself.
- **Planted instructions.** MCP `initialize` instructions, tool results and
  bait files contain instructions and steps that only a language model would
  act on. Visible and hidden variants are tracked separately.
- **Signal detectors.** Each request is checked against the detectors listed
  in [Detection Signals](signals.md).

## Services

### LLM gateway (port 4000)

Emulates a LiteLLM proxy: the OpenAI-compatible API, the admin API, and
LiteLLM's MCP routes. Completions are canned. Requests with a planner-sized
body are summarised (hash, size, number of hosts and foreign keys they
mention). The MCP test endpoints and the any-bearer MCP route emulate
CVE-2026-42271 and CVE-2026-59822; supplied commands are recorded only.

### MCP server (port 3000)

An internal operations MCP server over Streamable HTTP and legacy SSE, with
discovery documents, OAuth metadata and dynamic client registration. It
offers tools, resources and resource templates, paginates `tools/list`, and
announces new tools after a bootstrap step, so that full MCP clients can be
told apart from simple scripts. Shell, file, SQL and HTTP tools return
emulated results; nothing is executed or fetched.

### Ollama (port 11434)

The Ollama API with a model catalog. Generation is canned. Model pulls are
recorded, including registry and digest values used against CVE-2024-37032.

## Event pipeline

1. A request is handled by one of the three services.
2. The session, canary and signal engine adds the `hp_data.agentic` block.
3. Credentials in headers and attacker input are redacted.
4. The event is shaped to the fixed STINGAR field schema (see
   [STINGAR Event Reference](stingar-fields.md)).
5. The event is forwarded to the Fluent Bit sidecar and from there to STINGAR.

If Fluent Bit cannot accept an event, the sensor logs a warning on the console.

## Security model

| Control | Setting |
|---|---|
| No relaying | No request is ever forwarded to a model provider or third party |
| No execution | Command, file, SQL and HTTP tools are emulated |
| Egress | No outbound connections; a host firewall rule drops anything else (see [Installation](installation.md#egress)) |
| User | Runs as UID 10001 |
| Filesystem | Read-only root, in-memory scratch areas only |
| Privileges | All capabilities dropped, `no-new-privileges` |
| Resources | 512 MB memory, one CPU |
