import { isDeepStrictEqual } from "node:util";
import { liveRecords, plan } from "../../extensions/standard/sync.js";

async function post(method, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch("https://bsky.social/xrpc/com.atproto." + method, {
    method: "POST", headers, body: JSON.stringify(body), redirect: "error", signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error(method + " returned " + response.status);
  return response.json();
}

export default async function handler(request, context) {
  const { payload } = await request.json();
  const target = payload.context ?? context?.deploy?.context;
  console.log("Standard.site deploy", target, payload.branch, payload.id);
  if (target !== "production" || (payload.branch && payload.branch !== "main")) return;
  const records = await liveRecords();
  if (!records) return;
  const batch = await plan(records);
  if (!batch.writes.length) return console.log("Standard.site is current");
  const password = process.env.STANDARD_APP_PASSWORD;
  if (!password || password === "not-configured") throw Error("Set STANDARD_APP_PASSWORD in production");
  const session = await post("server.createSession", { identifier: batch.repo, password });
  if (session.did !== batch.repo || !session.accessJwt) throw Error("Unexpected publishing account");
  if (!isDeepStrictEqual(await liveRecords(), records)) throw Error("A newer version is live");
  await post("repo.applyWrites", batch, session.accessJwt);
  console.log("Published", batch.writes.length, "Standard.site records");
}
