import { batchKeyFailure, methodNotAllowed } from "@/lib/games/batch-key";
import { contentLengthTooLarge } from "@/lib/games/batch";
import { parseUpdateRequest } from "@/lib/games/batch-update";
import { updateGamesBatch } from "@/lib/games/batch-update-run";
import { revalidateGamesFromRoute } from "@/lib/games/cache";
import { createAdminClient } from "@/lib/supabase/admin";

// Batch update for Postman (spec 0023). Up to 10 games, one by one, a few seconds.
export const maxDuration = 60;

const TAG = "[batch-update]";

/**
 * `POST /api/v1/games/batch-update`. Checks run in the order 503, 401, 413, 400;
 * once they pass the answer is 200 with a result per game, even if every game failed.
 */
export async function POST(request: Request): Promise<Response> {
  const started = Date.now();
  const refused = batchKeyFailure(request);
  if (refused) return refused;

  if (contentLengthTooLarge(request.headers.get("content-length"))) {
    return Response.json({ error: "payload_too_large" }, { status: 413 });
  }
  const parsed = parseUpdateRequest(await request.text());
  if (!parsed.ok) {
    if (parsed.status === 413) {
      return Response.json({ error: parsed.error }, { status: 413 });
    }
    return Response.json(
      { error: parsed.error, message: parsed.message },
      { status: 400 },
    );
  }

  const { request: batch } = parsed;
  try {
    const run = await updateGamesBatch(createAdminClient(), batch);
    if (run.changed && !batch.dryRun) revalidateGamesFromRoute();
    const { summary } = run.response;
    // One line per request: never the key, base64, or game text.
    console.info(
      `${TAG} route=/api/v1/games/batch-update dry_run=${batch.dryRun} games=${batch.games.length} updated=${summary.updated} unchanged=${summary.unchanged} failed=${summary.failed} ms=${Date.now() - started}`,
    );
    return Response.json(run.response);
  } catch (error) {
    console.error(
      `${TAG} route=/api/v1/games/batch-update failed ${error instanceof Error ? error.message : "unknown"} ms=${Date.now() - started}`,
    );
    return Response.json({ error: "server_error" }, { status: 500 });
  }
}

export function OPTIONS(): Response {
  return methodNotAllowed("POST");
}
