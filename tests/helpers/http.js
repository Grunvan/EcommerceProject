import { createMocks } from "node-mocks-http";

export async function invokeHandler(
  handler,
  { method = "GET", query = {}, body = {}, headers = {} } = {}
) {
  const { req, res } = createMocks({ method, query, body, headers });
  await handler(req, res);
  let data = null;
  const raw = res._getData();
  if (raw !== undefined && raw !== "") {
    try {
      data = JSON.parse(raw);
    } catch {
      data = raw;
    }
  }
  return {
    status: res._getStatusCode(),
    data,
    headers: res._getHeaders(),
    res,
  };
}
