import { BEATS, liveBeats, withOrigins } from "../core/beats.ts";
import { startLanding } from "./server.ts";

const env = process.env;
const landing = startLanding({
  port: Number(env.BD_LANDING_PORT ?? 8790),
  beats: localBeats(),
});
console.log(`[landing] ${landing.url}`);

function localBeats() {
  const [first] = liveBeats(BEATS);
  if (first === undefined) throw new Error("no live beat");
  const origin = env.BD_BEAT_ORIGIN ?? `http://localhost:${Number(env.BD_WEB_PORT ?? 8788)}`;
  return withOrigins(BEATS, { [first.slug]: origin });
}
