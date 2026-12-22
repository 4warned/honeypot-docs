# Troubleshooting

## Container does not become healthy

```bash
docker compose ps
docker compose logs --tail 50 ai-gateway
```

- **Port already in use**: another service holds 4000, 3000 or 11434. Change
  the host side of the port mapping (see
  [Installation](installation.md#port-configuration)).
- **Address pool overlap**: Docker reports that the `172.30.77.0/24` subnet
  overlaps an existing network. Pick another subnet and change the
  `ipv4_address` and the egress firewall rule to match.

## No events in STINGAR

1. Check the honeypot logs each request:

    ```bash
    curl -s -o /dev/null http://localhost:4000/health/liveliness
    docker compose logs --tail 5 ai-gateway
    ```

2. Check Fluent Bit is running and forwarding:

    ```bash
    docker compose logs --tail 50 fluentbit
    ```

    Connection or authentication errors mean `FLUENTD_HOST`, `FLUENTD_PORT`
    or `FLUENTD_KEY` in `stingar-hp.env` are wrong, or the STINGAR server's
    port 24224 is not reachable from this host.

3. Check for `fluent-logger dropped` warnings in the honeypot logs. They mean
   the honeypot could not hand events to Fluent Bit.

4. In STINGAR, filter on `app: ai-gateway` and the sensor's `HONEYPOT_IDENT`.

## Some events are missing in STINGAR

This honeypot shapes every event so the STINGAR index accepts it (see
[STINGAR Event Reference](stingar-fields.md)). If events from this sensor are
still missing, ask your STINGAR administrator to check the server's fluentd log
for `Rejected by Elasticsearch` around the time of the missing events. A
rejection names the field involved; if that field is shared with another
honeypot type, the other honeypot fixed its type earlier that day.

## Warning: `HONEYNET_CANARY_KEY not set`

The sensor falls back to a random per-process key. Canaries still work within
this sensor until it restarts, but `cross_sensor_canary` cannot fire. Set the
same `HONEYNET_CANARY_KEY` in `stingar-hp.env` on every sensor, keep that
value out of the image and the compose `environment:` block, and recreate
the container. See
[Installation, Step 4](installation.md#step-4-set-the-honeynet-canary-key).

## Every event shows the same source address

The honeypot is behind a proxy or load balancer. Either preserve client
addresses at the load balancer (pass-through mode), or set
`AGENTIC_TRUST_XFF=1` with `TRUSTED_PROXY` set to the proxy's address (see
[Configuration](configuration.md#behind-a-reverse-proxy-or-load-balancer)).

## Scanners show signals but no agent signals

Expected. Commodity scanners usually raise only `scanner_user_agent`. The
high-confidence signals need multi-step interaction, which agents provide and
scanners do not.

## Warning: `Field ... has no declared STINGAR type`

The sensor met a field it does not have a declared type for. The value is not
lost: it is sent as JSON text in `hp_data.extra_json`. Report the field name
so it can be declared in a future image.
