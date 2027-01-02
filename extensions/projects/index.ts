import { folder } from "../../vault.ts";
import { split } from "../../garden.js";

export default folder({ id: "projects", label: "Projects", singular: "Project",
  describe: d => ({ terms: [d.organization, ...split(d.tools)], thumbnail: d.image }) });
