import { describe, expect, test } from "bun:test";
import type { SubscribeRequest, SubscribeResult } from "../../../packages/ports/src/index.ts";
import type { SubscribeBinding } from "../src/cloudflare/subscribe.ts";
import type { SubscribeAsk } from "../src/core/subscribe.ts";

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const askIsRequest: Same<
  SubscribeAsk,
  Omit<SubscribeRequest, "lang"> & { lang: SubscribeAsk["lang"] }
> = true;
const askFitsRequest: SubscribeAsk extends SubscribeRequest ? true : false = true;
const resultFits: Awaited<ReturnType<SubscribeBinding["subscribe"]>> extends SubscribeResult
  ? true
  : false = true;
const resultCovers: SubscribeResult extends Awaited<ReturnType<SubscribeBinding["subscribe"]>>
  ? true
  : false = true;

describe("the landing page's form and the Subscriptions port (issue 487)", () => {
  test("the types agree (checked when this file typechecks)", () => {
    expect([askIsRequest, askFitsRequest, resultFits, resultCovers]).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });
});
