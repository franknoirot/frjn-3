// Run manually after deploy. No PDS credentials on Netlify or in the vault.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { isDeepStrictEqual } from "node:util";
import { did, publication, site } from "./standard.js";

async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw Error(url + " returned " + response.status);
  return response;
}

const local = JSON.parse(readFileSync("_site/standard.json", "utf8"));
const identity = await (await get("https://plc.directory/" + did)).json();
const pds = identity.service.find(s => s.type === "AtprotoPersonalDataServer").serviceEndpoint;
const current = new Map();
for (const collection of ["site.standard.publication", "site.standard.document"]) {
  const query = new URLSearchParams({ repo: did, collection, limit: 100 });
  do {
    const { records, cursor } = await (await get(pds + "/xrpc/com.atproto.repo.listRecords?" + query)).json();
    for (const record of records) current.set(record.uri, record.value);
    if (!cursor) break;
    query.set("cursor", cursor);
  } while (true);
}

const changes = local.filter(({ uri, value }) => !isDeepStrictEqual(current.get(uri), value));
for (const { uri, value } of changes) {
  const old = current.get(uri);
  if (old && (old.url !== value.url || old.path !== value.path || old.site !== value.site))
    throw Error("Record belongs to another page: " + uri);
  console.log(old ? "Update" : "Create", value.path || value.url);
}
console.log(changes.length, "changes. No records will be deleted.");

if (changes.length && process.argv.includes("--publish")) {
  const live = await (await get(publication.url + "/standard.json")).json();
  const proof = await (await get(publication.url + "/.well-known/site.standard.publication")).text();
  if (!isDeepStrictEqual(live, local) || proof.trim() !== site) throw Error("Wait for the matching deploy.");
  const goat = (...args) => execFileSync("goat", args, { encoding: "utf8" });
  if (!goat("account", "check-auth").split("\n").includes("DID: " + did)) throw Error("Check the goat account.");
  const dir = mkdtempSync(tmpdir() + "/garden-");
  try {
    for (const { uri, value } of changes) {
      const file = dir + "/record.json";
      writeFileSync(file, JSON.stringify(value));
      goat("record", current.has(uri) ? "update" : "create", "--rkey", uri.split("/").pop(), file);
      console.log("Published", uri);
    }
  } finally {
    rmSync(dir, { recursive: true });
  }
}
