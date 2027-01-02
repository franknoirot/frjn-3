import { folder } from "../../vault.ts";

export default folder({ id: "now", label: "Now", excerpt: true,
  describe: (_, slug) => ({ created: slug }) });
