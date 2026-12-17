// The API answers at most 1,000 rows per request (Supabase "max rows"), with no
// error when it cuts a list short. Every read of a whole table goes through here.

export const FETCH_PAGE_SIZE = 1000;

type Page<T> = PromiseLike<{
  data: T[] | null;
  error: { message: string; code?: string } | null;
}>;

/**
 * Every row of a read, one page at a time. `page` must build a new query on each
 * call and order it by unique columns, so no row is skipped between pages.
 */
export async function fetchAll<T>(
  page: (from: number, to: number) => Page<T>,
): Promise<{ data: T[]; error: { message: string; code?: string } | null }> {
  const rows: T[] = [];
  for (let from = 0; ; from += FETCH_PAGE_SIZE) {
    const { data, error } = await page(from, from + FETCH_PAGE_SIZE - 1);
    if (error) return { data: rows, error };
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < FETCH_PAGE_SIZE) return { data: rows, error };
  }
}
