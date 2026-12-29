import { createDocs, type Docs } from "../core/docs.ts";

let docs: Docs | undefined;

export default {
  fetch(request: Request): Promise<Response> {
    docs ??= createDocs();
    return docs.fetch(request);
  },
} satisfies ExportedHandler;
