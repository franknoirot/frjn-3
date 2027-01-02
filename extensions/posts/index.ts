import { folder } from "../../vault.ts";

export default folder({ id: "posts", label: "Posts", singular: "Post", excerpt: true,
  describe: d => ({ terms: [d.category], thumbnail: d.coverImg }) });
