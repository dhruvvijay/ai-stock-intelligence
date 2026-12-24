"use client";
import { useState, useEffect } from "react";
import type { Headline } from "@/lib/feeds";
import { fetchJSON } from "@/lib/api";
type Feed = {
  items: Headline[];
  partial: boolean;
  stale: boolean;
  fetched: string;
};
type Saved = { id: string; payload: Headline };
export default function Headlines() {
  const [feed, set] = useState<Feed>(),
    [error, tell] = useState(""),
    [q, filter] = useState(""),
    [saved, store] = useState<Saved[]>([]),
    [only, toggle] = useState(false),
    [limit, more] = useState(5);
  async function refresh() {
    store(await fetchJSON<Saved[]>("/api/saved?kind=headline"));
  }
  useEffect(() => {
    refresh().catch((e) => tell(e.message));
    fetchJSON<Feed>("/api/research?news")
      .then(set)
      .catch((e) => tell(e.message));
  }, []);
  async function save(row: Headline, id?: string) {
    try {
      if (id) await fetchJSON("/api/saved?id=" + id, { method: "DELETE" });
      else
        await fetchJSON("/api/saved", {
          method: "POST",
          body: JSON.stringify({
            kind: "headline",
            label: row.title.slice(0, 85),
            payload: row,
          }),
        });
      await refresh();
    } catch (e) {
      tell((e as Error).message);
    }
  }
  const rows = (only ? saved.map((s) => s.payload) : feed?.items || []).filter(
    (r) =>
      typeof r.title === "string" &&
      typeof r.link === "string" &&
      /^https:\/\/(www\.business-standard\.com|economictimes\.indiatimes\.com)\//.test(
        r.link,
      ) &&
      (r.title + " " + r.source + " " + r.tone)
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <>
      <section className="card-static p-5 text-sm space-y-4">
        <div className="flex justify-between">
          <strong>Publisher headlines</strong>
          <button className="text-accent" onClick={() => toggle(!only)}>
            {only ? "All headlines" : "Saved (" + saved.length + ")"}
          </button>
        </div>
        {feed && (
          <p className="text-xs text-text-secondary">
            {feed.partial ? "Partial coverage · " : ""}
            {feed.stale ? "Stale cache" : "Fetched"}{" "}
            {new Date(feed.fetched).toLocaleString("en-IN")} · Tone by keyword
          </p>
        )}
        <input
          className="account-field"
          value={q}
          onChange={(e) => filter(e.target.value)}
          placeholder="Filter by title, publisher or tone"
        />
        {error && <p>{error}</p>}
        {rows.slice(0, limit).map((r, i) => {
          const id = saved.find((s) => s.payload.link === r.link)?.id;
          return (
            <article key={i} className="border-t border-border pt-3">
              <a
                target="_blank"
                rel="noreferrer"
                href={r.link}
                className="font-semibold hover:text-accent"
              >
                {r.title} ↗
              </a>
              <div className="text-xs mt-2 text-text-secondary flex gap-2 flex-wrap">
                {r.source} · {new Date(r.date).toLocaleString("en-IN")} ·{" "}
                {r.tone}
                <button
                  className="text-accent ml-auto"
                  onClick={() => save(r, id)}
                >
                  {id ? "Unsave" : "Save"}
                </button>
              </div>
            </article>
          );
        })}
        {!rows.length && (
          <p>{feed || only ? "No results" : !error ? "Loading feeds…" : ""}</p>
        )}
        {rows.length > limit && (
          <button onClick={() => more(limit + 10)} className="text-accent">
            Show more
          </button>
        )}
      </section>
      <h2 className="font-semibold">Practice news and sample sentiment</h2>
    </>
  );
}
