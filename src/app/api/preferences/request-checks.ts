/**
 * Browsers always send Origin with PUT and DELETE. Refusing other origins stops
 * another website from changing data with the user's cookie.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  // Behind a proxy the request's own address can differ from the public one.
  return origin === new URL(request.url).origin || origin === toOrigin(process.env.APP_URL);
}

function toOrigin(url: string | undefined): string | null {
  return url && URL.canParse(url) ? new URL(url).origin : null;
}

/** Reads the body, but gives up and returns null once it is over the limit. */
export async function readLimitedText(request: Request, maxBytes: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}
