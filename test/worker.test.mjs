import test from "node:test";
import assert from "node:assert/strict";
import worker, { isSafePublicHttpsUrl } from "../worker.js";

test("GET /health returns 200 ok", async () => {
  const res = await worker.fetch(new Request("https://example.com/health"));
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.service, "moonlight-dispatch");
});

test("GET /openapi.json returns OpenAPI 3.1.0", async () => {
  const res = await worker.fetch(new Request("https://example.com/openapi.json"));
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.openapi, "3.1.0");
});

test("GET /api/dispatches returns list", async () => {
  const res = await worker.fetch(new Request("https://example.com/api/dispatches"));
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.count >= 2);
});

test("GET /api/dispatches/unknown returns 404", async () => {
  const res = await worker.fetch(new Request("https://example.com/api/dispatches/nope"));
  assert.equal(res.status, 404);
});

test("isSafePublicHttpsUrl blocks localhost & private IPs", () => {
  assert.equal(isSafePublicHttpsUrl("https://example.com/health"), true);
  assert.equal(isSafePublicHttpsUrl("http://example.com/health"), false);
  assert.equal(isSafePublicHttpsUrl("https://localhost/health"), false);
  assert.equal(isSafePublicHttpsUrl("https://127.0.0.1/health"), false);
  assert.equal(isSafePublicHttpsUrl("https://169.254.169.254/latest"), false);
});

test("POST /api/verify-claim rejects invalid URL", async () => {
  const res = await worker.fetch(
    new Request("https://example.com/api/verify-claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "http://127.0.0.1:8080/health" })
    })
  );
  assert.equal(res.status, 400);
});
