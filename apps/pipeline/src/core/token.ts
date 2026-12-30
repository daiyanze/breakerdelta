async function digest(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

export async function sameSecret(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export async function bearerMatches(request: Request, token: string | null): Promise<boolean> {
  if (token === null || token === "") return false;
  const header = request.headers.get("authorization");
  if (header === null) return false;
  return sameSecret(header, `Bearer ${token}`);
}
