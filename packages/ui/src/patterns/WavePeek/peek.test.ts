import { describe, expect, test } from "bun:test";
import { type PeekTopic, peekHours, topicOf } from "./peek.ts";

const at = (hour: number, minute = 0) =>
  new Date(Date.UTC(2026, 10, 19, hour, minute)).toISOString();
const echo = (id: string, seen: string, url = `https://${id}.example/story`) => ({
  id,
  groupName: `Source ${id}`,
  url,
  title: { text: `Title ${id}`, lang: "en" },
  firstSeenAt: seen,
});

const topic: PeekTopic = {
  history: { points: [1, 2, 3, 4].map((h) => ({ at: at(h), height: h * 10 })) },
  clippings: [echo("a", at(1, 3)), echo("b", at(3, 2)), echo("c", at(3, 5)), echo("d", at(4, 1))],
};

const ids = (hours: ReturnType<typeof peekHours>) => hours.map((h) => h.echoes.map((e) => e.id));

describe("what a small chart tells", () => {
  test("each run with the echoes collected by its end, the latest first", () => {
    const hours = peekHours(topic, 3, Date.parse(at(4)));
    expect(hours.map((h) => h.at)).toEqual([2, 3, 4].map((h) => Date.parse(at(h))));
    expect(ids(hours)).toEqual([["a"], ["c", "b", "a"], ["d", "c", "b", "a"]]);
    expect(hours[0]?.echoes[0]).toEqual({
      id: "a",
      href: "https://a.example/story",
      title: "Title a",
      lang: "en",
      source: "Source a",
    });
  });

  test("a run after the page's edition is not told, nor its echoes", () => {
    expect(ids(peekHours(topic, 2, Date.parse(at(3))))).toEqual([["a"], ["c", "b", "a"]]);
  });

  test("a topic with fewer runs than the chart gives those it has", () => {
    expect(peekHours(topic, 24, Date.parse(at(4)))).toHaveLength(4);
  });

  test("an address that is not a web page's is left out", () => {
    const odd = { ...topic, clippings: [echo("x", at(1), "javascript:alert(1)")] };
    expect(ids(peekHours(odd, 1, Date.parse(at(4))))).toEqual([[]]);
  });

  test("only a topic's own answer is read", () => {
    expect(topicOf({ kind: "topic", topic })).toBe(topic);
    for (const none of [null, "x", {}, { kind: "merged", topic }, { kind: "topic" }]) {
      expect(topicOf(none)).toBeNull();
    }
  });
});
