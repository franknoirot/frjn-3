import { createHash } from "node:crypto";

import { did, origin } from "../../identity.js";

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
  $type: "site.standard.publication", url: origin,
  // Reuse the existing app.bsky.actor.profile avatar blob in this repository.
  icon: {
    $type: "blob", mimeType: "image/jpeg", size: 248109,
    ref: { $link: "bafkreifzfvxg3oewmbaargu74jxzit6tcmqpmt344rp5jm7gr3dzldbhdq" },
  },
  name: "Frank Noirot", description: "Writings from Brooklyn, a digital garden.",
};
export const site = uri(publication.$type, "2027-01-01", publication.url);

// Day-only vault dates would display as yesterday in the Americas at midnight UTC.
// Keep midnight for the original record keys, independent of display time.
function timestamp(date) {
  const iso = new Date(date).toISOString();
  return typeof date === "string" && date.includes("T") ? iso : iso.replace("T00:", "T12:");
}

export const publishes = note => note.kind === "posts" || note.kind === "now";

export function documentRecord(note) {
  if (!publishes(note)) return;
  const publishedAt = timestamp(note.created);
  const value = { $type: "site.standard.document", site, path: note.url, title: note.title, publishedAt, textContent: note.textContent };
  if (note.description) value.description = note.description;
  if (note.terms.length) value.tags = note.terms;
  if (note.date && timestamp(note.date) > publishedAt) value.updatedAt = timestamp(note.date);
  return { uri: uri(value.$type, note.created, note.url), value };
}

export function records(notes) {
  const all = [{ uri: site, value: publication }, ...notes.map(documentRecord).filter(Boolean)];
  if (new Set(all.map(r => r.uri)).size !== all.length) throw Error("Duplicate Standard.site record key");
  return all;
}
