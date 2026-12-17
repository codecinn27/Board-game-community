import { fetchAll } from "@/lib/games/fetch-all";
import { batchKeyFailure, methodNotAllowed } from "@/lib/games/batch-key";
import {
  buildDetails,
  parseDetailsQuery,
  type DetailsRow,
} from "@/lib/games/details-export";
import { createAdminClient } from "@/lib/supabase/admin";

const NO_STORE = { "Cache-Control": "no-store" };

const COLUMNS =
  "id, name, name_zh, description, description_zh, players_min, players_max, play_time_min, play_time_max, cover_path, reviewed_at, source_provider, source_id, bgg_id, bgg_rank, game_feels(feels(slug, position)), game_themes(themes(slug, position)), game_mechanics(mechanics(slug, position))";

/**
 * `GET /api/v1/games/details` (spec 0023, AC-17): every game's current details for
 * the ChatGPT prompt. `?ids=12,15` picks games, `?missing=true` keeps only games
 * with a gap. Same key as the batch routes, never cached.
 */
export async function GET(request: Request): Promise<Response> {
  const refused = batchKeyFailure(request);
  if (refused) return refused;

  const query = parseDetailsQuery(new URL(request.url).searchParams);
  if (!query.ok) {
    return Response.json(
      { error: "invalid_request", message: query.message },
      { status: 400, headers: NO_STORE },
    );
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await fetchAll((from, to) => {
      let read = admin.from("games").select(COLUMNS).order("id");
      if (query.ids !== null) read = read.in("id", query.ids);
      return read.range(from, to);
    });
    if (error) {
      console.error(
        `[batch-update] route=/api/v1/games/details failed code=${error.code}`,
      );
      return Response.json(
        { error: "server_error" },
        { status: 500, headers: NO_STORE },
      );
    }
    const games = buildDetails(data as unknown as DetailsRow[], query.missing);
    return Response.json({ games }, { headers: NO_STORE });
  } catch {
    console.error(
      "[batch-update] route=/api/v1/games/details failed code=throw",
    );
    return Response.json(
      { error: "server_error" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export function OPTIONS(): Response {
  return methodNotAllowed("GET");
}
