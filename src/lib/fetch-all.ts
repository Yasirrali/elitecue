import "server-only";

const PAGE_SIZE = 1000;

/** Supabase returns at most 1,000 rows per request, so read page by page. */
export async function fetchAll<Row>(
  page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: unknown }>,
): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE_SIZE) return rows;
  }
}

const ID_BATCH = 100;

/** Loads rows by ID in batches, so a long list never makes the request too large. */
export async function fetchByIds<Row>(
  ids: (string | null)[],
  load: (ids: string[]) => PromiseLike<{ data: Row[] | null; error: unknown }>,
): Promise<Row[]> {
  const unique = [...new Set(ids.filter((id): id is string => id !== null))];
  const batches = Array.from({ length: Math.ceil(unique.length / ID_BATCH) }, (_, index) =>
    unique.slice(index * ID_BATCH, (index + 1) * ID_BATCH));
  const results = await Promise.all(batches.map((batch) => load(batch)));
  return results.flatMap(({ data, error }) => {
    if (error) throw error;
    return data ?? [];
  });
}
