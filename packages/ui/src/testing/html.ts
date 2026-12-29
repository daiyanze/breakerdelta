export const unmarked = (html: string) => html.replace(/<!--(\[!?|\])-->/g, "");
