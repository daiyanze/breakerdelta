import type { SpaceToken, TypeStyle } from "./tokens.gen.ts";

export const PHONE = {
  gutter: { value: "20px", token: "space-6" },
  sectionSize: { value: "32px", token: "section" },
} as const satisfies Record<string, { value: string; token: SpaceToken | TypeStyle }>;

const CONTROL_MIN_HEIGHT = "44px";
export const CONTROL = {
  minHeight: CONTROL_MIN_HEIGHT,
  height: "48px",
  outline: "2px",
  padding: "20px",
  hitInset: `min(0%, (100% - ${CONTROL_MIN_HEIGHT}) / 2)`,
  hitPad: `max(0%, (${CONTROL_MIN_HEIGHT} - 1lh) / 2)`,
} as const;

export const FOCUS = {
  width: "3px",
  offset: "3px",
} as const;

export const FOOTER = {
  beamOpacity: "0.55",
  beamSweep: "7s",
  boatBob: "4s",
  boatRise: "6px",
  boatPitch: "2deg",
  linkWeight: "500",
} as const;

export const FOOTER_SCENE = {
  leadShare: "5fr",
  navShare: "7fr",
  brandMeasure: "24em",
  titleWeight: "600",
  sky: "195px",
  skyPhone: "160px",
  sea: "215px",
  seaPhone: "170px",
  seaDrift: "600px",
  swell1: "300s",
  swell2: "220s",
  swell3: "150s",
  swell4: "100s",
  swell5: "70s",
  shoreWidth: "1440px",
  shoreWidthPhone: "950px",
  shoreEndPhone: "-10px",
  shoreStartRise: "18px",
  shoreEndRise: "54px",
  lampX: "1172px",
  lampY: "-111.32px",
  beamFrom: "-1deg",
  beamTo: "1deg",
  decorWidth: "240px",
  decorWidthPhone: "160px",
  decorEnd: "44%",
  decorStartPhone: "4%",
  glintWidth: "100px",
  glintEnd: "calc(44% + 22px)",
  boatWidth: "30px",
  boatWidthPhone: "24px",
  boatStart: "24%",
  boatStartPhone: "16%",
  boatLift: "8px",
} as const;

export const ICON = {
  size: "18px",
  stroke: "1.8px",
  themeSwitch: "20px",
} as const;

export const MASTHEAD = {
  wordmarkMin: "56px",
  wordmarkFluid: "7.4vw",
  wordmarkPhone: "38px",
  markPhone: "34px",
  markSize: "0.84em",
  markGap: "0.14em",
  waveStroke: "3.5px",
  waveDrift: "240px",
  waveLoop: "30s",
  waveHeight: "44px",
  boatRise: "3.5px",
  boatPitch: "5deg",
  boatBeat: "2.5s",
  sailPhone: "30s",
  sailDesktop: "87.5s",
  compactFluid: "4.6vw",
  compactMax: "60px",
} as const;

export const SOURCE_TILE = {
  size: "34px",
  smallSize: "30px",
  border: "1.5px",
  icon: "20px",
  largeSize: "56px",
  largeRadius: "12px",
  largeIcon: "34px",
} as const;

export const STAMP = {
  border: "3px",
} as const;

export const HEADLINE = {
  leadBase: "44px",
  leadSpan: "52px",
  secondBase: "22px",
  secondSpan: "24px",
  thirdBase: "17px",
  thirdSpan: "13px",
  fadingWeight: "500",
} as const;

export const MOSAIC = {
  frontTitle: "58px",
  frontTitlePhone: "33px",
  frontTitleLine: "1.18",
  leadPicture: "400px",
  leadGap: "56px",
  name: "36px",
  namePhone: "28px",
  sectionGap: "64px",
  storyTitle: "25px",
  storyTitleLine: "1.38",
  rowNumber: "28px",
  rowNumberColumn: "56px",
  smallNumber: "24px",
  peek: "360px",
  titleWeight: "800",
} as const;

export const FRONT_BLOCKS = {
  itemTitle: "20px",
} as const;

export const REPORT_ISSUE = {
  measure: "760px",
  shelf: "240px",
  kind: "17px",
  beside: "340px",
  opening: "28px",
  openingPhone: "21px",
  openingLine: "1.65",
  text: "20px",
  textPhone: "17px",
  textLine: "1.8",
  area: "26px",
} as const;

export const PAGE_HERO = {
  titleMin: "56px",
  titleFluid: "7.6vw",
  titleMax: "116px",
  titlePhone: "52px",
  titleWeight: "900",
  titleLine: "0.92",
  titleTracking: "-0.035em",
  textLine: "1.5",
  measure: "30em",
  cjkTitleLine: "1.16",
  cjkTitleTracking: "0",
} as const;

export const BEAT_CARD = {
  tileNameSize: "28px",
  tileNameLine: "1.2",
} as const;

export const LANDING_NAMEPLATE = {
  min: "40px",
  fluid: "10.5vw",
  max: "132px",
  line: "1",
  tracking: "-0.02em",
  mark: "0.86em",
  headroom: "0.32em",
  gullWidth: "0.4em",
  gullShift: "-0.19em",
  gullRise: "0.548em",
  catWidth: "0.55em",
  catStart: "-0.035em",
  catRise: "0.818em",
} as const;

export const LANDING_FRONT = {
  bannerMin: "40px",
  bannerFluid: "7.5vw",
  bannerMax: "97px",
  bannerLine: "1.1",
  deckRule: "64px",
  columnGap: "40px",
  chart: "170px",
  chartPhone: "120px",
  stamp: "84px",
  gull: "104px",
  figureMin: "36px",
  figureFluid: "4vw",
  figureMax: "54px",
  labelTracking: "0.3em",
  dots: "7px",
} as const;

export const FRONT_SHEET = {
  gutter: "28px",
  bandGap: "16px",
  lead: "40px",
  banner: "58px",
  wide: "30px",
  half: "27px",
  narrow: "22px",
  sub: "19px",
  phoneLead: "27px",
  phoneTitle: "22px",
  titleLine: "1.2",
  deck: "17px",
  text: "16px",
  textLine: "1.7",
  indent: "2em",
  chartWidth: "84px",
  chartHeight: "22px",
  float: "42%",
  subscribeWidth: "340px",
  subscribeHeight: "300px",
  briefColumn: "300px",
  briefGap: "36px",
  briefNumber: "2.2em",
  briefNumberSize: "19px",
  column: "900px",
  rail: "168px",
  drawing: "200px",
} as const;

export const LANDING_NOT_FOUND = {
  numberMin: "140px",
  numberFluid: "24vw",
  numberMax: "280px",
  numberLine: "0.9",
  numberTracking: "-0.02em",
  numberGap: "0.03em",
  headroom: "0.3em",
  catWidth: "0.8em",
  catSink: "0.02em",
  gullWidth: "0.4em",
  gullEnd: "0.115em",
  gullRise: "0.8em",
  measure: "31em",
} as const;

export const TOPIC = {
  measure: "760px",
  body: "20px",
  bodyPhone: "17px",
  bodyLine: "1.8",
} as const;

export const SUMMARY = {
  phoneSize: "19px",
  measure: "34em",
  dropSize: "4.3em",
  dropLine: "0.78",
  dropWeight: "900",
  toggleWeight: "600",
  bar: "6px",
} as const;

export const SEARCH = {
  query: "24px",
  queryPhone: "20px",
  queryWeight: "500",
  queryTracking: "0",
  queryLine: "1",
  queryPadding: "6px",
  queryBasis: "320px",
  measure: "34em",
  number: "24px",
  numberLine: "1.2",
  mark: "1px",
  column: "720px",
  box: "560px",
  gutter: "56px",
  source: "250px",
  textBasis: "280px",
  art: "220px",
  rim: "7px",
  underline: "3px",
  underlineOffset: "5px",
} as const;

export const SEARCH_ECHOES_FIRST = 3;

export const EMPTY_STATE = {
  measure: "34em",
} as const;

export const TWO_COLUMNS_FROM = "960px";

export const THREE_COLUMNS_FROM = "1200px";

export const ILLUSTRATION = {
  stroke: "2.5px",
} as const;

export const MASCOT_COLORS = {
  white: "#FFFFFF",
  pink: "#FF7A5C",
} as const;

export const MASCOT_WIDTH = {
  deltaNapping: "200px",
  deltaHalfAwake: "200px",
  deltaStanding: "200px",
  deltaWalking: "200px",
  deltaStretching: "210px",
  deltaSitting: "110px",
  deltaBehind: "114px",
  deltaCurledUp: "180px",
  deltaPeeking: "140px",
  breakerFar: "140px",
  breakerFlying: "190px",
  breakerLetter: "190px",
  breakerStanding: "160px",
  breakerFloating: "160px",
  breakerFront: "120px",
  breakerBehind: "120px",
  breakerPost: "140px",
  breakerCalling: "170px",
} as const;

export const CJK = {
  emphasisWeight: 500,
  titleLine: 1.16,
  titleTracking: 0,
  bodySize: "16px",
  bodyLine: 1.75,
  headlineWeight: 900,
  leadBase: "34px",
  leadSpan: "34px",
  secondBase: "20px",
  secondSpan: "16px",
  thirdBase: "16px",
  thirdSpan: "9px",
  leadLine: 1.16,
  secondLine: 1.25,
  thirdLine: 1.3,
  sectionLine: 1.2,
  nameSize: "0.45em",
  nameRaise: "0.12em",
} as const;

export const SUBSCRIBE = {
  gull: "96px",
  invalidRule: "3px",
  messageWeight: "600",
  letterGull: "104px",
  paper: "88px",
  paperHeight: "100px",
  paperStep: "3px",
  paperRule: "3px",
  paperLine: "2px",
  paperLineGap: "7px",
  stamp: "26px",
} as const;

export const TEXT_PAGE = {
  measure: "36em",
  indent: "1.2em",
} as const;

export const DOCS_PAGE = {
  nav: "256px",
  toc: "224px",
} as const;

export const MAIL_ANSWER = {
  art: "200px",
  artPhone: "110px",
  artUpright: "150px",
  artUprightPhone: "90px",
  lead: "19px",
  measure: "34em",
} as const;

export const SUBSCRIPTION_PREFS = {
  art: "150px",
  artPhone: "90px",
  measure: "640px",
  noticeWeight: "600",
  optionTitle: "19px",
  chosenRule: "3px",
  radio: "22px",
  radioNudge: "3px",
  languageWidth: "280px",
} as const;

export const SHARE_CARD = {
  landscape: {
    width: 1200,
    height: 630,
    side: 56,
    headerTop: 40,
    headerGap: 24,
    headerPadding: 14,
    headerRule: 4,
    wordmark: 38,
    edition: 20,
    textTop: 128,
    textWidth: 760,
    textGap: 14,
    kicker: 26,
    headline: 62,
    headlineLine: 0.98,
    headlineWhole: 31,
    headlineMin: 16,
    headlineBottom: 430,
    numberTop: 122,
    number: 190,
    numberLine: 0.78,
    numberWidth: 304,
    counts: 22,
    countsGap: 6,
    countsWidth: 304,
    qr: 148,
    qrBorder: 3,
    qrBottom: 36,
    bandHeight: 267,
    bandView: "0 60 1440 320",
  },
  tall: {
    width: 1080,
    height: 1920,
    side: 60,
    headerTop: 150,
    headerPadding: 22,
    headerRule: 6,
    mark: 100,
    edition: 30,
    editionLine: 1.25,
    textTop: 300,
    textGap: 22,
    kicker: 44,
    headline: 108,
    headlineLine: 0.98,
    headlineWhole: 54,
    headlineMin: 28,
    headlineBottom: 940,
    numberTop: 980,
    number: 400,
    numberLine: 0.76,
    numberWidth: 660,
    counts: 36,
    countsLine: 1.2,
    countsGap: 6,
    countsBeside: 36,
    countsPadding: 8,
    countsWidth: 264,
    qr: 220,
    qrBorder: 4,
    qrBottom: 300,
    bandHeight: 511,
    bandView: "700 30 740 350",
  },
  wordmarkTracking: -0.04,
  headlineTracking: -0.03,
  numberTracking: -0.05,
  editionWeight: 600,
  countsWeight: 700,
  quiet: 3,
} as const;

export const SITE_CARD = {
  icon: 40,
  iconGap: 14,
  label: 20,
  front: {
    numberTop: 122,
    numberGap: 4,
    number: 150,
    numberLine: 0.82,
    numberWidth: 256,
    label: 34,
    badge: 22,
    badgeTop: 8,
    badgePaddingY: 2,
    badgePaddingX: 12,
    badgeTurn: -2,
    listLeft: 330,
    listTop: 132,
    listGap: 16,
    listBottom: 360,
    rowGap: 18,
    height: 44,
    heightLine: 1,
    heightColumn: 84,
    headline: 30,
    headlineLine: 1.15,
  },
  about: {
    top: 130,
    gap: 18,
    title: 92,
    titleLine: 0.95,
    titleTracking: -0.035,
    pitch: 28,
    pitchLine: 1.3,
    pitchWidth: 820,
  },
} as const;

export const SOURCES = {
  bar: "12px",
  name: "19px",
  nameColumn: "260px",
  countColumn: "200px",
  statusColumn: "190px",
} as const;

export const DESK = {
  barHeight: "68px",
  wordmarkSize: "30px",
  wordmarkWeight: "900",
  wordmarkTracking: "-0.04em",
  subSize: "22px",
  measure: "980px",
  controlWeight: "500",
  number: "110px",
} as const;

export const DESK_MAIL = {
  measure: "1100px",
  frame: "3px",
  form: "560px",
  preview: "400px",
  count: "44px",
  field: "320px",
} as const;

export const DESK_SIGN_IN = {
  rail: "200px",
  art: "170px",
  column: "460px",
  title: "64px",
} as const;

export const DESK_SETUP = {
  rail: "240px",
  art: "220px",
  column: "760px",
  marker: "40px",
  stepSize: "30px",
  stepWeight: "800",
  stepLine: "1.15",
} as const;

export const ABOUT = {
  panelBorder: "2px",
  partName: "190px",
  partNamePhone: "130px",
  chart: "520px",
  swatch: "22px",
  swatchBorder: "1.5px",
  dataColumn: "220px",
} as const;

export const CONSENT_BAR = {
  button: "132px",
  text: "520px",
  measure: "46em",
  padX: "32px",
  padY: "18px",
  gapX: "32px",
  gapY: "14px",
} as const;

export const STORY_SHEET = {
  titleMeasure: "1100px",
  chart: "150px",
  time: "44px",
  source: "140px",
  cap: "54px",
  capLine: "0.95",
} as const;

export const ISSUE_CALENDAR = {
  weekly: "190px",
  cell: "124px",
  day: "44px",
  sheet: "4px",
  sheets: "8px",
} as const;

export const DATA_DESK = {
  day: "44px",
  bar: "72px",
  figure: "64px",
} as const;

export const NEWSPRINT = {
  paper: { light: "#E2E0DA", dark: "#14171C" },
  ink: { light: "#191919", dark: "#E9E6DD" },
  "ink-2": { light: "#4C4C4C", dark: "#A8AAA7" },
  hair: { light: "#8D8B85", dark: "#4B5058" },
  tint: { light: "#D5D3CC", dark: "#232830" },
  solid: { light: "#191919", dark: "#0B0D10" },
} as const;
