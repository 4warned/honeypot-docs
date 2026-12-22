# Installation Guide

Deploy the AI Gateway honeypot (`4warned/hp-ai-gateway`).

## Prerequisites

- **Docker**: Docker 20.10+ and Docker Compose 2.0+
- **Network access**: inbound TCP 4000, 3000 and 11434 from the internet
- **STINGAR**: a registered sensor identity (`stingar-hp.env` credentials)
- **Honeynet canary key**: one `HONEYNET_CANARY_KEY` shared by every AI
  Gateway sensor in this STINGAR fleet (see [Step 4](#step-4-set-the-honeynet-canary-key))
- **Host firewall** (recommended): the ability to drop outbound traffic from
  the honeypot container (see [Egress](#egress))

## Deployment

A regular STINGAR honeypot needs Docker, a compose file, and the sensor
credentials in `stingar-hp.env`. The AI Gateway has one extra setup step:
set the shared canary signing key in that same file before the containers
start.

### Step 1: Create a deployment directory

```bash
mkdir -p ~/honeypots/ai-gateway && cd ~/honeypots/ai-gateway
```

### Step 2: Create `docker-compose.yml`

```yaml
services:
  ai-gateway:
    image: 4warned/hp-ai-gateway:latest
    depends_on:
      - fluentbit
    env_file: stingar-hp.env
    ports:
      - "4000:4000"
      - "3000:3000"
      - "11434:11434"
    environment:
      - LOG_LEVEL=INFO
      - HOST=0.0.0.0
      - HONEYPOT_TYPE=${HONEYPOT_TYPE:-ai-gateway}
      - FLUENTBIT_HOST=fluentbit
      - FLUENTBIT_PORT=${FLUENTBIT_PORT:-24284}
      - FLUENTBIT_APP=${FLUENTBIT_APP:-stingar}
      - JSONLOG_ENABLED=false
    read_only: true
    tmpfs:
      - /tmp
      # Scratch space for captured request bodies; nothing here needs keeping.
      - /opt/hp-ai-gateway/logs:uid=10001,gid=10001,mode=0750,size=64m
    security_opt:
      - no-new-privileges:true
    cap_drop:
      - ALL
    mem_limit: 512m
    cpus: 1.0
    restart: unless-stopped
    healthcheck:
      test:
        [
          "CMD",
          "python3",
          "-c",
          "import urllib.request; urllib.request.urlopen('http://127.0.0.1:4000/health/liveliness', timeout=5)",
        ]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 20s
    networks:
      honeypot-network:
        ipv4_address: 172.30.77.10

  fluentbit:
    image: 4warned/fluentbit
    container_name: fluentbit-ai-gateway
    env_file: stingar-hp.env
    restart: unless-stopped
    ports:
      - "127.0.0.1:24284:24284"
      - "127.0.0.1:24284:24284/udp"
    networks:
      - honeypot-network

networks:
  honeypot-network:
    driver: bridge
    ipam:
      config:
        - subnet: 172.30.77.0/24
```

The fixed address `172.30.77.10` lets the host firewall identify the honeypot
container. Change it together with the subnet if it clashes with your network.

### Step 3: Configure `stingar-hp.env`

Create a `stingar-hp.env` file with the credentials provided by your STINGAR
administrator:

```bash
HONEYPOT_IDENT=<your-sensor-uuid>
HONEYPOT_HOST=<your-hostname>
HONEYPOT_IP=<your-external-ip>
HONEYPOT_TYPE=ai-gateway
TAGS=ai-gateway,agentic,litellm,mcp,ollama
FLUENTD_HOST=<stingar-server-ip>
FLUENTD_PORT=24224
FLUENTD_KEY=<shared-key>
```

### Step 4: Set the honeynet canary key

This step is required for the AI Gateway and is additional to a regular
STINGAR honeypot deployment. Add the fleet signing secret to the same
`stingar-hp.env` file:

```bash
HONEYNET_CANARY_KEY=<long-random-secret-shared-by-your-sensors>
```

Generate the key once for the fleet, then copy that same value onto every
AI Gateway sensor:

```bash
openssl rand -hex 32
```

If the fleet already has a key, reuse it. A new key on one sensor would
split that sensor off from the rest of the fleet.

Each sensor still mints its own bait credentials for the session that reads
them. The shared secret is what lets any sensor in the fleet recognise a
canary issued by another sensor. When an agent takes a key from one sensor
and presents it on another, the second sensor raises `cross_sensor_canary`.
STINGAR can then follow that canary id across the fleet. The same secret
also keeps previously issued canaries recognisable after a container
restart.

Keep `HONEYNET_CANARY_KEY` in `stingar-hp.env` only. The published image
is public, so a signing secret baked into the image or the honeypot source
would be readable by anyone who pulls it. Anyone who holds the secret can
forge canaries. A value set under `environment:` in `docker-compose.yml`
takes precedence over `env_file`, and an empty value there disables
cross-sensor canary checks.

### Step 5: Deploy

```bash
docker compose pull
docker compose up -d
```

### Step 6: Verify

```bash
docker compose ps

# LLM gateway (expect 200)
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:4000/health/liveliness

# MCP server banner
curl -s http://localhost:3000/ | head -c 300; echo

# Ollama model catalog
curl -s http://localhost:11434/api/tags | head -c 300; echo
```

These requests are reported to STINGAR like any other. The container's own
healthcheck, which calls `/health/liveliness` from inside the container, is not
reported.

Confirm the sensor loaded the fleet canary key. This command should print
nothing:

```bash
docker compose logs ai-gateway | grep 'HONEYNET_CANARY_KEY not set'
```

A benign MCP handshake, which STINGAR records as an `mcp_initialize` event:

```bash
curl -s http://localhost:3000/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"smoke-test","version":"1.0"}}}' \
  | head -c 400; echo
```

## Egress

The honeypot needs no outbound connections apart from Fluent Bit forwarding to
STINGAR. Drop everything else that leaves the honeypot container, so that no
attacker request can ever be relayed, even through a future fault:

```bash
sudo iptables -I DOCKER-USER -s 172.30.77.10/32 ! -d 172.30.77.0/24 -j DROP
```

Fluent Bit runs in its own container and is not affected. Make the rule
persistent with your distribution's iptables tooling.

## Port Configuration

The default host ports are 4000, 3000 and 11434. To expose different host
ports:

```yaml
ports:
  - "8080:4000"     # LLM gateway
  - "3300:3000"     # MCP server
  - "11434:11434"   # Ollama
```

The container ports must stay the same.

## Upgrading

Confirm `stingar-hp.env` still contains the fleet `HONEYNET_CANARY_KEY`,
then pull and recreate the containers so the sensor reads the file:

```bash
docker compose pull
docker compose up -d
```

## Uninstalling

```bash
docker compose down
```

## Next Steps

- [Configuration Guide](configuration.md)
- [Running Guide](running.md)
- [Troubleshooting](troubleshooting.md)
