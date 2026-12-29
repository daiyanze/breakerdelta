/**
 * The data page's rows (owner, 2026-12-27), from the read contracts as they
 * are: a period's report lists its waves with their peak, the day of it,
 * their category, sources and echoes. Several reports are joined, a wave
 * kept once, from the report that saw it stand tallest. Pure: reports in,
 * rows out.
 */
import type { Report, ReportWave } from "@bd/contracts";
import type { DataDeskRow as DeskRow } from "@bd/ui/patterns";

export interface DeskRowsOptions {
  /** The wave's headline in the page's language, and that text's own language. */
  title: (wave: ReportWave) => { text: string; lang: string };
  href: (wave: ReportWave) => string;
  /** The calendar day of an instant in the site's time zone, as "2026-11-19". */
  day: (instant: string) => string;
}

/** The waves of the reports, each once, the tallest first. */
export function deskRows(reports: readonly (Report | null)[], opts: DeskRowsOptions): DeskRow[] {
  const bySlug = new Map<string, DeskRow>();
  for (const report of reports) {
    for (const wave of report?.waves ?? []) {
      const seen = bySlug.get(wave.slug);
      if (seen !== undefined && seen.peak >= wave.peak) {
        // A wave that formed in an earlier period formed in the span.
        if (wave.formed) seen.formed = true;
        continue;
      }
      const title = opts.title(wave);
      bySlug.set(wave.slug, {
        slug: wave.slug,
        title: title.text,
        lang: title.lang,
        href: opts.href(wave),
        category: wave.category,
        peak: wave.peak,
        day: opts.day(wave.peakAt),
        sources: wave.sourceCount,
        echoes: wave.echoCount,
        formed: wave.formed || seen?.formed === true,
      });
    }
  }
  return [...bySlug.values()].sort(
    (a, b) => b.peak - a.peak || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0),
  );
}
