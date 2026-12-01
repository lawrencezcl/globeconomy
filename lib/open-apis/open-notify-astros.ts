import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * Open Notify — people currently in space (keyless).
 */

export type AstrosSnapshot = {
  count: number;
  names: string[];
  source: string;
};

export async function fetchPeopleInSpace(): Promise<AstrosSnapshot | null> {
  const urls = [
    "https://api.open-notify.org/astros.json",
    "http://api.open-notify.org/astros.json",
  ];
  for (const url of urls) {
    try {
      const res = await fetchWithTimeout(url, { timeoutMs: 8_000 });
      if (!res.ok) continue;
      const body = (await res.json()) as {
        number?: number;
        people?: { name?: string; craft?: string }[];
      };
      const names = (body.people ?? [])
        .map((p) => p.name)
        .filter((n): n is string => Boolean(n));
      const count =
        typeof body.number === "number" ? body.number : names.length;
      if (!count) continue;
      return {
        count,
        names: names.slice(0, 12),
        source: "Open Notify astros.json",
      };
    } catch {
      /* try next */
    }
  }
  return null;
}
