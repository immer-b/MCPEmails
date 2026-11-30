// Run: deno test --node-modules-dir=none --allow-read --allow-env supabase/functions/mcp-server/stream-response.test.ts

import { assertEquals } from "jsr:@std/assert@1";
import { streamBody, streamResponsesEnabled } from "./stream-response.ts";

Deno.test("streamBody keeps status, headers and body, and drops Content-Length", async () => {
  const original = new Response('{"jsonrpc":"2.0","id":1,"result":{}}', {
    status: 202,
    statusText: "Accepted",
    headers: { "Content-Type": "application/json", "Content-Length": "36", "X-Plan": "free" },
  });
  const streamed = streamBody(original);
  assertEquals(streamed.status, 202);
  assertEquals(streamed.statusText, "Accepted");
  assertEquals(streamed.headers.get("content-type"), "application/json");
  assertEquals(streamed.headers.get("x-plan"), "free");
  assertEquals(streamed.headers.get("content-length"), null);
  assertEquals(await streamed.text(), '{"jsonrpc":"2.0","id":1,"result":{}}');
});

Deno.test("streamBody returns a null-body response untouched", () => {
  const empty = new Response(null, { status: 204 });
  assertEquals(streamBody(empty), empty);
});

Deno.test("streamResponsesEnabled is on only for the exact value 1", () => {
  const before = Deno.env.get("MCP_STREAM_RESPONSES");
  try {
    for (const [value, expected] of [["1", true], ["0", false], ["true", false]] as const) {
      Deno.env.set("MCP_STREAM_RESPONSES", value);
      assertEquals(streamResponsesEnabled(), expected, value);
    }
    Deno.env.delete("MCP_STREAM_RESPONSES");
    assertEquals(streamResponsesEnabled(), false, "unset");
  } finally {
    if (before === undefined) Deno.env.delete("MCP_STREAM_RESPONSES");
    else Deno.env.set("MCP_STREAM_RESPONSES", before);
  }
});
