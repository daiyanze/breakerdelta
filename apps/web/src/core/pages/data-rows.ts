import type { Report, ReportWave } from "@bd/contracts";
import type { DataDeskRow as DeskRow } from "@bd/ui/patterns";

export interface DeskRowsOptions {
  title: (wave: ReportWave) => { text: string; lang: string };
  href: (wave: ReportWave) => string;
  day: (instant: string) => string;
}

export function deskRows(reports: readonly (Report | null)[], opts: DeskRowsOptions): DeskRow[] {
  const bySlug = new Map<string, DeskRow>();
  for (const report of reports) {
    for (const wave of report?.waves ?? []) {
      const seen = bySlug.get(wave.slug);
      if (seen !== undefined && seen.peak >= wave.peak) {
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
