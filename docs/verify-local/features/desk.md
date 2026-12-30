# Open the desk

**What it is.** The desk (the admin interface, #74) lives at `/admin` on the
site. Who may open it is configuration, one of four methods (ADR 0011):
`DESK_SIGN_IN` = `local` (this machine only, the default), `password`,
`access` (Cloudflare Access) or `proxy` (a sign-in proxy). The variables
each method needs are listed in `apps/web/src/core/desk/config.ts`; a
method missing one opens the desk to nobody. The site never writes: a
password attempt and a sign-out go to the pipeline (`DeskActions`), which
records each in `desk_audit`. Every page has the same frame: the list of
pages at the side, in the groups Content, Mail and Settings with Scans on
top, and a bar with the language switch, the theme switch and, for the
password method, sign-out. Who is signed in and the link back to the site
are under the list. Each page has its own address, `/admin/<page>`
(`DESK_PAGES` in `apps/web/src/core/pages/desk.tsx`); `/admin` is Scans, or
first-run setup until it is finished, and an old `/admin?tab=...` leads to
its page. A number beside a page counts what waits there: a scan that can be
retried, echoes found not to belong, a model chain with no key. A page
under Settings saves its own rows only. On a phone the list is a panel
behind "Menu". `/admin/access` shows "Who can open the desk": the four
methods, the configured one picked; picking saves nothing. The language switch (English,
中文, 日本語) posts to `/admin/language`, which remembers the choice in the
`bd_desk_lang` cookie on `/admin`; without it the browser's language
decides.

**How to reach it.** `bun scripts/verify-local.ts get /admin` asks from
this machine, which the default method lets in.

**Correct looks like:**

- From this machine, with the default method: 200, "Signed in as
  this-machine", the list of pages with Scans marked; `/admin/access` has
  "Only this machine, no sign-in" picked.
- With `X-Forwarded-For` or `Forwarded` (a proxy in front of local mode):
  403, "The desk only opens on the computer it runs on."
- With a `Host` other than `localhost`, `127.0.0.1` or `[::1]` (any port),
  even from this machine: the same 403. This is what stops DNS rebinding,
  a page on another site whose name has been pointed at 127.0.0.1.
- A `POST` whose `Origin` is not the site: 403, and nothing in `desk_audit`.
- With `DESK_SIGN_IN=password DESK_PASSWORD=...` set before `up`: `/admin`
  answers 303 to `/admin/sign-in`, a form. A wrong password answers 401 with
  the tries left and adds a `sign_in_failed` row; the fifth in 15 minutes
  answers 429 with the time to try again and adds `sign_in_paused`, and
  tries during the pause add `sign_in_refused`. The numbers are the
  settings `deskSignInTries`, `deskSignInPauseMinutes` and
  `deskSessionHours` (defaults 5, 15 and 12; `docs/settings.md`). Tries sent
  at once are judged one after another, so a burst gets no more than five.
- Sign-out clears the cookie in that browser only. The session is
  stateless: a copy of the cookie stays valid until it expires
  (`deskSessionHours`). Changing `DESK_PASSWORD` ends every session.
- On Cloudflare, with the default method, every `/admin` request is 403:
  the Worker sees no client address.

**Check it:**

```sh
bun scripts/verify-local.ts up --fixtures busy
bun scripts/verify-local.ts get /admin
bun scripts/verify-local.ts sql "SELECT editor, method, action FROM desk_audit"
bun scripts/verify-local.ts down
DESK_SIGN_IN=password DESK_PASSWORD=local-test bun scripts/verify-local.ts up
bun scripts/verify-local.ts get /admin
bun scripts/verify-local.ts down
```

**Edges.** `get` cannot send headers or a form; the forwarded, cross-site
and password cases are driven by `apps/web/test/desk.test.ts`; the shell,
its language memory and the method picked by `apps/web/test/desk-shell.test.ts`. Access and the proxy need a
real Access team or proxy; their tests use a generated key pair and set
headers.
