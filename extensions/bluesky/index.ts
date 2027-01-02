import { contribute, factory } from "@kittycad/plankton";
import { escapeHtml } from "markdown-it/lib/common/utils.mjs";
import { transforms } from "../../markdown.ts";
import { bluesky } from "../../bluesky.js";
import feed from "../../feed.js";

export const embeds = factory({
  create() {
    const transform = bluesky(escapeHtml);
    return { items: [contribute(transforms, () => transform)] };
  },
});

export default [feed, embeds];
