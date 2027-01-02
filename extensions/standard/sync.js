import { isDeepStrictEqual } from "node:util";
import { did } from "../../identity.js";
import { publication, site } from "./records.js";

async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10000), redirect: "error" });
  if (!response.ok) throw Error(url + " returned " + response.status);
  return response;
}

// Use the canonical site's manifest even for late or retried deploy events.
export async function liveRecords() {
  const response = await fetch(publication.url + "/.well-known/site.standard.publication",
    { signal: AbortSignal.timeout(10000), redirect: "error" });
  if (response.status === 404) return;
  if (!response.ok) throw Error("Publication proof returned " + response.status);
  const proof = await response.text();
  if (proof.trim() !== site) throw Error("Wrong publication proof");
  return (await get(publication.url + "/standard.json")).json();
}

export function writesFor(records, current) {
  const writes = [];
  for (const { uri, value } of records) {
    const document = value.$type === "site.standard.document" && value.site === site &&
      /^\/(posts|now)\/[^/]+\/$/.test(value.path);
    const key = uri.split("/").pop();
    if (!/^[234567a-z]{13}$/.test(key) || uri !== `at://${did}/${value.$type}/${key}` ||
        !(document || (uri === site && value.url === publication.url))) throw Error("Unexpected Standard.site record");
    const old = current.get(uri);
    if (isDeepStrictEqual(old, value)) continue;
    if (old && (old.url !== value.url || old.path !== value.path || old.site !== value.site))
      throw Error("Record belongs to another page: " + uri);
    writes.push({
      $type: "com.atproto.repo.applyWrites#" + (old ? "update" : "create"),
      collection: value.$type, rkey: key, value,
    });
  }
  return writes;
}

// Both the local CLI and the deploy hook use one guarded transaction.
export async function plan(records) {
  const identity = await (await get("https://plc.directory/" + did)).json();
  const pds = identity.service.find(s => s.type === "AtprotoPersonalDataServer").serviceEndpoint;
  const head = await (await get(pds + "/xrpc/com.atproto.sync.getLatestCommit?did=" + did)).json();
  const current = new Map();
  for (const collection of ["site.standard.publication", "site.standard.document"]) {
    const query = new URLSearchParams({ repo: did, collection, limit: 100 });
    do {
      const page = await (await get(pds + "/xrpc/com.atproto.repo.listRecords?" + query)).json();
      for (const record of page.records) current.set(record.uri, record.value);
      if (!page.cursor) break;
      query.set("cursor", page.cursor);
    } while (true);
  }
  return { repo: did, swapCommit: head.cid, writes: writesFor(records, current) };
}
