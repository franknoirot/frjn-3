import { contribute } from "@kittycad/plankton";
import { readFileSync } from "node:fs";
import { garden } from "../../contract.ts";
import { folder } from "../../vault.ts";

const letters = folder({ id: "letters", label: "Letters", singular: "Letter",
  describe: d => ({ terms: [d.to], title: d.subject || "Letter to " + d.to, to: d.to, subject: d.subject }) });

export default [letters, contribute(garden.outputs, () => ({
  id: "stamp",
  generate: () => ({ files: { "styles/stamp.svg": readFileSync(new URL("stamp.svg", import.meta.url), "utf8") }, links: [] }),
}))];
