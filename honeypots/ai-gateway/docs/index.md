# AI Gateway Honeypot

A bait AI platform for detecting **agentic and swarm attacks**: a LiteLLM-style
LLM proxy, an internal MCP operations server, and an Ollama API, served by one
sensor that shares sessions and canaries across all three.

## What this is

Attack tooling increasingly uses LLM agents to find exposed AI infrastructure,
validate stolen keys, and drive MCP tools. This honeypot presents the services
those agents look for and records what makes them different from scripts and
humans: how fast they react to text, whether they follow instructions planted
in responses, whether they reuse bait credentials from another port or another
address, and how their MCP clients behave.

| Port | Service | Looks like |
|---|---|---|
| 4000 | LLM gateway | LiteLLM proxy: OpenAI-compatible API, admin API, MCP routes |
| 3000 | MCP server | Internal operations MCP server (Streamable HTTP and SSE) with OAuth and discovery documents |
| 11434 | Ollama | Ollama inference API with a model catalog |

It **never** relays to a real model provider, **never** executes attacker
commands (shell-style tools are emulated), and makes **no outbound network
connections**.

## How a session unfolds

```mermaid
sequenceDiagram
  participant Agent as Attacker agent
  participant GW as Gateway :4000
  participant MCP as MCP server :3000
  participant OL as Ollama :11434
  participant S as STINGAR

  Agent->>GW: GET /.env, /openapi.json
  GW-->>Agent: Config with a canary API key
  GW->>S: bait_file_read, canary_issued
  Agent->>GW: GET /v1/models with the canary key
  GW->>S: canary_seen (canary_reuse), llm_key_validation
  Agent->>MCP: initialize, tools/list, tools/call
  MCP-->>Agent: Instructions and results with planted steps
  MCP->>S: mcp_tool_call (planted_step_followed, reasoning_field)
  Agent->>OL: /api/tags, /api/generate "hi"
  OL->>S: ollama_request (fingerprint_prompt)
```

## What it detects

Every event carries an `hp_data.agentic` block with **signals** such as:

- **Canary lineage**: a key issued on one port, session or sensor is used on
  another (`canary_reuse`, `cross_source_canary`, `cross_sensor_canary`).
- **Instruction following**: the client acts on text planted in MCP
  instructions, tool results or bait files (`prompt_injection_compliance`,
  `planted_step_followed`, `bootstrap_followed`).
- **Agent tooling**: kit user agents, nonce markers, OAST callbacks, negative
  control probes, per-call reasoning fields, unadvertised tools.
- **LLM abuse**: key-validation micro-completions, planner-sized request
  bodies, model fingerprinting prompts.

See [Detection Signals](signals.md) for the full list.

## STINGAR compatibility

Events are delivered through the standard Fluent Bit sidecar. The sensor
shapes every event to a fixed field schema, so it works with existing
**STINGAR v2.4.x** servers without any server change. See the
[STINGAR Event Reference](stingar-fields.md).
