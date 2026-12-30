import { LanguageSchema } from "@bd/contracts";
import type { SubscriptionResult, Subscriptions } from "@bd/ports";
import type { Connection } from "./desk/serve.ts";
import { pathIn } from "./languages.ts";
import {
  CONFIRM_AGAIN_PATH,
  CONFIRM_PATH,
  confirmedPage,
  DAILY_PATH,
  expiredPage,
  FOLLOW_PATH,
  followPage,
  noTokenPage,
  sentPage,
  unsubscribedPage,
  WEEKLY_PATH,
} from "./pages/confirm.tsx";
import type { FooterAnswer } from "./pages/footer.tsx";
import { frontPage } from "./pages/front.tsx";
import {
  SUBSCRIPTION_PATH,
  SUBSCRIPTION_UNDO_PATH,
  subscriptionPage,
} from "./pages/subscription.tsx";
import { type RouteContext, type RouteResult, respond } from "./routes.ts";
import { translator } from "./strings/index.ts";

export const SUBSCRIBE_PATH = "/subscribe";
export const UNSUBSCRIBE_PATH = "/unsubscribe";

const PATHS: ReadonlySet<string> = new Set([
  SUBSCRIBE_PATH,
  CONFIRM_PATH,
  CONFIRM_AGAIN_PATH,
  WEEKLY_PATH,
  DAILY_PATH,
  FOLLOW_PATH,
  SUBSCRIPTION_PATH,
  SUBSCRIPTION_UNDO_PATH,
  UNSUBSCRIBE_PATH,
]);

export const isSubscriptionPath = (path: string): boolean => PATHS.has(path);

const HEADERS = { "x-robots-tag": "noindex", "cache-control": "private, no-store" } as const;

function withHeaders(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [name, value] of Object.entries(HEADERS)) headers.set(name, value);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

const field = (form: FormData | null, name: string): string => {
  const value = form?.get(name);
  return typeof value === "string" ? value : "";
};

const values = (form: FormData | null, name: string): string[] =>
  (form?.getAll(name) ?? []).filter((v): v is string => typeof v === "string");

function clientOf(request: Request, connection: Connection): string {
  return connection.address ?? request.headers.get("cf-connecting-ip") ?? "unknown";
}

export interface SubscriptionRequest {
  ctx: RouteContext;
  path: string;
  subscriptions: Subscriptions | null;
  connection: Connection;
  missing: () => Promise<Response>;
}

export async function serveSubscription(req: SubscriptionRequest): Promise<Response> {
  return withHeaders(await route(req));
}

async function route({
  ctx,
  path,
  subscriptions,
  connection,
  missing,
}: SubscriptionRequest): Promise<Response> {
  const { request, url } = ctx;
  const method = request.method;
  const posting = method === "POST";
  if (!posting && method !== "GET") return missing();
  const origin = request.headers.get("origin");
  if (posting && path !== UNSUBSCRIBE_PATH && origin !== null && origin !== url.origin) {
    return new Response("refused: a form of another site\n", {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  const form = posting ? await request.formData().catch(() => null) : null;

  if (path === SUBSCRIBE_PATH) {
    if (!posting) return missing();
    return answerForm(ctx, form, subscriptions, clientOf(request, connection));
  }

  const token =
    (posting ? field(form, "token") : "") ||
    (!posting || path === UNSUBSCRIBE_PATH ? (url.searchParams.get("token") ?? "") : "");
  if (token === "" && !posting && path === UNSUBSCRIBE_PATH) {
    return respond({ ...(await noTokenPage(ctx)), status: 404 });
  }
  if (subscriptions === null || token === "") return missing();

  const page = async (result: SubscriptionResult): Promise<Response> => {
    if (result.kind === "invalid") return missing();
    if (result.kind === "unsubscribed") {
      return respond(await unsubscribedPage(ctx, result.subscriber));
    }
    const s = result.subscriber;
    const language = LanguageSchema.safeParse(s.language);
    return respond(
      await subscriptionPage(ctx, {
        address: s.address,
        edition: s.edition,
        reports: s.reports,
        next: s.next,
        time: s.time,
        weeklyDay: s.weeklyDay,
        follows: s.follows,
        categories: s.categories,
        language: language.success ? language.data : ctx.lang,
        token: s.token,
      }),
    );
  };

  switch (path) {
    case CONFIRM_PATH: {
      if (posting) return missing();
      const result = await subscriptions.confirm(token);
      if (result.kind === "confirmed") {
        return respond(
          await confirmedPage(ctx, {
            address: result.subscriber.address,
            first: result.first,
            token: result.subscriber.token,
          }),
        );
      }
      if (result.kind === "already") {
        return respond(await confirmedPage(ctx, { address: result.address, first: result.first }));
      }
      if (result.kind === "expired") {
        return respond(await expiredPage(ctx, { token: result.token, address: result.address }));
      }
      return missing();
    }
    case CONFIRM_AGAIN_PATH: {
      if (!posting) return missing();
      const result = await subscriptions.confirmAgain(token);
      if (result.kind === "sent") return respond(await sentPage(ctx, { address: result.address }));
      return missing();
    }
    case WEEKLY_PATH:
      return page(await subscriptions.weekly(token, posting ? "button" : "link"));
    case DAILY_PATH:
      return page(await subscriptions.daily(token, posting ? "button" : "link"));
    case FOLLOW_PATH: {
      const slug = posting ? field(form, "topic") : (url.searchParams.get("topic") ?? "");
      if (slug === "") return missing();
      if (posting) return page(await subscriptions.follow(token, slug));
      const reader = await subscriptions.view(token);
      if (reader.kind !== "prefs") return page(reader);
      let found = await ctx.queries.topic(slug);
      if (found?.kind === "redirect") found = await ctx.queries.topic(found.to);
      if (found?.kind !== "topic") return missing();
      const topic = found.topic;
      const title =
        topic.headlines.find((h) => h.lang === ctx.lang)?.text ?? topic.sourceHeadline.text;
      return respond(
        await followPage(ctx, { token: reader.subscriber.token, slug: topic.slug, title }),
      );
    }
    case SUBSCRIPTION_PATH:
      if (!posting) return page(await subscriptions.view(token));
      return page(
        await subscriptions.save(token, {
          edition: field(form, "edition"),
          language: field(form, "language"),
          ...(form?.has("reports-form") ? { reports: values(form, "reports") } : {}),
          ...(form?.has("follows-form")
            ? {
                follows: {
                  categories: values(form, "follow-category"),
                  topics: values(form, "follow-topic"),
                },
              }
            : {}),
        }),
      );
    case SUBSCRIPTION_UNDO_PATH:
      if (!posting) return missing();
      return page(await subscriptions.undo(token));
    case UNSUBSCRIBE_PATH:
      return page(await subscriptions.unsubscribe(token));
    default:
      return missing();
  }
}

async function answerForm(
  ctx: RouteContext,
  form: FormData | null,
  subscriptions: Subscriptions | null,
  client: string,
): Promise<Response> {
  const t = translator(ctx.lang);
  const email = field(form, "email");
  const since = Number.parseInt(field(form, "since"), 10);
  const result =
    subscriptions === null
      ? null
      : await subscriptions.subscribe({
          email,
          lang: ctx.lang,
          client,
          trap: field(form, "website"),
          since: Number.isFinite(since) ? since : null,
          ...(form?.has("reports-form") ? { reports: values(form, "reports") } : {}),
        });
  const meta = await ctx.queries.siteMeta();
  const front = pathIn("/", ctx.lang, meta);
  const kept = form?.has("reports-form") ? { reports: values(form, "reports") } : {};
  let answer: FooterAnswer;
  let status: number;
  if (result?.kind === "sent") {
    answer = {
      value: email.trim(),
      answer: {
        kind: "sent",
        title: t("footer.sent.title"),
        text: t("footer.sent.text", {
          address: email.trim(),
          hours: String(meta.pendingDeleteHours),
        }),
        again: { href: front, text: t("footer.again") },
      },
    };
    status = 200;
  } else if (result?.kind === "invalid") {
    answer = { value: email, answer: { kind: "invalid" }, ...kept };
    status = 400;
  } else {
    answer = {
      value: email,
      answer: { kind: "failed", text: t("footer.failed"), retry: t("footer.retry") },
      ...kept,
    };
    status = result === null ? 503 : 429;
  }
  const url = new URL(front, ctx.url);
  const page: RouteResult = await frontPage({
    ...ctx,
    url,
    request: new Request(url),
    params: {},
    answer,
  });
  return respond(page instanceof Response ? page : { ...page, status });
}
