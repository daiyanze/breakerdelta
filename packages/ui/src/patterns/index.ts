/**
 * `@bd/ui/patterns` (ADR 0020, section 3): the Tide Paper parts, one folder
 * per `design/system/components/<Name>`.
 */
export { AboutComic, type AboutComicProps, type AboutPanel } from "./AboutComic/AboutComic.tsx";
export { Band, type BandProps } from "./Band/Band.tsx";
export { CHANGE_KINDS, ChangeRow, type ChangeRowProps } from "./ChangeRow/ChangeRow.tsx";
export {
  ChangeRows,
  type ChangeRowsItem,
  type ChangeRowsProps,
  type ChangeRun,
} from "./ChangeRows/ChangeRows.tsx";
export { Clipping, type ClippingProps } from "./Clipping/Clipping.tsx";
export { Clippings, type ClippingsItem, type ClippingsProps } from "./Clippings/Clippings.tsx";
export { Colophon, type ColophonProps } from "./Colophon/Colophon.tsx";
export {
  type ConsentBarProps,
  default as ConsentBar,
} from "./ConsentBar/ConsentBar.island.tsx";
export { CHOICE_HREF } from "./ConsentBar/consent.ts";
export {
  type DataDeskProps,
  type DataDeskWords,
  default as DataDesk,
} from "./DataDesk/DataDesk.island.tsx";
export type { DeskRow as DataDeskRow } from "./DataDesk/desk.ts";
export type { DeskEchoes as DataDeskEchoes } from "./DataDesk/echoes.ts";
export { type DataLink, DataLinks, type DataLinksProps } from "./DataLinks/DataLinks.tsx";
export { DeskBar, type DeskBarProps, type DeskLanguage } from "./DeskBar/DeskBar.tsx";
export { DeskField, type DeskFieldControl, type DeskFieldProps } from "./DeskField/DeskField.tsx";
export { type DeskFindProps, default as DeskFind } from "./DeskFind/DeskFind.island.tsx";
export { DeskList, type DeskListItem, type DeskListProps } from "./DeskList/DeskList.tsx";
export {
  DeskMail,
  type DeskMailChoice,
  type DeskMailNotice,
  type DeskMailProps,
  type MailAddProps,
  type MailComposerAudience,
  type MailComposerProps,
  type MailComposerTemplate,
  type MailDraftValue,
} from "./DeskMail/DeskMail.tsx";
export { DeskPreview, type DeskPreviewProps } from "./DeskPreview/DeskPreview.tsx";
export { DeskRow, type DeskRowControl, type DeskRowProps } from "./DeskRow/DeskRow.tsx";
export {
  type DeskSettingOption,
  type DeskSettingProps,
  default as DeskSetting,
} from "./DeskSetting/DeskSetting.island.tsx";
export {
  DeskSetup,
  type DeskSetupProps,
  type DeskSetupState,
  DeskSetupStatus,
  type DeskSetupStep,
} from "./DeskSetup/DeskSetup.tsx";
export {
  DeskSignIn,
  type DeskSignInPassword,
  type DeskSignInProps,
  type DeskSignInText,
} from "./DeskSignIn/DeskSignIn.tsx";
export {
  type DeskTableProps,
  type DeskTableRow,
  default as DeskTable,
} from "./DeskTable/DeskTable.island.tsx";
export { type DeskTab, DeskTabs, type DeskTabsProps } from "./DeskTabs/DeskTabs.tsx";
export {
  type DocsGroup,
  type DocsLink,
  DocsPage,
  type DocsPageProps,
  type DocsResult,
} from "./DocsPage/DocsPage.tsx";
export {
  EchoStack,
  type EchoStackProps,
  echoStackLayers,
  MAX_LAYERS as ECHO_STACK_MAX_LAYERS,
  MIN_LAYERS as ECHO_STACK_MIN_LAYERS,
} from "./EchoStack/EchoStack.tsx";
export { EmptyState, type EmptyStateProps } from "./EmptyState/EmptyState.tsx";
export {
  Footer,
  type FooterBeat,
  type FooterBeats,
  type FooterLink,
  type FooterProps,
  type FooterSubscribe,
} from "./Footer/Footer.tsx";
export {
  FrontSheet,
  type FrontSheetBriefs,
  type FrontSheetCell,
  type FrontSheetImage,
  type FrontSheetProps,
  type FrontSheetStory,
} from "./FrontSheet/FrontSheet.tsx";
export {
  IndependentSources,
  type IndependentSourcesProps,
  type SourceRole,
} from "./IndependentSources/IndependentSources.tsx";
export {
  IssueCalendar,
  type IssueCalendarProps,
  type IssueLink,
  type IssueMonth,
} from "./IssueCalendar/IssueCalendar.tsx";
export {
  type FrontHeadline,
  type FrontLink,
  type FrontStory,
  type FrontWave,
  LandingFront,
  type LandingFrontProps,
} from "./LandingFront/LandingFront.tsx";
export {
  LandingNameplate,
  type LandingNameplateProps,
} from "./LandingNameplate/LandingNameplate.tsx";
export {
  LandingNotFound,
  type LandingNotFoundProps,
} from "./LandingNotFound/LandingNotFound.tsx";
export {
  type LanguageLink,
  LanguageMenu,
  type LanguageMenuProps,
} from "./LanguageMenu/LanguageMenu.tsx";
export {
  MailAnswer,
  type MailAnswerAction,
  type MailAnswerProps,
} from "./MailAnswer/MailAnswer.tsx";
export {
  BREAKER_POSES,
  type BreakerPose,
  DELTA_POSES,
  type DeltaPose,
  Mascot,
  type MascotProps,
} from "./Mascot/Mascot.tsx";
export {
  BeatMenu,
  Masthead,
  type MastheadBeat,
  type MastheadBeats,
  type MastheadEdition,
  type MastheadLink,
  type MastheadProps,
} from "./Masthead/Masthead.tsx";
export {
  NewsImage,
  type NewsImageProps,
  type NewsImageSource,
} from "./NewsImage/NewsImage.tsx";
export {
  type OldDay,
  type OldEntry,
  OldIssues,
  type OldIssuesProps,
} from "./OldIssues/OldIssues.tsx";
export { PageHero, type PageHeroProps } from "./PageHero/PageHero.tsx";
export {
  REPORT_OTHERS,
  type ReportArchiveItem,
  type ReportImage,
  ReportIssue,
  type ReportIssueProps,
  type ReportLaunch,
  type ReportPart,
  type ReportText,
  type ReportWaveRow,
} from "./ReportIssue/ReportIssue.tsx";
export { type RunWay, RunYourOwn, type RunYourOwnProps } from "./RunYourOwn/RunYourOwn.tsx";
export { SearchBox, type SearchBoxProps } from "./SearchBox/SearchBox.tsx";
export { SearchNone, type SearchNoneProps } from "./SearchNone/SearchNone.tsx";
export {
  type MarkedText,
  type MarkRange,
  markedParts,
  type SearchEchoRow,
  SearchResults,
  type SearchResultsProps,
  type SearchRow,
  type SearchSection,
  type SearchSourceRow,
  type SearchWaveRow,
} from "./SearchResults/SearchResults.tsx";
export {
  SourceList,
  type SourceListProps,
  type SourceListRow,
} from "./SourceList/SourceList.tsx";
export { SourceRow, type SourceRowProps } from "./SourceRow/SourceRow.tsx";
export {
  kindOf,
  SOURCE_KINDS,
  type SourceKind,
  SourceTile,
  type SourceTileProps,
} from "./SourceTile/SourceTile.tsx";
export {
  StorySheet,
  type StorySheetDay,
  type StorySheetProps,
} from "./StorySheet/StorySheet.tsx";
export {
  isEmailAddress,
  type SubscribeAnswer,
  SubscribeForm,
  type SubscribeFormProps,
  type SubscribeState,
} from "./SubscribeForm/SubscribeForm.tsx";
export {
  SubscriptionPrefs,
  type SubscriptionPrefsForm,
  type SubscriptionPrefsOption,
  type SubscriptionPrefsProps,
} from "./SubscriptionPrefs/SubscriptionPrefs.tsx";
export {
  type CodeKind,
  type CodePart,
  type TextBlock,
  type TextLine,
  TextPage,
  type TextPageProps,
  type TextPart,
  type TextSection,
  type TextTable,
} from "./TextPage/TextPage.tsx";
export {
  TopicHeader,
  type TopicHeaderProps,
  type TopicImage,
  type TopicNoteRun,
  type TopicNotice,
  type TopicSummary,
} from "./TopicHeader/TopicHeader.tsx";
export { WaveArt, type WaveArtProps } from "./WaveArt/WaveArt.tsx";
export { WaveHeight, type WaveHeightPart, type WaveHeightProps } from "./WaveHeight/WaveHeight.tsx";
export {
  type PublishedSummary,
  type SummaryLabel,
  type SummaryLink,
  type SummaryNotice,
  type SummaryText,
  WhatHappened,
  type WhatHappenedProps,
} from "./WhatHappened/WhatHappened.tsx";
export { WhoDoesWhat, type WhoDoesWhatProps, type WhoSide } from "./WhoDoesWhat/WhoDoesWhat.tsx";
