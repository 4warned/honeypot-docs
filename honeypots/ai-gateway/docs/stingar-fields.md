# STINGAR Event Reference

How the AI Gateway honeypot shapes the events it sends to STINGAR, and why it
works with existing STINGAR v2.4.x servers without any server change.

## Why events are shaped

STINGAR v2.4.x stores events in a daily Elasticsearch index
(`stingar-YYYY-MM-DD`) with dynamic mapping. The first value seen for a field
on a given day fixes that field's type for the whole day, and a text value that
looks like a date turns the field into a date field. Any later event that does
not fit is rejected and lost.

An AI honeypot logs a lot of attacker-controlled text: client names, protocol
versions, header values, tool arguments. Left as is, one crafted request early
in the UTC day could fix a field to the wrong type and stop every later event
from being stored until midnight. The sensor therefore sends only declared
fields, each with one fixed type.

## Field conventions

| Convention | What you see | Example |
|---|---|---|
| Fixed types | Every field has one type in every event: text, integer, float, boolean, date or datetime | `hp_data.agentic.seq` is always an integer |
| No nulls | Missing values are left out, never sent as `null` | |
| Date-like text | Text that Elasticsearch would read as a date gets a leading apostrophe, so the field stays text | `clientInfo.version` `2025-06-18` is stored as `'2025-06-18` |
| Invalid values | A value that does not fit its declared type is dropped and replaced by `<field>_invalid: true` | `protocol_version_invalid: true` for `2025-02-30` |
| Length caps | Short text fields are capped at 1,024 characters, long text at 8,192, lists at 64 items | |
| Event size | Each event is capped at 64 KB | |
| Marker | Every shaped event has `hp_data.stingar_safe` (currently `1`) | |

To search for the original value of an escaped field, include the apostrophe,
for example `hp_data.agentic.mcp.client_version:"'2025-06-18"`.

## Headers

Request headers are not sent as a free-form object, because attacker-chosen
header names would each become an index field. Instead:

| Field | Content |
|---|---|
| `hp_data.http_headers` | Allowlisted headers only: `User-Agent`, `Host`, `Accept`, `Accept-Encoding`, `Accept-Language`, `Content-Type`, `Content-Length`, `Connection`, `Authorization` (redacted), `X-Api-Key` (redacted), `X-Forwarded-For`, `X-Real-Ip`, `Origin`, `Referer`, `Mcp-Session-Id`, `Mcp-Protocol-Version` |
| `hp_data.header_names` | Every header name received, up to 64 |
| `hp_data.headers_raw` | All headers as one JSON string, up to 8 KB |

The allowlisted headers use `hp_data.http_headers` rather than `hp_data.headers`
because other HTTP honeypots send a raw `hp_data.headers` object to the same
daily index. A date-like header sent to one of them first would otherwise make
STINGAR reject this sensor's events for the rest of the day. Search on
`hp_data.http_headers.User-Agent`, not `hp_data.headers.User-Agent`.

## Event envelope

| Field | Type | Content |
|---|---|---|
| `app` | text | `ai-gateway` (from `HONEYPOT_TYPE`) |
| `sensor.uuid`, `sensor.hostname`, `sensor.asn` | text | Sensor identity from `stingar-hp.env` |
| `sensor.tags.misc` | text list | Plain tags from `TAGS` |
| `sensor.tags.<key>` | text | `key:value` tags from `TAGS` |
| `start_time`, `end_time` | datetime | Time of the request (UTC) |
| `src_ip`, `dst_ip` | text | Source and sensor addresses |
| `src_port`, `dst_port` | integer | Source and service ports |
| `protocol` | text | `http`, `mcp` or `ollama` |
| `hp_data.event_type` | text | See [Event types](running.md#event-types) |
| `hp_data.method`, `hp_data.path`, `hp_data.full_path` | text | Request line |
| `hp_data.status_code` | integer | Response status |
| `hp_data.message` | text | One-line description |

## The agentic block

| Field | Type | Content |
|---|---|---|
| `hp_data.agentic.schema_version` | integer | Version of this block |
| `hp_data.agentic.session_key` | text | Correlates one client across the three ports |
| `hp_data.agentic.seq` | integer | Request number within the session |
| `hp_data.agentic.latency_ms_since_last_response` | integer | Milliseconds since the previous response to this session |
| `hp_data.agentic.last_response_bytes`, `request_bytes` | integer | Sizes used for timing analysis |
| `hp_data.agentic.signals` | text list | Signals raised (see [Detection Signals](signals.md)) |
| `hp_data.agentic.signal_detail.*` | mixed | Values supporting each signal |
| `hp_data.agentic.attacker_input` | text | Prompt, command or argument text, capped |
| `hp_data.agentic.canary` | object | Canary id, kind and SHA-256; never the raw token |
| `hp_data.agentic.mcp.*` | mixed | MCP method, tool, client name and version, protocol version, capabilities |
| `hp_data.agentic.llm.*` | mixed | Model, token limits, key validation details, planner capture summary |
| `hp_data.agentic.ollama.*` | mixed | Endpoint, model, prompt size, pull details |

`hp_data.agentic.mcp.protocol_version_requested` is the one attacker-supplied
date field. It only ever holds a valid `YYYY-MM-DD` value; anything else is
replaced by `protocol_version_invalid: true`.

## Fields added by STINGAR

The STINGAR fluentd pipeline adds `@timestamp`, `fluentd_tag` and the geoip
fields `hp_data.geo_city`, `hp_data.geo_cc`, `hp_data.geopoint`,
`hp_data.geo_asn` and `hp_data.geo_asn_org`.

## Compatibility

| STINGAR version | Status |
|---|---|
| v2.4.5 (stock index template) | Verified live: every event stored, no rejections |
| v2.4.1 (nested `hp_data` template) | Verified against Elasticsearch 8.19 with the release template |
| v2.4 (no index template) | Verified against Elasticsearch 8.19 with dynamic mapping only |

Other honeypots that send unshaped, attacker-controlled fields into the same
daily index can still fix a shared field to the wrong type for the rest of a
day. This sensor keeps its headers out of the shared `hp_data.headers` object
for that reason, but other common fields such as `hp_data.method` and
`hp_data.path` are still shared. If several honeypot types report
to one STINGAR server, ask your administrator about the index template update
planned for a future STINGAR release, which removes this risk for all sensors.
