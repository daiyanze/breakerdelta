/** @jsxImportSource dicranum */
import type { Language } from "@bd/contracts";
import type { DeskDomainCheck, DeskMailPerson, DeskMailSendLine, DeskMailView } from "@bd/ports";
import { DeskField, DeskPart, DeskTable, type DeskTableRow, MailAdd } from "@bd/ui/patterns";
import { Alert, Button, Facts, StatCard } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import type { Translate } from "../strings/index.ts";
import { type DeskNotice, hidden, lines, NoticeLine } from "./desk-form.tsx";
import { dicranumWords } from "./dicranum-words.ts";

export const MAIL_PATH = "/admin/tab/mail";
export const MAIL_EDITION_PATH = "/admin/mail/edition";

export const MAIL_PAGES = {
  mail: "nx",
  delivery: "dl",
  sends: "rs",
  subscribers: "sb",
  people: "ad",
} as const satisfies Record<string, MailBlock>;
export type MailPage = keyof typeof MAIL_PAGES;

export const isMailPage = (s: string): s is MailPage => Object.hasOwn(MAIL_PAGES, s);

export type MailBlock = "nx" | "dl" | "rs" | "sb" | "ad";

export interface MailState {
  notice?: DeskNotice & { block: MailBlock };
  askTest?: boolean;
  domain?: DeskDomainCheck;
  find?: string;
  person?: DeskMailPerson | null;
  askDelete?: string;
  add?: {
    value: { emails: string; edition: string; lang: string; how: string; asked: boolean };
    lists?: { label: string; items: string[] }[];
  };
}

export interface MailPanel {
  view: DeskMailView;
  state: MailState;
}

const count = (n: number) => n.toLocaleString("en-US");

const WEEKDAYS = [
  "mail.d1",
  "mail.d2",
  "mail.d3",
  "mail.d4",
  "mail.d5",
  "mail.d6",
  "mail.d7",
] as const;

const languageName = (t: Translate, lang: string): string =>
  t(lang === "zh" ? "mail.l2" : lang === "ja" ? "mail.l3" : "mail.l1");

function clock(at: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(at);
}

function day(at: number, timeZone: string, lang: Language): string {
  return new Intl.DateTimeFormat(lang === "en" ? "en-US" : lang, {
    timeZone,
    month: "short",
    day: "numeric",
  }).format(at);
}

const stamp = (at: number, timeZone: string, lang: Language) =>
  `${day(at, timeZone, lang)} ${clock(at, timeZone)}`;

function zones(current: string): string[] {
  const all =
    typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return all.includes(current) ? all : [current, ...all];
}

function sendRow(
  t: Translate,
  lang: Language,
  timeZone: string,
  s: DeskMailSendLine,
): DeskTableRow {
  const name =
    s.kind === "morning"
      ? t("mail.em")
      : s.kind === "weekly"
        ? t("mail.ew")
        : s.kind === "monthly"
          ? t("mail.emo")
          : s.kind === "alert"
            ? t("mail.eal")
            : (s.subject ?? s.kind);
  const state =
    s.status === "held"
      ? t("mail.s3")
      : s.status === "sending"
        ? t("mail.sending")
        : s.retrying > 0
          ? t("mail.s2", { n: count(s.retrying) })
          : t("mail.s1");
  return {
    id: s.id,
    cells: {
      name: { value: name },
      at: { value: s.at, text: stamp(s.at, timeZone, lang) },
      to: { value: s.to, text: count(s.to) },
      delivered: { value: s.delivered, text: count(s.delivered) },
      failed: { value: s.failed, text: count(s.failed) },
      bounced: { value: s.bounced, text: count(s.bounced) },
      state: { value: state },
    },
  };
}

function personLine(t: Translate, lang: Language, timeZone: string, p: DeskMailPerson): string {
  const parts = [
    t("mail.personLine", {
      edition: p.edition === "weekly" ? t("mail.ew") : t("mail.em"),
      language: languageName(t, p.lang),
    }),
  ];
  if (p.status === "confirmed") {
    parts.push(
      t("mail.personConfirmed", { date: day(p.confirmedAt ?? p.addedAt, timeZone, lang) }),
    );
  } else if (p.status === "pending") {
    parts.push(t("mail.personPending", { date: day(p.addedAt, timeZone, lang) }));
  } else parts.push(t("mail.personGone"));
  if (p.addedVia === "desk") {
    parts.push(
      t("mail.personAdded", {
        operator: p.addedBy ?? "",
        date: day(p.addedAt, timeZone, lang),
      }),
    );
  }
  parts.push(
    p.lastDelivered === null
      ? t("mail.personNever")
      : t("mail.personDelivered", { date: stamp(p.lastDelivered, timeZone, lang) }),
  );
  parts.push(
    p.stopped
      ? t("mail.personStopped", { n: p.bouncesInARow })
      : p.bouncesInARow > 0
        ? t("mail.personBounces", { n: p.bouncesInARow })
        : t("mail.personNoBounces"),
  );
  return parts.join(" ");
}

export function domainLines(
  t: Translate,
  check: DeskDomainCheck | undefined,
): { text: string; ok: boolean | null }[] {
  if (check === undefined) return [{ text: t("mail.dcNone"), ok: null }];
  if (check.kind === "no_domain") return [{ text: t("mail.dcNoDomain"), ok: false }];
  if (check.kind === "failed") return [{ text: t("mail.dcFailed"), ok: false }];
  return check.lines.map((l) => {
    if (l.ok === true) {
      return {
        text: t(l.record === "spf" ? "mail.spf" : l.record === "dkim" ? "mail.dkim" : "mail.dmarc"),
        ok: true,
      };
    }
    if (l.ok === null) return { text: t("mail.dkimSkip"), ok: null };
    const key =
      l.record === "spf"
        ? "mail.spfFail"
        : l.record === "dkim"
          ? "mail.dkimFail"
          : "mail.dmarcFail";
    const fill = (text: string) =>
      text
        .replace("{service}", `<${t("mail.phService")}>`)
        .replace("{selector}", `<${t("mail.phSelector")}>`)
        .replace("{key}", `<${t("mail.phKey")}>`);
    return { text: t(key, { name: fill(l.name), value: fill(l.add) }), ok: false };
  });
}

interface Block {
  t: Translate;
  lang: Language;
  view: DeskMailView;
  state: MailState;
}

const notice = (state: MailState, block: MailBlock) => (
  <NoticeLine notice={state.notice?.block === block ? state.notice : undefined} />
);

function Next({ t, lang, view, state }: Block): JSX.Element {
  const { next } = view;
  const post = (path: string, label: string) => (
    <form method="post" action={`${MAIL_PATH}/${path}`}>
      <Button type="submit">{label}</Button>
    </form>
  );
  return (
    <DeskPart id="mail-next">
      {notice(state, "nx")}
      <Alert
        {...(next.held ? { tone: "warn" as const } : {})}
        title={t(next.when === "today" ? "mail.nxtToday" : "mail.nxtTomorrow", {
          time: next.time,
        })}
        actions={
          view.available ? (
            <>
              <form method="get" action={MAIL_EDITION_PATH} target="_blank" rel="noopener">
                {hidden({ lang })}
                <Button type="submit">{t("mail.pv")}</Button>
              </form>
              <Button href="/admin/mail?ask=test">{t("mail.ts")}</Button>
              {next.held ? post("release", t("mail.release")) : post("hold", t("mail.hold"))}
            </>
          ) : undefined
        }
      >
        {t("mail.nxs", { n: count(next.recipients), zone: next.timeZone })}
      </Alert>
      {state.askTest === true && view.available ? (
        <form class="form" method="post" action={`${MAIL_PATH}/test-edition`}>
          <DeskField
            id="mail-test-to"
            name="to"
            type="email"
            label={t("mail.testTo")}
            autocomplete="email"
            required
          />
          <div class="form-foot">
            <Button type="submit">{t("mail.testGo")}</Button>
            <Button href="/admin/mail">{t("mail.cancel")}</Button>
          </div>
        </form>
      ) : null}
      <p class="form-hint">{t("mail.nxn")}</p>
    </DeskPart>
  );
}

function Delivery({ t, view, state }: Block): JSX.Element {
  const { delivery } = view;
  const { smtp } = delivery;
  const domain = state.domain;
  return (
    <DeskPart id="mail-delivery">
      {notice(state, "dl")}
      <form class="stack" method="post" action={`${MAIL_PATH}/delivery`}>
        {hidden({ version: delivery.version })}
        <div class="form-row">
          <DeskField
            id="mail-method"
            name="method"
            label={t("mail.sw")}
            value={delivery.method}
            options={[
              { value: "cloudflare", label: t("mail.cf") },
              { value: "smtp", label: t("mail.sw2") },
              { value: "off", label: t("mail.sw3") },
            ]}
          />
        </div>
        <div class="stack" data-when="smtp">
          <Facts
            items={[
              [t("mail.smtpHost"), smtp.host || t("mail.smtpUnset")],
              [t("mail.smtpPort"), smtp.port || t("mail.smtpUnset")],
              [t("mail.smtpUser"), smtp.user || t("mail.smtpUnset")],
              [t("mail.smtpPassword"), t(smtp.passwordSet ? "mail.smtpSet" : "mail.smtpUnset")],
            ]}
          />
          <p class="form-hint">{t("mail.smtpNote")}</p>
        </div>
        <div class="form-row">
          <DeskField
            id="mail-from-name"
            name="fromName"
            label={t("mail.fn")}
            value={delivery.fromName}
          />
          <DeskField
            id="mail-from-address"
            name="fromAddress"
            type="email"
            label={t("mail.fa")}
            value={delivery.fromAddress}
            autocomplete="off"
          />
          <DeskField
            id="mail-reply-to"
            name="replyTo"
            type="email"
            label={t("mail.rp")}
            value={delivery.replyTo}
            autocomplete="off"
          />
        </div>
        <div class="form-row">
          <DeskField
            id="mail-time"
            name="sendTime"
            type="time"
            label={t("mail.da")}
            value={delivery.sendTime}
          />
          <DeskField
            id="mail-weekday"
            name="weeklyDay"
            label={t("mail.wk")}
            value={String(delivery.weeklyDay)}
            options={WEEKDAYS.map((key, i) => ({ value: String((i + 1) % 7), label: t(key) }))}
          />
          <DeskField
            id="mail-zone"
            name="timeZone"
            label={t("mail.tz")}
            value={delivery.timeZone}
            options={zones(delivery.timeZone).map((z) => ({ value: z, label: z }))}
          />
        </div>
        <DeskPart
          id="mail-domain"
          title={t("mail.dc")}
          {...(domain?.kind === "checked" || domain?.kind === "failed"
            ? { note: t("mail.chk", { time: clock(domain.at, delivery.timeZone) }) }
            : {})}
        >
          {domainLines(t, domain).map((l) =>
            l.ok === null ? <p>{l.text}</p> : <Alert tone={l.ok ? "good" : "bad"}>{l.text}</Alert>,
          )}
          <div class="form-foot">
            <Button type="submit" formaction={`${MAIL_PATH}/check`}>
              {t("mail.chka")}
            </Button>
          </div>
        </DeskPart>
        <p class="form-hint">{t("mail.dln")}</p>
        <div class="form-foot">
          <Button type="submit" kind="main">
            {t("mail.sv")}
          </Button>
        </div>
      </form>
    </DeskPart>
  );
}

function Sends({ t, lang, view }: Block): JSX.Element {
  return (
    <DeskPart id="mail-sends">
      <DeskTable
        id="sends"
        label={t("mail.rs")}
        columns={[
          { key: "name", label: t("mail.h1") },
          { key: "at", label: t("mail.h2"), nowrap: true },
          { key: "to", label: t("mail.h3"), align: "end" },
          { key: "delivered", label: t("mail.h4"), align: "end" },
          { key: "failed", label: t("mail.h5"), align: "end" },
          { key: "bounced", label: t("mail.h6"), align: "end" },
          { key: "state", label: t("mail.h7") },
        ]}
        rows={view.sends.map((s) => sendRow(t, lang, view.delivery.timeZone, s))}
        search={{ label: t("desktab.search"), placeholder: t("mail.sendsFind") }}
        choice={{ column: "state", label: t("mail.h7") }}
        words={{ ...dicranumWords(lang), empty: t("mail.noSends"), none: t("desktab.noRow") }}
      />
    </DeskPart>
  );
}

function Person({ t, lang, view, person }: Block & { person: DeskMailPerson }): JSX.Element {
  const post = (path: string, label: string, danger = false) => (
    <form method="post" action={`${MAIL_PATH}/${path}`}>
      {hidden({ id: person.id })}
      <Button type="submit" {...(danger ? { kind: "danger" as const } : {})}>
        {label}
      </Button>
    </form>
  );
  return (
    <Alert
      icon={false}
      title={person.email}
      actions={
        <>
          {post("export-person", t("mail.pe"))}
          {person.stopped && person.status === "confirmed" ? post("resume", t("mail.pr")) : null}
          {post("delete", t("mail.pd"), true)}
        </>
      }
    >
      {lines([personLine(t, lang, view.delivery.timeZone, person), t("mail.pn")])}
    </Alert>
  );
}

function Subscribers(props: Block): JSX.Element {
  const { t, view, state } = props;
  return (
    <DeskPart id="mail-subscribers">
      <div class="cards">
        <StatCard value={count(view.counts.morning)} label={t("mail.c1")} />
        <StatCard value={count(view.counts.weekly)} label={t("mail.c2")} />
        <StatCard value={count(view.counts.pending)} label={t("mail.c3")} />
        <StatCard
          value={count(view.counts.paused)}
          label={t("mail.c4", { n: view.bouncesToStop })}
        />
      </div>
      {view.available ? (
        <form class="form" method="post" action={`${MAIL_PATH}/find`}>
          <DeskField
            id="mail-find"
            name="email"
            type="email"
            label={t("mail.fd")}
            value={state.find ?? ""}
            autocomplete="off"
          />
          <div class="form-foot">
            <Button type="submit">{t("mail.fdb")}</Button>
          </div>
        </form>
      ) : null}
      {state.person === null ? (
        <NoticeLine notice={{ text: t("mail.notFound"), alert: true }} />
      ) : (
        notice(state, "sb")
      )}
      {state.person ? <Person {...props} person={state.person} /> : null}
      {state.askDelete === undefined ? null : (
        <form method="post" action={`${MAIL_PATH}/delete`}>
          {hidden({ id: state.askDelete, step: "yes" })}
          <Alert
            tone="bad"
            title={t("mail.deleteAsk")}
            actions={
              <>
                <Button type="submit" kind="danger">
                  {t("mail.deleteYes")}
                </Button>
                <Button href="/admin/subscribers">{t("mail.cancel")}</Button>
              </>
            }
          />
        </form>
      )}
      {view.available ? (
        <form method="post" action={`${MAIL_PATH}/export`}>
          <Button type="submit">{t("mail.ex")}</Button>
        </form>
      ) : null}
    </DeskPart>
  );
}

function Add({ t, view, state }: Block): JSX.Element {
  return (
    <DeskPart id="mail-add">
      {notice(state, "ad")}
      {(state.add?.lists ?? []).map((l) => (
        <Alert title={l.label}>{lines(l.items)}</Alert>
      ))}
      {view.available ? (
        <MailAdd
          id="mail-add-form"
          action={`${MAIL_PATH}/add`}
          text={{
            emails: t("mail.ae"),
            edition: t("mail.aed"),
            language: t("mail.ael"),
            how: t("mail.ah"),
            button: t("mail.ab", { n: "{n}" }),
            asked: t("mail.asked"),
            note: t("mail.an", { limit: count(view.addLimit) }),
          }}
          editions={[
            { value: "morning", label: t("mail.em") },
            { value: "weekly", label: t("mail.ew") },
          ]}
          languages={(["en", "zh", "ja"] as const).map((l) => ({
            value: l,
            label: languageName(t, l),
          }))}
          hows={[
            { value: "confirm", label: t("mail.a1"), help: t("mail.a1d") },
            { value: "confirmed", label: t("mail.a2"), help: t("mail.a2d") },
          ]}
          {...(state.add === undefined ? {} : { value: state.add.value })}
        />
      ) : null}
    </DeskPart>
  );
}

const BLOCKS: Record<MailPage, (block: Block) => JSX.Element> = {
  mail: Next,
  delivery: Delivery,
  sends: Sends,
  subscribers: Subscribers,
  people: Add,
};

export function mailTab(
  t: Translate,
  lang: Language,
  panel: MailPanel,
  page: MailPage,
): JSX.Element {
  return (
    <>
      {panel.view.available ? null : <Alert tone="bad">{t("mail.unavailable")}</Alert>}
      {BLOCKS[page]({ t, lang, ...panel })}
    </>
  );
}
