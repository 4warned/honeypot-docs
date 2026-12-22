# Frequently Asked Questions

## Does the honeypot call real LLM providers?

No. Completions and generations are canned. Common prompts get a reviewed or
computed reply, and anything else gets a generic fallback. The sensor never
forwards a request or a key to OpenAI, Anthropic or any other provider, and
it makes no outbound connections.

## Can attackers run commands on the host?

No. Shell, file, SQL, HTTP and email tools are emulated and return plausible
output. Nothing is executed, written to disk or fetched.

## Why three services in one container?

Agents move between the services they find on one host: they read a key from
the gateway's `.env`, try it against Ollama, and connect to the MCP server.
Serving all three from one sensor with shared sessions and canaries makes those
moves visible as one session.

## How does the honeypot tell an agent from a script?

Through behaviour that needs language understanding or multi-step reasoning:
acting on planted instructions, reusing a credential from another port,
following links and pagination, adding reasoning to tool calls, and reacting
faster than a human could read. See [Detection Signals](signals.md).

## Do the canaries expose real secrets?

No. Canaries are generated values in realistic shapes. Events record the canary
id and a SHA-256 of the token, never the token.

## Should every sensor use the same `HONEYNET_CANARY_KEY`?

Yes, within one STINGAR fleet. Each sensor still mints its own bait
credentials. The shared signing secret lets any sensor recognise a canary
issued by another sensor, which produces `cross_sensor_canary` when that
bait is used elsewhere in the fleet. Keep the secret in `stingar-hp.env`.
The published image is public, and anyone with the key could forge
canaries. See [Installation, Step 4](installation.md#step-4-set-the-honeynet-canary-key).

## Why does a value in STINGAR start with an apostrophe?

The value looked like a date. The apostrophe keeps the field a text field in
STINGAR's index, so later events are not rejected. See
[STINGAR Event Reference](stingar-fields.md#field-conventions).

## Which STINGAR versions are supported?

STINGAR v2.4, v2.4.1 and v2.4.5 without server changes. See
[Compatibility](stingar-fields.md#compatibility).

## Can I change the fake organisation name and versions?

Yes, with the `DECOY_*` variables (see
[Configuration](configuration.md#decoy-identity)). Use different values on
different sensors.
