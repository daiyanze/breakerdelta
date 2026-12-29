import { buildClient, type ClientFile } from "@bd/ui/build";

const TYPES: Readonly<Record<string, ClientFile["type"]>> = {
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
};

const compiled = () => Bun.embeddedFiles.length > 0;

async function embedded(): Promise<ClientFile[]> {
  const out: ClientFile[] = [];
  for (const blob of Bun.embeddedFiles) {
    const name = (blob as Blob & { name: string }).name;
    const type = TYPES[name.split(".").pop() ?? ""];
    if (!name.startsWith("client/") || type === undefined) continue;
    out.push({ path: name.slice(7), type, body: new Uint8Array(await blob.arrayBuffer()) });
  }
  return out;
}

interface Served {
  file: ClientFile;
  etag: string;
}

export interface ClientServer {
  serve(request: Request): Promise<Response> | null;
}

export function clientServer(
  load: () => Promise<readonly ClientFile[]> = compiled() ? embedded : buildClient,
): ClientServer {
  const files = load().then(
    (list) =>
      new Map<string, Served>(
        list.map((file) => [
          file.path,
          { file, etag: `"${Bun.hash(file.body).toString(36)}"` } satisfies Served,
        ]),
      ),
  );
  return {
    serve(request) {
      const { pathname } = new URL(request.url);
      if (!pathname.startsWith("/client/")) return null;
      return files.then((map) => {
        const served = map.get(pathname.slice(8));
        if (served === undefined) return new Response("not found", { status: 404 });
        const headers = {
          "content-type": served.file.type,
          "cache-control": "no-cache",
          etag: served.etag,
        };
        if (request.headers.get("if-none-match") === served.etag) {
          return new Response(null, { status: 304, headers });
        }
        return new Response(served.file.body, { headers });
      });
    },
  };
}
