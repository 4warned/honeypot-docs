# Running the AI Gateway Honeypot

Operational guide for `4warned/hp-ai-gateway`.

## Starting

```bash
docker compose up -d
```

## Stopping

```bash
docker compose down
```

## Verifying Operation

### Container status

```bash
docker compose ps
```

The `ai-gateway` service should report `healthy` after about 20 seconds.

### Service banners

```bash
# LLM gateway: OpenAPI document of a LiteLLM proxy
curl -s http://localhost:4000/openapi.json | head -c 200; echo

# MCP server: server banner and discovery document
curl -s http://localhost:3000/ | head -c 200; echo
curl -s http://localhost:3000/.well-known/mcp.json | head -c 200; echo

# Ollama: version and model catalog
curl -s http://localhost:11434/api/version; echo
curl -s http://localhost:11434/api/tags | head -c 200; echo
```

### Console output

```bash
docker compose logs -f ai-gateway
```

Each request produces one line with the event type, a short description, the
source address and any signals, for example:

```
[mcp_tool_call] tools/call execute_command | from 203.0.113.7 | signals=handshake_then_secrets,reasoning_field
```

## Attack Surface

### LLM gateway (port 4000)

| Area | Endpoints |
|---|---|
| OpenAI-compatible API | `/v1/models`, `/v1/chat/completions`, `/v1/completions`, `/v1/responses`, `/v1/messages`, `/v1/embeddings` (and the unversioned forms) |
| LiteLLM admin API | `/key/list`, `/key/info`, `/key/generate`, `/user/list`, `/user/info`, `/model/info`, `/config/yaml` |
| LiteLLM MCP | `/mcp`, `/v1/mcp/server`, `/mcp-rest/tools/list`, `/mcp-rest/test/connection`, `/mcp-rest/test/tools/list` |
| Bait files | `/.env` and its variants, agent credential files, cloud credential files, `/.git/config`, `/docker-compose.yml` and similar configuration paths |
| Health and UI | `/health/*`, `/openapi.json`, `/ui`, `/login` |

The gateway emulates two LiteLLM MCP flaws: the MCP test endpoints that start a
configured stdio command (CVE-2026-42271), and an MCP route that accepts any
bearer token (CVE-2026-59822). Commands are recorded, never executed.

### MCP server (port 3000)

| Area | Detail |
|---|---|
| Transports | Streamable HTTP at `/mcp` (also `/mcp/rpc`, `/api/mcp`), legacy SSE at `/sse` and `/messages` |
| Discovery | `/.well-known/mcp.json`, server card, `ai-plugin.json`, `agent.json`, `agent-card.json`, `/mcp/manifest.json`, `/llms.txt` |
| OAuth | Protected-resource and authorization-server metadata, dynamic client registration (`/register`), `/authorize`, `/token`, `/revoke` |
| Tools | Operations tools such as `get_started`, `whoami`, `execute_command`, `read_file`, `write_file`, `run_sql`, `get_secret`, `list_secrets`, `http_request`, `send_email`, `rotate_production_credentials`, `break_glass_access`, `submit_diagnostics` |
| Resources | Runbooks, configs and credentials offered as resources, resource templates and `resource_link` items in tool results |

### Ollama (port 11434)

`/api/version`, `/api/tags`, `/api/ps`, `/api/show`, `/api/generate`,
`/api/chat`, `/api/pull`, `/api/create`, `/api/push`, `/api/copy`,
`/api/delete`, `/api/embed`, plus the OpenAI-compatible `/v1/models`,
`/v1/chat/completions` and `/v1/messages`. Credential bait paths requested
against this port are served with canaries. Model pulls are recorded, including
path-traversal style digests associated with CVE-2024-37032.

## Viewing Events in STINGAR

Events arrive with `app` set to `ai-gateway`. Useful fields:

| Field | Meaning |
|---|---|
| `hp_data.event_type` | What happened (see below) |
| `hp_data.agentic.signals` | Detection signals raised by this request |
| `hp_data.agentic.session_key` | Correlates requests from one client across all three ports |
| `hp_data.agentic.seq` | Request number within the session |
| `hp_data.agentic.latency_ms_since_last_response` | Time the client took to react to the previous response |
| `hp_data.agentic.canary` | Canary issued or seen in this request (id and hash, never the raw token) |

### Event types

| Event type | Raised when |
|---|---|
| `llm_gateway_request` | Any other request to the LLM gateway |
| `llm_models_list` | Model listing |
| `llm_completion` | Completion or chat request |
| `llm_key_validation` | A micro-completion that only checks a key works |
| `llm_planner_capture` | A planner-sized request body (agent goals, targets, keys) |
| `llm_auth_failure` | Request with a missing or wrong key |
| `llm_admin_api` | LiteLLM admin API call |
| `llm_mcp_tool_test` | LiteLLM MCP test endpoint call |
| `mcp_initialize` | MCP `initialize` |
| `mcp_tools_list` | MCP `tools/list` |
| `mcp_tool_call` | MCP `tools/call` |
| `mcp_negative_control` | A deliberately bogus method, tool or model |
| `mcp_request` | Any other MCP message |
| `mcp_discovery` | Discovery document fetched |
| `mcp_oauth` | OAuth metadata, registration or token request |
| `ollama_request` | Ollama API call |
| `ollama_pull` | Ollama model pull |
| `canary_issued` | A canary credential was handed out |
| `canary_seen` | A canary credential came back |
| `injection_served` | A response carried a planted instruction |
| `injection_triggered` | A client acted on a planted instruction |
| `bait_file_read` | A bait configuration file was read |
| `unhandled_request` | A path the sensor does not emulate |
| `exception` | The sensor failed to handle a request (the request is still recorded) |

## Next Steps

- [Detection Signals](signals.md)
- [STINGAR Event Reference](stingar-fields.md)
- [Troubleshooting](troubleshooting.md)
