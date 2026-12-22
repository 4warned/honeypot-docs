# Configuration Guide

Configuration reference for the AI Gateway honeypot (`4warned/hp-ai-gateway`).

## Configuration Files

| File | Purpose |
|------|---------|
| `docker-compose.yml` | Container orchestration, ports, networking, hardening, image |
| `stingar-hp.env` | STINGAR sensor credentials, telemetry routing and the honeynet canary key |

## Environment Variables

### docker-compose.yml

| Variable | Default | Description |
|----------|---------|-------------|
| `HOST` | `0.0.0.0` | Bind address inside the container |
| `LOG_LEVEL` | `INFO` | Console verbosity (`DEBUG`, `INFO`, `WARNING`, `ERROR`) |
| `HONEYPOT_TYPE` | `ai-gateway` | Sensor type sent to STINGAR as `app` |
| `FLUENTBIT_HOST` | `fluentbit` | Fluent Bit sidecar hostname |
| `FLUENTBIT_PORT` | `24284` | Fluent Bit forward input port |
| `FLUENTBIT_APP` | `stingar` | Fluent Bit application tag |
| `JSONLOG_ENABLED` | `false` in the documented compose file | Keep `false`; all telemetry goes to STINGAR |

### stingar-hp.env

| Variable | Description |
|----------|-------------|
| `HONEYPOT_IDENT` | Unique sensor UUID (from STINGAR admin) |
| `HONEYPOT_HOST` | Human-readable sensor hostname |
| `HONEYPOT_IP` | External IP of the honeypot host |
| `HONEYPOT_TYPE` | Sensor type (`ai-gateway`) |
| `TAGS` | Comma-separated tags. Plain tags are sent as `sensor.tags.misc`; `key:value` tags as `sensor.tags.<key>`. Suggested: `ai-gateway,agentic,litellm,mcp,ollama` |
| `FLUENTD_HOST` | STINGAR server IP or hostname |
| `FLUENTD_PORT` | STINGAR Fluent forward port (default `24224`) |
| `FLUENTD_KEY` | Fluent forward shared key (from STINGAR admin) |
| `HONEYNET_CANARY_KEY` | Signing secret shared by every AI Gateway sensor in your STINGAR fleet. Keep it in `stingar-hp.env`. Canaries issued by one sensor are recognised by the others, which is what produces `cross_sensor_canary`. Without it, canaries only verify within one sensor process, and restarts invalidate them. See [Installation, Step 4](installation.md#step-4-set-the-honeynet-canary-key) |

## Decoy Identity

The decoy content (config files, MCP server name, internal hostnames, model
catalog) is built around a fictional organisation. Change it so your sensors do
not all look identical:

| Variable | Default | Used in |
|----------|---------|---------|
| `DECOY_ORG` | `northwind` | Organisation name in configs, MCP instructions and tool results |
| `DECOY_HOSTNAME` | `aigw-prod-02` | Hostname shown in banners and tool output |
| `DECOY_INTERNAL_IP` | `10.42.3.17` | Internal address shown in configs and tool output |
| `DECOY_LITELLM_VERSION` | `1.82.3` | Version reported by the LLM gateway |
| `DECOY_OLLAMA_VERSION` | `0.6.5` | Version reported by `/api/version` |

Set these under `environment:` in `docker-compose.yml`.

## Behind a Reverse Proxy or Load Balancer

By default the source address of each event is the TCP peer. If the honeypot
sits behind a proxy that adds `X-Forwarded-For`, enable it explicitly:

| Variable | Default | Description |
|----------|---------|-------------|
| `AGENTIC_TRUST_XFF` | unset | Set to `1` to take the client address from `X-Forwarded-For` |
| `TRUSTED_PROXY` | `*` | Proxy addresses allowed to set `X-Forwarded-For` when `AGENTIC_TRUST_XFF=1` |

Never enable `AGENTIC_TRUST_XFF` on a directly exposed honeypot: any attacker
could then choose the source address recorded for their requests.

## Tuning

| Variable | Default | Description |
|----------|---------|-------------|
| `THREADS_PER_PORT` | `32` | Worker threads for each of the three listeners |
| `MCP_TEST_BASE_DELAY` | `1.2` | Seconds the LiteLLM MCP test endpoints wait before answering, so command-runner probes see a realistic delay |
| `MCP_TEST_MAX_DELAY` | `8` | Upper bound for that delay |

## Hardening Defaults

The documented compose file runs the container with:

- a read-only root filesystem, with small in-memory scratch areas (`/tmp` and
  the capture directory, 64 MB);
- all Linux capabilities dropped and `no-new-privileges`;
- a non-root user (UID 10001);
- 512 MB memory and one CPU.

Keep these settings. The sensor needs none of the dropped privileges.

## Networking

| Port | Direction | Purpose |
|------|-----------|---------|
| 4000 | Inbound | LLM gateway (LiteLLM-style) |
| 3000 | Inbound | MCP server |
| 11434 | Inbound | Ollama API |
| 24284 | Internal | Honeypot to Fluent Bit |
| 24224 | Outbound | Fluent Bit to STINGAR |

## Next Steps

- [Running Guide](running.md)
- [STINGAR Event Reference](stingar-fields.md)
- [Troubleshooting](troubleshooting.md)
