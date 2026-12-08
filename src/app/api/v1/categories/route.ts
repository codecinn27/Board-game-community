import { batchKeyFailure, methodNotAllowed } from "@/lib/games/batch-key";
import { createAdminClient } from "@/lib/supabase/admin";

const NO_STORE = { "Cache-Control": "no-store" };

type Choice = {
  slug: string;
  name_en: string;
  name_zh: string;
  description_en?: string | null;
};

const entry = (row: Choice) => ({
  slug: row.slug,
  name_en: row.name_en,
  name_zh: row.name_zh,
  description_en: row.description_en ?? null,
});

/**
 * `GET /api/v1/categories` (spec 0020, AC-15): the three lists in position order,
 * for the n8n AI prompt. Same key as the batch route, never cached.
 */
export async function GET(request: Request): Promise<Response> {
  const refused = batchKeyFailure(request);
  if (refused) return refused;

  try {
    const admin = createAdminClient();
    const [feels, themes, mechanics] = await Promise.all([
      admin.from("feels").select("slug, name_en, name_zh").order("position"),
      admin.from("themes").select("slug, name_en, name_zh").order("position"),
      admin
        .from("mechanics")
        .select("slug, name_en, name_zh, description_en")
        .order("position"),
    ]);
    const failed = feels.error ?? themes.error ?? mechanics.error;
    if (failed) {
      console.error(
        `[batch-add] route=/api/v1/categories failed code=${failed.code}`,
      );
      return Response.json(
        { error: "server_error" },
        { status: 500, headers: NO_STORE },
      );
    }
    return Response.json(
      {
        feels: (feels.data ?? []).map(entry),
        themes: (themes.data ?? []).map(entry),
        mechanics: (mechanics.data ?? []).map(entry),
      },
      { headers: NO_STORE },
    );
  } catch {
    console.error("[batch-add] route=/api/v1/categories failed code=throw");
    return Response.json(
      { error: "server_error" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export function OPTIONS(): Response {
  return methodNotAllowed("GET");
}
