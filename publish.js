import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { liveRecords, plan } from "./extensions/standard/sync.js";

const local = JSON.parse(readFileSync("_site/standard.json", "utf8"));
const batch = await plan(local);
for (const write of batch.writes) console.log(write.$type.split("#")[1], write.value.path || write.value.url);
console.log(batch.writes.length, "changes. No records will be deleted.");

if (batch.writes.length && process.argv.includes("--publish")) {
  if (!isDeepStrictEqual(await liveRecords(), local)) throw Error("Wait for the matching deploy.");
  const auth = execFileSync("goat", ["account", "check-auth"], { encoding: "utf8" });
  if (!auth.split("\n").includes("DID: " + batch.repo)) throw Error("Check the goat account.");
  execFileSync("goat", ["xrpc", "procedure", "@pds", "com.atproto.repo.applyWrites", "-"], {
    input: JSON.stringify(batch),
  });
  console.log("Published", batch.writes.length, "records.");
}
