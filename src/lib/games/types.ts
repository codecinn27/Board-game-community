import { type Tables } from "@/lib/supabase/database.types";

type GameStatsRow = Tables<"game_stats">;
type Present<K extends keyof GameStatsRow> = {
  [P in K]: NonNullable<GameStatsRow[P]>;
};

/** A game as the shelf and home read it from `game_stats`. */
export type ShelfGame = Present<"id" | "name" | "created_at" | "rating_count"> &
  Pick<
    GameStatsRow,
    | "added_by"
    | "cover_path"
    | "cover_tint"
    | "avg_recommendation"
    | "bgg_rank"
    | "players_min"
    | "players_max"
    | "play_time_min"
    | "play_time_max"
  >;

/** A shelf game plus its description (spec 0008). */
export type GameRow = ShelfGame & Pick<Tables<"games">, "description">;

export type ProfileRow = Pick<Tables<"profiles">, "id" | "display_name">;
export type OwnerRow = Pick<
  Tables<"game_owners">,
  "game_id" | "member_id" | "created_at"
>;

/** A saved feel, theme, or mechanic as the sheet shows it (spec 0014, AC-13). */
export type SheetChoice = {
  id: number;
  slug: string;
  nameEn: string;
  nameZh: string;
};

export type GameChoices = {
  feels: SheetChoice[];
  themes: SheetChoice[];
  mechanics: SheetChoice[];
};

/** One row of a category list, as the shelf search reads it (spec 0021). */
export type SearchChoice = {
  id: number;
  slug: string;
  name_en: string;
  name_zh: string;
  position: number;
};

export type SearchRow = Pick<Tables<"games">, "id" | "name" | "name_zh"> & {
  feels: SearchChoice[];
  themes: SearchChoice[];
  mechanics: SearchChoice[];
};
