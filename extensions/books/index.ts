import { folder } from "../../vault.ts";

export default folder({ id: "books", label: "Books", singular: "Book",
  describe: d => ({ terms: [d.author, d.editor, d.category], author: d.author || d.editor,
    year: d.firstPublished || d.publishDate, thumbnail: d.coverImg }) });
