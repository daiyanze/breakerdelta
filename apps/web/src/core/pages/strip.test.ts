import { expect, test } from "bun:test";
import { datelineOf } from "./strip.tsx";

const META = { timeZone: "UTC" };
const AT = "2099-12-31T14:00:00Z";

test("the dateline says the edition's number, between the name and the time", () => {
  const line = datelineOf("zh", META, { startsAt: AT, label: "14:00", issue: 13 });
  expect(line?.edition).toEndWith("第 13 期 14:00 版");
  expect(datelineOf("en", META, { startsAt: AT, label: "14:00", issue: 13 })?.edition).toBe(
    "No. 13 14:00 edition",
  );
});

test("an edition with no number has none in its dateline", () => {
  const plain = datelineOf("en", META, { startsAt: AT, label: "14:00" })?.edition;
  expect(plain).toBe("14:00 edition");
  expect(datelineOf("en", META, { startsAt: AT, label: "14:00", issue: null })?.edition).toBe(
    plain,
  );
});
