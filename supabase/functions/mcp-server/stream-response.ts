// ---------------------------------------------------------------------------
// Re-send a response body as a stream, for self-hosting behind Docker Desktop.
//
// Measured 2026-11-30 on Docker Desktop 4.100 (engine 29.9.3, Windows): its
// published-port forwarding rewrites any response to a request that carries an
// `MCP-Protocol-Version` header. It drops `Content-Length` and adds
// `Transfer-Encoding: chunked`, but passes the body through unframed, so the
// response is malformed HTTP. curl shrugs it off; Node's fetch (undici, which
// mcp-remote uses) fails with "Invalid character in chunk size", and an empty
// non-204 response never ends at all. MCP clients send that header on every
// request after initialize, so a self-hosted server at `localhost:8787`
// answered initialize and then broke on notifications/initialized and
// tools/list. Claude Desktop timed out after two minutes.
//
// A body the server itself sends chunked passes through intact (JSON, SSE and
// a 202 alike, over one keep-alive connection), as does a 204. So when
// MCP_STREAM_RESPONSES=1, every body leaves as a stream of unknown length,
// which Deno.serve sends chunked. Only the self-host Dockerfiles set it; the
// hosted server on Supabase is unchanged.
//
// A null body stays null: that is a 204 or 304, which the forwarder handles.
// The notification 202 carries a small body for this reason (index.ts).
// ---------------------------------------------------------------------------

/** True when the self-host images ask for streamed bodies. */
export function streamResponsesEnabled(): boolean {
  return Deno.env.get("MCP_STREAM_RESPONSES") === "1";
}

/**
 * The same response with its body re-wrapped as a stream of unknown length, so
 * Deno.serve sends it with chunked transfer encoding instead of Content-Length.
 * Status, status text and every other header are kept; a null body is returned
 * untouched.
 */
export function streamBody(res: Response): Response {
  if (res.body === null) return res;
  const headers = new Headers(res.headers);
  headers.delete("content-length");
  return new Response(res.body.pipeThrough(new TransformStream()), {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}
