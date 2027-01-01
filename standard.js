import { createHash } from "node:crypto";

export const did = "did:plc:5dwcnpy3p6afki4rwv7gqegd";

// The vault dates have day precision. Give each path a stable slot within
// that day so editing a title or rebuilding in a new checkout keeps its TID.
function uri(type, date, path) {
  const slot = createHash("sha256").update(path).digest().readUInt32BE();
  let id = BigInt(new Date(date).getTime()) * 1024000n + BigInt(slot);
  let key = "";
  for (let i = 0; i < 13; i++, id >>= 5n) key = "234567abcdefghijklmnopqrstuvwxyz"[Number(id & 31n)] + key;
  return `at://${did}/${type}/${key}`;
}

export const publication = {
  $type: "site.standard.publication", url: "https://franknoirot.co",
  name: "Frank Noirot", description: "Writings from Brooklyn, a digital garden.",
};
export const site = uri(publication.$type, "2027-01-01", publication.url);

export function documentRecord(note) {
  if (!["posts", "now"].includes(note.kind)) return;
  const publishedAt = new Date(note.created).toISOString();
  const value = { $type: "site.standard.document", site, path: note.url, title: note.title, publishedAt };
  if (note.description) value.description = note.description;
  if (note.terms.length) value.tags = note.terms;
  if (new Date(note.date) > new Date(publishedAt)) value.updatedAt = new Date(note.date).toISOString();
  return { uri: uri(value.$type, publishedAt, note.url), value };
}

export function records(notes) {
  const all = [{ uri: site, value: publication }, ...notes.map(documentRecord).filter(Boolean)];
  if (new Set(all.map(r => r.uri)).size !== all.length) throw Error("Duplicate Standard.site record key");
  return all;
}
