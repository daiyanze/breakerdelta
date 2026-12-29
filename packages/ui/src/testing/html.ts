/** The HTML without the comments that mark an island's live parts, for a test that reads it as the reader does. */
export const unmarked = (html: string) => html.replace(/<!--(\[!?|\])-->/g, "");
