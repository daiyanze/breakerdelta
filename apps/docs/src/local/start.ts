import { startDocs } from "./server.ts";

const docs = startDocs({ port: Number(process.env.BD_DOCS_PORT ?? 8791) });
console.log(`[docs] ${docs.url}`);
