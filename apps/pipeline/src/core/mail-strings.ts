/**
 * The emails' string table (#273, #143; ADR 0020, sections 6 and 7): one
 * entry per language of the `languages` setting's default, every key in
 * each. The pipeline picks the subscriber's entry, fills its `{placeholders}`
 * and passes the text to the template; templates in `@bd/mail` hold no text
 * of their own. A key ending in `One` is used for a count of one, where the
 * language says it differently.
 */
import type { Language } from "@bd/contracts";
import type { ConfirmStrings } from "@bd/mail";

/**
 * The confirm email's keys sit at the top of an entry (#273 made the table
 * with them); the other emails' keys are grouped under their names.
 */
export interface MailStrings extends ConfirmStrings {
  /** The unsubscribe link's label, in every email's footer. */
  unsubscribe: string;
  /** The reader's "follow this wave" link beside a wave (ADR 0041). */
  follow: string;
  /** The report emails' link to the reader's preferences page (ADR 0040), beside unsubscribe. */
  manage: string;
  morning: {
    subject: string;
    subjectOne: string;
    subjectNone: string;
    preview: string;
    dateline: string;
    tag: string;
    tagOne: string;
    tagNone: string;
    leadKicker: string;
    leadMeta: string;
    changeUp: string;
    changeDown: string;
    changeNew: string;
    byModel: string;
    read: string;
    alsoTitle: string;
    alsoRising: string;
    alsoSteady: string;
    alsoFalling: string;
    alsoNew: string;
    /** Early signals (#677): the block's kicker, its note, and each row's line. */
    earlyTitle: string;
    earlyNote: string;
    earlyMeta: string;
    earlyMetaOne: string;
    /**
     * New launches (新品, owner 2026-12-21): the block's kicker, its note,
     * and each row's line (one launch site, or several).
     */
    launchesTitle: string;
    launchesNote: string;
    launchesMeta: string;
    launchesMetaMany: string;
    /** With radar (ADR 0038): the resonance band in place of the early signals. */
    resonanceTitle: string;
    resonanceNote: string;
    resonanceMeta: string;
    resonanceMetaOne: string;
    front: string;
    footer: string;
    switch: string;
  };
  weekly: {
    subject: string;
    preview: string;
    dateline: string;
    tag: string;
    seaTitle: string;
    seaText: string;
    seaQuiet: string;
    tallestTitle: string;
    peakedUp: string;
    peakedFlat: string;
    now: string;
    footer: string;
    switch: string;
  };
  /** The monthly edition (ADR 0040): the month's report. */
  monthly: {
    subject: string;
    preview: string;
    dateline: string;
    tag: string;
    tallestTitle: string;
    peaked: string;
    peakedFormed: string;
    report: string;
    footer: string;
  };
  /** A wave alert (ADR 0041). `category` names a category key's block. */
  alert: {
    subject: string;
    subjectOne: string;
    preview: string;
    tag: string;
    formedIn: string;
    rising: string;
    corrected: string;
    withdrawn: string;
    meta: string;
    /** One sentence over the blocks: how many waves have news. */
    intro: string;
    /** A wave's figures in an alert: its height and its independent sources. */
    line: string;
    /** How many alert emails a day at most. */
    note: string;
    manage: string;
    footer: string;
    /** The categories' names by key, as the site shows them. */
    categories: Record<string, string>;
  };
  /** The desk's hand-written emails (#156, board 50; reviewed-tables.zh.md). */
  desk: {
    noticeTag: string;
    correctionTag: string;
    announceTag: string;
    wrote: string;
    should: string;
    /** A letter's sign-off when the desk leaves it empty. */
    signoff: string;
    footer: string;
    /** The top line of a hand-added reader's first email: who added them. */
    addedBy: string;
  };
}

/** Board 29's three emails, in each language. */
export const MAIL_STRINGS: { readonly [L in Language]: MailStrings } = {
  en: {
    unsubscribe: "Unsubscribe",
    follow: "Follow this wave",
    manage: "Manage subscription",
    subject: "Confirm your subscription",
    preview: "One click and the morning edition is yours.",
    title: "One more step: confirm your subscription",
    text: "You asked to get the morning edition by email. Confirm, and the first one arrives with the next edition.",
    button: "Confirm my subscription",
    note: "This link works for {hours} hours. If you did not ask for this, do nothing and we will not write again.",
    footer: "Breaker Delta measures news as waves.",
    morning: {
      subject: "{n} waves up: {title}",
      subjectOne: "1 wave up: {title}",
      subjectNone: "No waves up this morning",
      preview: "Tallest wave this morning: {title}",
      dateline: "{date}. The {time} edition.",
      tag: "{n} waves up, {new} new today",
      tagOne: "1 wave up, {new} new today",
      tagNone: "No waves up",
      leadKicker: "Tallest wave this morning",
      leadMeta: "{sources} independent sources, {echoes} echoes.",
      changeUp: "Up {pct}% in 24 hours.",
      changeDown: "Down {pct}% in 24 hours.",
      changeNew: "New in the last 24 hours.",
      byModel: "A model wrote this summary.",
      read: "Read the wave",
      alsoTitle: "Also up",
      alsoRising: "{sources} sources. Rising.",
      alsoSteady: "{sources} sources. Steady.",
      alsoFalling: "{sources} sources. Falling.",
      alsoNew: "New this morning. {sources} sources.",
      earlyTitle: "Early signals",
      earlyNote: "Unconfirmed: not yet enough independent sources for a wave, and no summary.",
      earlyMeta: "{group}. {sources} sources so far.",
      earlyMetaOne: "{group}. 1 source so far.",
      launchesTitle: "New launches",
      launchesNote:
        "New products, tools and models you can try now, from where makers launch them. Not waves: one source is enough.",
      launchesMeta: "{group}.",
      launchesMetaMany: "{group}. On {sources} launch sites.",
      resonanceTitle: "Resonance",
      resonanceNote:
        "Not a wave yet: independent first-hand sources agree, but no wider outlet has picked it up, and there is no summary.",
      resonanceMeta: "{group}. {sources} sources. Early score {score}.",
      resonanceMetaOne: "{group}. 1 source. Early score {score}.",
      front: "See every wave on the front page",
      footer: "You get the morning edition because you subscribed at {site}.",
      switch: "Switch to weekly",
    },
    weekly: {
      subject: "The week at sea: {formed} waves formed",
      preview: "The week of {from} to {to}.",
      dateline: "{date}. The week of {from} to {to}.",
      tag: "Waves formed this week: {formed}. Still up: {up}.",
      seaTitle: "The week at sea",
      seaText: "{day} was the roughest day, with {n} new waves.",
      seaQuiet: "No new waves formed this week.",
      tallestTitle: "The tallest of the week",
      peakedUp: "Peaked {day}. Still up.",
      peakedFlat: "Peaked {day}. Went flat.",
      now: "See what is up right now",
      footer: "You get the weekly edition because you subscribed at {site}.",
      switch: "Switch to daily",
    },
    monthly: {
      subject: "The month at sea: {month}, {formed} waves formed",
      preview: "The report for {month}.",
      dateline: "The report for {month}.",
      tag: "Waves up this month: {up}. New this month: {formed}.",
      tallestTitle: "The tallest of the month",
      peaked: "Peaked {date}.",
      peakedFormed: "Formed this month. Peaked {date}.",
      report: "Read the full report for {month}",
      footer: "You get the monthly edition because you subscribed at {site}.",
    },
    alert: {
      subject: "{n} updates on waves you follow: {title}",
      subjectOne: "A wave you follow: {title}",
      preview: "{title}",
      tag: "Updates on what you follow: {n}",
      formedIn: "New waves in {category}",
      rising: "Waves you follow are rising",
      corrected: "Corrected",
      withdrawn: "Summary withdrawn",
      meta: "Height {height}.",
      intro: "Waves with news for you: {n}.",
      line: "Height {height}, {sources} independent sources.",
      note: "At most {n} alert emails a day; the daily, weekly and monthly reports are not counted.",
      manage: "Change what you follow",
      footer: "You get this because you follow waves or categories at {site}.",
      categories: {
        models: "Models",
        agents: "Agents",
        "developer-tools": "Developer tools",
        "open-source": "Open source",
        research: "Research",
        "infrastructure-chips": "Infrastructure and chips",
        security: "Security",
        "policy-business": "Policy and business",
      },
    },
    desk: {
      noticeTag: "A notice from the desk",
      correctionTag: "Correction",
      announceTag: "New at Breaker Delta",
      wrote: "We wrote",
      should: "It should say",
      signoff: "The desk",
      footer: "You get this because you subscribed at {site}.",
      addedBy:
        "{operator} at the desk of {site} added this address to the list on {date}. If you did not ask for this:",
    },
  },
  zh: {
    unsubscribe: "退订",
    follow: "关注这个浪",
    manage: "管理订阅",
    subject: "请确认订阅",
    preview: "点一下，晨间版就会送到你的邮箱。",
    title: "还差一步：确认你的订阅",
    text: "你申请通过邮件接收晨间版。确认后，下一期出版时第一封就会送到。",
    button: "确认订阅",
    note: "这个链接 {hours} 小时内有效。如果不是你申请的，什么都不用做，我们不会再来信。",
    footer: "浪尖把新闻当作浪来测量。",
    morning: {
      subject: "{n} 道浪正在涌起：{title}",
      subjectOne: "1 道浪正在涌起：{title}",
      subjectNone: "今早没有涌起的浪",
      preview: "今早最高的浪：{title}",
      dateline: "{date}，{time} 出版的一期。",
      tag: "{n} 道浪正在涌起，今天新起 {new} 道",
      tagOne: "1 道浪正在涌起，今天新起 {new} 道",
      tagNone: "没有涌起的浪",
      leadKicker: "今早最高的浪",
      leadMeta: "{sources} 个独立来源，{echoes} 条回声。",
      changeUp: "24 小时内上涨 {pct}%。",
      changeDown: "24 小时内下降 {pct}%。",
      changeNew: "过去 24 小时内新起。",
      byModel: "这段摘要由模型撰写。",
      read: "看这道浪",
      alsoTitle: "同时涌起",
      alsoRising: "{sources} 个来源。正在上涨。",
      alsoSteady: "{sources} 个来源。保持平稳。",
      alsoFalling: "{sources} 个来源。正在回落。",
      alsoNew: "今早新起。{sources} 个来源。",
      earlyTitle: "早期信号",
      earlyNote: "未经证实：独立来源暂时还不够成浪，也没有摘要。",
      earlyMeta: "{group}。目前 {sources} 个来源。",
      earlyMetaOne: "{group}。目前 1 个来源。",
      launchesTitle: "新品",
      launchesNote:
        "刚发布、现在就能试的新产品、工具和模型，来自开发者发布作品的地方。它们不是浪，一个来源就够。",
      launchesMeta: "{group}。",
      launchesMetaMany: "{group}。{sources} 个发布渠道都有。",
      resonanceTitle: "共鸣",
      resonanceNote:
        "还不是浪：几个独立的一手来源已经互相呼应，但还没有更大范围的媒体跟进，也还没有摘要。",
      resonanceMeta: "{group}。{sources} 个来源。早期分 {score}。",
      resonanceMetaOne: "{group}。1 个来源。早期分 {score}。",
      front: "到首页查看所有的浪",
      footer: "你在 {site} 订阅了晨间版，所以收到这封信。",
      switch: "改为每周一封",
    },
    weekly: {
      subject: "本周海况：起了 {formed} 道浪",
      preview: "{from} 至 {to} 这一周。",
      dateline: "{date}。{from} 至 {to} 这一周。",
      tag: "本周新起的浪：{formed} 道。仍在涌起：{up} 道。",
      seaTitle: "本周海况",
      seaText: "{day}的浪最大，新起了 {n} 道。",
      seaQuiet: "本周没有新起的浪。",
      tallestTitle: "本周最高的浪",
      peakedUp: "{day}达到最高。仍在涌起。",
      peakedFlat: "{day}达到最高。已归于平静。",
      now: "看看现在涌起的浪",
      footer: "你在 {site} 订阅了每周版，所以收到这封信。",
      switch: "改为每天一封",
    },
    monthly: {
      subject: "{month}海况：起了 {formed} 道浪",
      preview: "{month}的月报。",
      dateline: "{month}的月报。",
      tag: "本月涌起的浪：{up} 道。本月新起：{formed} 道。",
      tallestTitle: "本月最高的浪",
      peaked: "{date}达到最高。",
      peakedFormed: "本月新起。{date}达到最高。",
      report: "阅读{month}的完整月报",
      footer: "你在 {site} 订阅了月报，所以收到这封信。",
    },
    alert: {
      subject: "你关注的浪有 {n} 条新动静：{title}",
      subjectOne: "你关注的浪有新动静：{title}",
      preview: "{title}",
      tag: "你关注的内容有 {n} 条新动静",
      formedIn: "{category}板块起了新浪",
      rising: "你关注的浪在上涨",
      corrected: "有更正",
      withdrawn: "摘要已撤回",
      meta: "浪高 {height}。",
      intro: "你关注的内容里，有 {n} 道浪有新消息。",
      line: "浪高 {height}，{sources} 个独立来源。",
      note: "提醒邮件每天最多 {n} 封，日报、周报、月报不算在内。",
      manage: "修改我关注的内容",
      footer: "你在 {site} 关注了浪或板块，所以收到这封信。",
      categories: {
        models: "模型",
        agents: "智能体",
        "developer-tools": "开发工具",
        "open-source": "开源",
        research: "研究",
        "infrastructure-chips": "算力与芯片",
        security: "安全",
        "policy-business": "政策与商业",
      },
    },
    desk: {
      noticeTag: "编辑台通知",
      correctionTag: "更正",
      announceTag: "浪尖有新变化",
      wrote: "我们原来写的是",
      should: "应该是",
      signoff: "编辑台",
      footer: "你在 {site} 订阅了邮件，所以收到这封信。",
      addedBy: "{site} 编辑台的 {operator} 在 {date} 把这个地址加进了名单。如果不是你要求的：",
    },
  },
  "zh-Hant": {
    unsubscribe: "退訂",
    follow: "關注這個浪",
    manage: "管理訂閱",
    subject: "請確認訂閱",
    preview: "點一下，晨間版就會送到你的郵箱。",
    title: "還差一步：確認你的訂閱",
    text: "你申請通過郵件接收晨間版。確認後，下一期出版時第一封就會送到。",
    button: "確認訂閱",
    note: "這個連結 {hours} 小時內有效。如果不是你申請的，什麼都不用做，我們不會再來信。",
    footer: "浪尖把新聞當作浪來測量。",
    morning: {
      subject: "{n} 道浪正在湧起：{title}",
      subjectOne: "1 道浪正在湧起：{title}",
      subjectNone: "今早沒有湧起的浪",
      preview: "今早最高的浪：{title}",
      dateline: "{date}，{time} 出版的一期。",
      tag: "{n} 道浪正在湧起，今天新起 {new} 道",
      tagOne: "1 道浪正在湧起，今天新起 {new} 道",
      tagNone: "沒有湧起的浪",
      leadKicker: "今早最高的浪",
      leadMeta: "{sources} 個獨立來源，{echoes} 條回聲。",
      changeUp: "24 小時內上漲 {pct}%。",
      changeDown: "24 小時內下降 {pct}%。",
      changeNew: "過去 24 小時內新起。",
      byModel: "這段摘要由模型撰寫。",
      read: "看這道浪",
      alsoTitle: "同時湧起",
      alsoRising: "{sources} 個來源。正在上漲。",
      alsoSteady: "{sources} 個來源。保持平穩。",
      alsoFalling: "{sources} 個來源。正在回落。",
      alsoNew: "今早新起。{sources} 個來源。",
      earlyTitle: "早期訊號",
      earlyNote: "未經證實：獨立來源暫時還不夠成浪，也沒有摘要。",
      earlyMeta: "{group}。目前 {sources} 個來源。",
      earlyMetaOne: "{group}。目前 1 個來源。",
      launchesTitle: "新品",
      launchesNote:
        "剛發布、現在就能試的新產品、工具和模型，來自開發者發布作品的地方。它們不是浪，一個來源就夠。",
      launchesMeta: "{group}。",
      launchesMetaMany: "{group}。{sources} 個發布渠道都有。",
      resonanceTitle: "共鳴",
      resonanceNote:
        "還不是浪：幾個獨立的一手來源已經互相呼應，但還沒有更大範圍的媒體跟進，也還沒有摘要。",
      resonanceMeta: "{group}。{sources} 個來源。早期分 {score}。",
      resonanceMetaOne: "{group}。1 個來源。早期分 {score}。",
      front: "到首頁檢視所有的浪",
      footer: "你在 {site} 訂閱了晨間版，所以收到這封信。",
      switch: "改為每週一封",
    },
    weekly: {
      subject: "本週海況：起了 {formed} 道浪",
      preview: "{from} 至 {to} 這一週。",
      dateline: "{date}。{from} 至 {to} 這一週。",
      tag: "本週新起的浪：{formed} 道。仍在湧起：{up} 道。",
      seaTitle: "本週海況",
      seaText: "{day}的浪最大，新起了 {n} 道。",
      seaQuiet: "本週沒有新起的浪。",
      tallestTitle: "本週最高的浪",
      peakedUp: "{day}達到最高。仍在湧起。",
      peakedFlat: "{day}達到最高。已歸於平靜。",
      now: "看看現在湧起的浪",
      footer: "你在 {site} 訂閱了每週版，所以收到這封信。",
      switch: "改為每天一封",
    },
    monthly: {
      subject: "{month}海況：起了 {formed} 道浪",
      preview: "{month}的月報。",
      dateline: "{month}的月報。",
      tag: "本月湧起的浪：{up} 道。本月新起：{formed} 道。",
      tallestTitle: "本月最高的浪",
      peaked: "{date}達到最高。",
      peakedFormed: "本月新起。{date}達到最高。",
      report: "閱讀{month}的完整月報",
      footer: "你在 {site} 訂閱了月報，所以收到這封信。",
    },
    alert: {
      subject: "你關注的浪有 {n} 條新動靜：{title}",
      subjectOne: "你關注的浪有新動靜：{title}",
      preview: "{title}",
      tag: "你關注的內容有 {n} 條新動靜",
      formedIn: "{category}板塊起了新浪",
      rising: "你關注的浪在上漲",
      corrected: "有更正",
      withdrawn: "摘要已撤回",
      meta: "浪高 {height}。",
      intro: "你關注的內容裡，有 {n} 道浪有新訊息。",
      line: "浪高 {height}，{sources} 個獨立來源。",
      note: "提醒郵件每天最多 {n} 封，日報、週報、月報不算在內。",
      manage: "修改我關注的內容",
      footer: "你在 {site} 關注了浪或板塊，所以收到這封信。",
      categories: {
        models: "模型",
        agents: "智慧體",
        "developer-tools": "開發工具",
        "open-source": "開源",
        research: "研究",
        "infrastructure-chips": "算力與晶片",
        security: "安全",
        "policy-business": "政策與商業",
      },
    },
    desk: {
      noticeTag: "編輯臺通知",
      correctionTag: "更正",
      announceTag: "浪尖有新變化",
      wrote: "我們原來寫的是",
      should: "應該是",
      signoff: "編輯臺",
      footer: "你在 {site} 訂閱了郵件，所以收到這封信。",
      addedBy: "{site} 編輯臺的 {operator} 在 {date} 把這個地址加進了名單。如果不是你要求的：",
    },
  },
  ja: {
    unsubscribe: "配信を停止",
    follow: "この波をフォロー",
    manage: "配信設定",
    subject: "購読を確認してください",
    preview: "ワンクリックで朝刊があなたのもとに届きます。",
    title: "あと一歩：購読を確認してください",
    text: "朝刊をメールで受け取るお申し込みがありました。確認すると、次の版から最初の一通が届きます。",
    button: "購読を確認する",
    note: "このリンクは {hours} 時間有効です。お申し込みに覚えがなければ、何もしなくてかまいません。こちらから再びご連絡することはありません。",
    footer: "波頭はニュースを波として測ります。",
    morning: {
      subject: "立っている波は {n} 本：{title}",
      subjectOne: "立っている波は 1 本：{title}",
      subjectNone: "今朝、立っている波はありません",
      preview: "今朝いちばん高い波：{title}",
      dateline: "{date}、{time} の版。",
      tag: "立っている波は {n} 本、今日の新しい波は {new} 本",
      tagOne: "立っている波は 1 本、今日の新しい波は {new} 本",
      tagNone: "立っている波はありません",
      leadKicker: "今朝いちばん高い波",
      leadMeta: "独立した情報源 {sources}、反響 {echoes} 件。",
      changeUp: "24 時間で {pct}% 上昇。",
      changeDown: "24 時間で {pct}% 低下。",
      changeNew: "この 24 時間で立った波です。",
      byModel: "この要約はモデルが書きました。",
      read: "この波を読む",
      alsoTitle: "ほかに立っている波",
      alsoRising: "情報源 {sources}。上昇中。",
      alsoSteady: "情報源 {sources}。横ばい。",
      alsoFalling: "情報源 {sources}。下降中。",
      alsoNew: "今朝立った波。情報源 {sources}。",
      earlyTitle: "早期シグナル",
      earlyNote: "未確認です。波になるにはまだ独立した情報源が足りず、要約もありません。",
      earlyMeta: "{group}。いまの情報源 {sources}。",
      earlyMetaOne: "{group}。いまの情報源 1。",
      launchesTitle: "新着プロダクト",
      launchesNote:
        "いますぐ試せる新しいプロダクト、ツール、モデル。作り手が発表する場所から集めています。波ではないので、情報源は一つで足ります。",
      launchesMeta: "{group}。",
      launchesMetaMany: "{group}。{sources} つの発表の場に掲載。",
      resonanceTitle: "共鳴",
      resonanceNote:
        "まだ波ではありません。独立した一次ソースどうしは呼応していますが、広く伝える媒体はまだ取り上げておらず、要約もありません。",
      resonanceMeta: "{group}。情報源 {sources}。早期スコア {score}。",
      resonanceMetaOne: "{group}。情報源 1。早期スコア {score}。",
      front: "一面ですべての波を見る",
      footer: "{site} で朝刊を購読されたため、このメールをお送りしています。",
      switch: "週刊に切り替える",
    },
    weekly: {
      subject: "今週の海：立った波は {formed} 本",
      preview: "{from} から {to} までの一週間。",
      dateline: "{date}。{from} から {to} までの一週間。",
      tag: "今週立った波：{formed} 本。まだ立っている波：{up} 本。",
      seaTitle: "今週の海",
      seaText: "いちばん荒れたのは{day}で、新しい波が {n} 本立ちました。",
      seaQuiet: "今週は新しい波が立ちませんでした。",
      tallestTitle: "今週いちばん高かった波",
      peakedUp: "{day}にピーク。まだ立っています。",
      peakedFlat: "{day}にピーク。凪ぎました。",
      now: "いま立っている波を見る",
      footer: "{site} で週刊を購読されたため、このメールをお送りしています。",
      switch: "毎日の朝刊に切り替える",
    },
    monthly: {
      subject: "{month}の海況：{formed} の波が立ちました",
      preview: "{month}の月報です。",
      dateline: "{month}の月報。",
      tag: "今月立っていた波：{up}。今月新たに立った波：{formed}。",
      tallestTitle: "今月いちばん高かった波",
      peaked: "{date}に最高。",
      peakedFormed: "今月新たに立った。{date}に最高。",
      report: "{month}の月報をすべて読む",
      footer: "{site} で月報を購読されたため、このメールをお送りしています。",
    },
    alert: {
      subject: "フォロー中の波に {n} 件の動き：{title}",
      subjectOne: "フォロー中の波に動き：{title}",
      preview: "{title}",
      tag: "フォロー中の動き：{n} 件",
      formedIn: "{category}に新しい波",
      rising: "フォロー中の波が高くなっています",
      corrected: "訂正があります",
      withdrawn: "要約を取り下げました",
      meta: "波高 {height}。",
      intro: "フォロー中の内容で、{n} 件の波に動きがありました。",
      line: "波高 {height}、独立した情報源 {sources}。",
      note: "お知らせメールは 1 日 {n} 通までです。日報・週報・月報は数に含みません。",
      manage: "フォローを変更する",
      footer: "{site} で波や分野をフォローされたため、このメールをお送りしています。",
      categories: {
        models: "モデル",
        agents: "エージェント",
        "developer-tools": "開発ツール",
        "open-source": "オープンソース",
        research: "研究",
        "infrastructure-chips": "インフラと半導体",
        security: "セキュリティ",
        "policy-business": "政策とビジネス",
      },
    },
    desk: {
      noticeTag: "デスクからのお知らせ",
      correctionTag: "訂正",
      announceTag: "波頭からのご案内",
      wrote: "誤",
      should: "正",
      signoff: "デスクより",
      footer: "{site} でメールを購読されたため、このメールをお送りしています。",
      addedBy:
        "{site} のデスクの {operator} が {date} にこのアドレスをリストに追加しました。心当たりがない場合は：",
    },
  },
};

/** A string with its `{placeholders}` filled. */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (all, key: string) =>
    key in values ? String(values[key]) : all,
  );
}
