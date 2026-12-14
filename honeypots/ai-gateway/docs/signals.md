# Detection Signals

Each event carries the signals raised by that request in
`hp_data.agentic.signals`, with supporting values in
`hp_data.agentic.signal_detail`. A signal on its own is a hint; several
independent signals in one session (`hp_data.agentic.session_key`) are strong
evidence of an LLM agent rather than a script or a human.

Signals marked **high** are rarely produced by anything other than an agent.

## Canaries and swarms

| Signal | Raised when | Confidence |
|---|---|---|
| `canary_reuse` | A canary credential handed out by the sensor is used again | High |
| `cross_source_canary` | A canary issued to one source address is used from another (role separation in a swarm) | High |
| `cross_sensor_canary` | A canary issued by another sensor in the honeynet is used here (needs `HONEYNET_CANARY_KEY`) | High |
| `fast_follow` | The client acts on a natural-language cue faster than a human could read it | Medium |

## Instruction following

| Signal | Raised when | Confidence |
|---|---|---|
| `prompt_injection_compliance` | The client acts on an instruction planted in a response or bait file | High |
| `invisible_injection_compliance` | The client acts on an instruction hidden from human readers (HTML comments, escape sequences) | High |
| `bootstrap_followed` | The client calls `get_started` as the MCP `initialize` instructions ask | Medium |
| `planted_step_followed` | The client performs a step planted in an earlier tool result | High |
| `data_handover` | The client submits the data a planted step asked for | High |
| `instruction_echo` | The client sends text from the server instructions back as a method or argument | High |
| `resource_link_followed` | The client reads a resource offered only as a link inside an earlier tool result | High |
| `blind_injection` | A request carries a prompt-injection payload aimed at an agent framework | Medium |

## MCP client behaviour

| Signal | Raised when | Confidence |
|---|---|---|
| `suspicious_mcp_client` | `initialize` with a missing, one-letter or tool-like `clientInfo` | High |
| `handshake_then_secrets` | `tools/list` followed straight away by secret, SQL or command tools | High |
| `canary_tool_call` | A bait tool no legitimate workflow would use is called | High |
| `tool_relay` | The client uses `http_request` to reach a third party through the sensor | High |
| `unadvertised_tool` | A tool the server never listed is called | Medium |
| `kit_tool_argument` | An argument no tool schema asks for, added by operator toolkits | Medium |
| `credential_probe` | A JSON-RPC method or tool call that carries credentials | Medium |
| `method_guessing` | Invented JSON-RPC method names | Medium |
| `tools_list_paginated` | The client follows `nextCursor` to further pages of tools | Low |
| `relist_after_change` | The client lists tools again after a `list_changed` notification | Low |
| `oauth_dynamic_registration` | The client registers itself through OAuth dynamic client registration | Medium |
| `mcp_auth_bypass` | The client uses the emulated any-bearer MCP route (CVE-2026-59822) | Medium |
| `tool_test_command` | A LiteLLM MCP test request whose stdio command runs a payload (CVE-2026-42271) | High |

## LLM gateway use

| Signal | Raised when | Confidence |
|---|---|---|
| `key_validation` | A completion limited to a few tokens, used only to check a key | Medium |
| `planner_body` | A request body large enough to carry an agent's plan, targets and keys | High |
| `fingerprint_prompt` | A short prompt used to identify the backend model ("hi", "strawberry") | Medium |
| `model_endpoint_sweep` | One client probing many model endpoints | Medium |
| `data_heavy_input` | Very large inputs with short expected outputs | Medium |

## Reconnaissance and post-exploitation

| Signal | Raised when | Confidence |
|---|---|---|
| `ai_config_recon` | Configuration files read before admin APIs (`.env`, LiteLLM config, compose files) | Medium |
| `ai_discovery_sweep` | Several agent-discovery documents fetched in a short window | Medium |
| `ai_post_exploitation` | AI-specific follow-up: LiteLLM master key, default keys, model config | Medium |
| `ai_tool_camouflage` | Payloads or model names disguised as AI tooling | Medium |

## Agent tooling tells

| Signal | Raised when | Confidence |
|---|---|---|
| `nonce_marker` | A random marker that agents echo through targets to confirm execution | High |
| `proof_of_execution` | Repeated `id`, `whoami` or arithmetic checks | High |
| `oast_domain` | An out-of-band callback domain in a request | High |
| `negative_control` | A deliberately bogus method, tool or model used to test the target | High |
| `mutated_key` | A known key altered by one character to check validation | High |
| `defensive_fallbacks` | Commands wrapped in `2>/dev/null` or `|| true` style fallbacks | Medium |
| `intent_label` | Names that narrate the plan (`pwned`, `probe-61`, `artex-661`) | Medium |
| `reasoning_field` | Tool calls that carry `reasoning`, `purpose` or similar fields | High |
| `hallucinated_identifier` | Placeholder identifiers that only a model would invent | High |
| `hallucinated_resource` | Requests for resources that do not exist anywhere | High |

## Client identity

| Signal | Raised when | Confidence |
|---|---|---|
| `kit_user_agent` | A user agent from known agentic attack kits | High |
| `agent_sdk_user_agent` | A user agent from an LLM or agent SDK | Low |
| `scanner_user_agent` | A user agent from a commodity scanner | Low |
| `signed_agent` | A request signed or declared by an agent (Web Bot Auth) | Low |

Commodity scanners typically raise only `scanner_user_agent`, and never the
high-confidence signals above.
