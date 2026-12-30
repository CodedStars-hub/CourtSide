import { z } from "zod";
import { getSession, isSignedIn } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/storage/db/client";
import { deleteUser, loadPreferences, savePreferences } from "@/lib/storage/db/repository";
import { MAX_REPLACES, REVISION_PATTERN } from "@/lib/storage/revision";
import { preferencesSchema } from "@/lib/storage/schema";
import { ChangedElsewhereError, LOGIN_HEADER } from "@/lib/storage/types";
import { isSameOrigin, readLimitedText } from "./request-checks";

const MAX_BODY_BYTES = 1_000_000;

const revision = z.string().regex(REVISION_PATTERN);
const saveSchema = z.object({
  revision,
  replaces: z.array(revision.nullable()).min(1).max(MAX_REPLACES),
  preferences: preferencesSchema,
});

export async function GET(request: Request) {
  return withUser(request, async (userId) => {
    return reply(200, { ok: true, ...(await loadPreferences(userId)) });
  });
}

export async function PUT(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "wrong-origin");
  return withUser(request, async (userId) => {
    const text = await readLimitedText(request, MAX_BODY_BYTES);
    if (text === null) return fail(413, "too-large");

    const parsed = saveSchema.safeParse(parseJson(text));
    if (!parsed.success) return fail(400, "invalid");

    const { preferences, revision, replaces } = parsed.data;
    try {
      await savePreferences(userId, preferences, revision, replaces);
    } catch (error) {
      if (!(error instanceof ChangedElsewhereError)) throw error;
      return reply(409, { ok: false, error: "changed-elsewhere", ...error.current });
    }
    return reply(200, { ok: true });
  });
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "wrong-origin");
  return withUser(request, async (userId) => {
    await deleteUser(userId);
    return reply(200, { ok: true });
  });
}

/** Runs `handle` for the signed-in user, or explains why it cannot. */
async function withUser(
  request: Request,
  handle: (userId: number) => Promise<Response>,
): Promise<Response> {
  const session = await getSession();
  if (!isSignedIn(session)) return fail(401, "signed-out");
  // The cookie is shared by all tabs. A tab opened for one account must not
  // read or change another account that signed in later.
  const pageLogin = request.headers.get(LOGIN_HEADER)?.toLowerCase();
  if (pageLogin !== session.login.toLowerCase()) return fail(409, "different-account");
  if (!isDatabaseConfigured()) return fail(404, "no-database");
  try {
    return await handle(session.userId);
  } catch {
    // The error itself can contain personal data, so it is not logged.
    console.error("The preferences database request failed");
    return fail(503, "database-down");
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function reply(status: number, body: object): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function fail(status: number, error: string): Response {
  return reply(status, { ok: false, error });
}
