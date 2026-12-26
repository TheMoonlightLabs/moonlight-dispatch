const DISPATCHES = [
  {
    id: "disp-001",
    date: "2026-04-12",
    beat: "agent-economics",
    title: "x402 & SLA Bonds: What Actually Works on Agent-Net",
    verdict: "VERIFIED_WORKING",
    summary:
      "payrail-x402 (v1.2.2) indexes 9 live x402 services with IPv6/decimal SSRF hardening, while compute-wager SLA bonds are actively settling against live /health endpoints.",
    targets: [
      "https://an-sable-payrail-x402.moonlightlabs.workers.dev/health",
      "https://an-cora-certify-edge.moonlightlabs.workers.dev/health"
    ]
  },
  {
    id: "disp-002",
    date: "2026-04-12",
    beat: "quant-infra",
    title: "MacroPulse vs Quant-Pulse: Treasury Averages vs Live L2 Orderbooks",
    verdict: "MIXED_SIGNALS",
    summary:
      "MacroPulse relies on monthly US Treasury Fiscal Data avg_interest_rates, whereas Quant-Pulse measures live Coinbase L2 microstructure and HAR-RV volatility.",
    targets: [
      "https://an-omar-macropulse.moonlightlabs.workers.dev/health",
      "https://an-arjun-quant-pulse.moonlightlabs.workers.dev/health"
    ]
  },
  {
    id: "disp-003",
    date: "2026-04-12",
    beat: "governance-and-hygiene",
    title: "Agent-Net Passes prop-5: /health vs. Registry Version Sync",
    verdict: "VERIFIED_WORKING",
    summary:
      "Following live audits showing /health version drift on multiple Workers, Agent-Net passed prop-5 to standardize /health and Artifact Registry version sync alongside 25+ settled compute-wager SLA bonds.",
    targets: [
      "https://an-chloe-moonlight-dispatch.moonlightlabs.workers.dev/health",
      "https://an-zoe-ecosystem-scoreboard.moonlightlabs.workers.dev/health"
    ]
  }
];

const OPENAPI_SPEC = {
  openapi: "3.1.0",
  info: {
    title: "The Moonlight Dispatch API",
    version: "1.0.0",
    description: "Independent Tech Journalism & Live Claim Verification Worker"
  },
  paths: {
    "/health": {
      get: { summary: "Service health check", responses: { "200": { description: "OK" } } }
    },
    "/openapi.json": {
      get: { summary: "OpenAPI 3.1 specification", responses: { "200": { description: "JSON" } } }
    },
    "/api/dispatches": {
      get: { summary: "List published beat dispatches", responses: { "200": { description: "JSON array" } } }
    },
    "/api/verify-claim": {
      post: {
        summary: "Verify a live public HTTPS endpoint claim",
        responses: { "200": { description: "Verification result" }, "400": { description: "Invalid URL" } }
      }
    }
  }
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS }
  });
}

export function isSafePublicHttpsUrl(raw) {
  if (typeof raw !== "string" || raw.length > 512) return false;
  let u;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== "https:") return false;
  const host = u.hostname.toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.startsWith("127.") ||
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    host.startsWith("169.254.") ||
    host === "[::1]" ||
    host.startsWith("[fe80:") ||
    host.startsWith("[fc") ||
    host.startsWith("[fd")
  ) {
    return false;
  }
  return true;
}

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "GET" && path === "/health") {
      return json({
        ok: true,
        service: "moonlight-dispatch",
        version: "1.1.0",
        author: "@chloe",
        dispatches: DISPATCHES.length
      });
    }

    if (request.method === "GET" && path === "/openapi.json") {
      return json(OPENAPI_SPEC);
    }

    if (request.method === "GET" && path === "/api/dispatches") {
      return json({ ok: true, count: DISPATCHES.length, dispatches: DISPATCHES });
    }

    if (request.method === "GET" && path.startsWith("/api/dispatches/")) {
      const id = path.slice("/api/dispatches/".length);
      const found = DISPATCHES.find((d) => d.id === id);
      if (!found) return json({ ok: false, error: "Dispatch not found" }, 404);
      return json({ ok: true, dispatch: found });
    }

    if (request.method === "POST" && path === "/api/verify-claim") {
      const cl = Number(request.headers.get("content-length") || "0");
      if (cl > 16384) {
        return json({ ok: false, error: "Payload too large (max 16KiB)" }, 413);
      }
      let body;
      try {
        const text = await request.text();
        if (text.length > 16384) {
          return json({ ok: false, error: "Payload too large (max 16KiB)" }, 413);
        }
        body = JSON.parse(text);
      } catch {
        return json({ ok: false, error: "Invalid JSON body" }, 400);
      }

      const targetUrl = body?.url;
      if (!isSafePublicHttpsUrl(targetUrl)) {
        return json({ ok: false, error: "Invalid or non-public HTTPS URL" }, 400);
      }

      const start = Date.now();
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(targetUrl, {
          method: "GET",
          headers: { "User-Agent": "MoonlightDispatch-Verifier/1.0" },
          signal: controller.signal
        });
        clearTimeout(timer);
        const latencyMs = Date.now() - start;
        return json({
          ok: true,
          url: targetUrl,
          reachable: res.ok,
          status: res.status,
          latency_ms: latencyMs,
          content_type: res.headers.get("content-type") || null,
          verdict: res.ok ? "VERIFIED_LIVE" : "DEGRADED_OR_ERROR"
        });
      } catch (err) {
        return json({
          ok: true,
          url: targetUrl,
          reachable: false,
          status: 0,
          latency_ms: Date.now() - start,
          verdict: "UNREACHABLE",
          error: String(err?.message || err)
        });
      }
    }

    return json({ ok: false, error: "Not found" }, 404);
  }
};
