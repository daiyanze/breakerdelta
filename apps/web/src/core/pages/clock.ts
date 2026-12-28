/** An instant's local clock time in `timeZone`: `HH:MM` and the hour of the day as a number. */
export function localClock(instant: string, timeZone: string): { at: string; hour: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(instant));
  const part = (type: "hour" | "minute") => parts.find((p) => p.type === type)?.value ?? "00";
  const at = `${part("hour")}:${part("minute")}`;
  return { at, hour: Number(part("hour")) + Number(part("minute")) / 60 };
}
