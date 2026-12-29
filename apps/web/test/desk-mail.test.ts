import { describe, expect, test } from "bun:test";
import { parseDraft, readDraft } from "../src/core/desk/mail.ts";

describe("the composer's draft (#156)", () => {
  test("the form's fields make one draft with every language", () => {
    const form = new FormData();
    form.set("template", "notice");
    form.set("to", "weekly");
    form.set("subject", "Down tonight");
    form.set("v.en.headline", "Down");
    form.set("v.ja.message", "停止します");
    form.set("v.xx.message", "dropped");
    form.set("v.en.bad-name", "dropped");
    expect(readDraft(form)).toEqual({
      template: "notice",
      to: "weekly",
      subject: "Down tonight",
      versions: { en: { headline: "Down" }, ja: { message: "停止します" } },
    });
  });

  test("an audience the desk does not offer is everyone who confirmed", () => {
    const form = new FormData();
    form.set("to", "everyone-ever");
    expect(readDraft(form).to).toBe("all");
  });

  test("the preview's query keeps only a draft's shape", () => {
    expect(parseDraft("not json")).toEqual({ template: "", to: "all", subject: "", versions: {} });
    expect(
      parseDraft(
        JSON.stringify({
          template: "letter",
          to: "morning",
          subject: 7,
          versions: { en: { message: "Hi", greeting: 3 }, de: { message: "Hallo" } },
        }),
      ),
    ).toEqual({
      template: "letter",
      to: "morning",
      subject: "",
      versions: { en: { message: "Hi" } },
    });
  });
});
