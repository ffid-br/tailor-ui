export { TailorLoader } from './components/TailorLoader';
export type { TailorLoaderProps } from './components/TailorLoader';
export { CinematicIntro } from './components/CinematicIntro';
export type { CinematicIntroProps } from './components/CinematicIntro';
export { PontoMalha } from './components/PontoMalha';
export type { PontoMalhaProps } from './components/PontoMalha';
export { TailorBrandMark } from './components/TailorBrandMark';
export type { TailorBrandMarkProps } from './components/TailorBrandMark';
export {
  EntrarOverlay,
  EntradaApp,
  marcarEntradaPendente,
  limparEntradaPendente,
  ENTRADA_PENDENTE,
} from './components/entrada';
export type { EntrarOverlayProps } from './components/entrada';
export { logoTailor, logoTailorBranco } from './logos';
export { TailorSidebar, SidebarGroup, SidebarItem, TailorUserMenu, TailorMobileBar } from './components/TailorSidebar';
export type {
  TailorSidebarProps,
  TailorSidebarItem,
  TailorSidebarGrupo,
  TailorSidebarLinkProps,
  TailorSidebarRenderLink,
  SuperficieSidebar,
  BreakpointSidebar,
  SidebarGroupProps,
  SidebarItemProps,
  TailorUserMenuProps,
  TailorUserMenuAcao,
  TailorMobileBarProps,
} from './components/TailorSidebar';
export { AgenteMascote, ROTULO_DO_ESTADO } from './components/AgenteMascote';
export type { AgenteMascoteProps, ChaveDoMascote, ChaveDoAgente, EstadoDoMascote } from './components/AgenteMascote';
export type {
  ExpressaoDoMascote,
  TemaDoMascote,
  AcessorioDoMascote,
  ObjetoDoMascote,
} from './components/MascoteVetor';
export { EquipeDock } from './components/EquipeDock';
export type { EquipeDockProps, AgenteDaEquipe } from './components/EquipeDock';
export { EquipeCarregando } from './components/EquipeCarregando';
export type { EquipeCarregandoProps } from './components/EquipeCarregando';
export { TailorPageHeader } from './components/TailorPageHeader';
export type { TailorPageHeaderProps, TailorPageHeaderLink } from './components/TailorPageHeader';
export { TailorBrand, themeToVars, themeFromWhitelabel, contrast } from './components/TailorBrand';
export type { TailorBrandProps, TailorTheme, TailorWhitelabel } from './components/TailorBrand';
export { TailorTable, formatValue, sumBy } from './components/TailorTable';
export type { TailorTableProps, TailorTableColumn, TailorTableSort, TailorColumnType } from './components/TailorTable';
export { TailorCreditStatement } from './components/TailorCreditStatement';
export type { TailorCreditStatementProps, CreditStatementData, CreditBalance, CreditItem } from './components/TailorCreditStatement';
export { TailorSkeleton } from './components/TailorSkeleton';
export type { TailorSkeletonProps } from './components/TailorSkeleton';
export { TailorToaster, toast } from './components/TailorToaster';
export type { TailorToastType, TailorToastOptions } from './components/TailorToaster';
export { TailorTypewriter } from './components/TailorTypewriter';
export type { TailorTypewriterProps } from './components/TailorTypewriter';
export { TailorResult } from './components/TailorResult';
export type { TailorResultProps } from './components/TailorResult';
export { TailorConfirmation } from './components/TailorConfirmation';
export type { TailorConfirmationProps } from './components/TailorConfirmation';
export { TailorLocaleProvider, useTailorLocale, TAILOR_MESSAGES } from './i18n';
export type { TailorLocaleProviderProps, TailorLocale, TailorMessages } from './i18n';
export { TailorField } from './components/TailorField';
export type { TailorFieldProps } from './components/TailorField';
export { TailorButton } from './components/TailorButton';
export type { TailorButtonProps } from './components/TailorButton';
export { TailorNovidades, TailorNovidadesDialog, useNovidades, useNovidadesDaApi } from './components/TailorNovidades';
export type { TailorNovidade, TailorNovidadesProps, TailorNovidadesDialogProps } from './components/TailorNovidades';
export { TailorStat, TailorStatGroup, statDelta } from './components/TailorStat';
export type { TailorStatProps, TailorStatGroupProps, TailorStatFormat, TailorStatDelta, TailorStatDirection } from './components/TailorStat';
export { TailorEmpty } from './components/TailorEmpty';
export type { TailorEmptyProps } from './components/TailorEmpty';
export type { TailorActionSpec } from './components/TailorAction';
export { TailorMonogram, monogramInitials, monogramTone, MONOGRAM_TONES } from './components/TailorMonogram';
export type { TailorMonogramProps } from './components/TailorMonogram';
export { TailorAiMark } from './components/TailorAiMark';
export type { TailorAiMarkProps } from './components/TailorAiMark';
export { TailorInsight } from './components/TailorInsight';
export type { TailorInsightProps } from './components/TailorInsight';
export { TailorExplain } from './components/TailorExplain';
export type { TailorExplainProps } from './components/TailorExplain';
export { TailorGlossary } from './components/TailorGlossary';
export type { TailorGlossaryProps } from './components/TailorGlossary';
export { TailorTour, resetTour } from './components/TailorTour';
export type { TailorTourProps, TailorTourStep } from './components/TailorTour';
export { TAILOR_APPS, appPorChave, tailorTitle, appIconSvg } from './apps';
export type { TailorApp, TailorAppId } from './apps';
export { TailorAppIcon } from './components/TailorAppIcon';
export type { TailorAppIconProps } from './components/TailorAppIcon';
export { TailorAppLauncher } from './components/TailorAppLauncher';
export type { TailorAppLauncherProps } from './components/TailorAppLauncher';
export { TailorHandoff, TailorHandoffSaida, handoffPendente } from './components/TailorHandoff';
export type { TailorHandoffProps, TailorHandoffSaidaProps } from './components/TailorHandoff';
export { TailorSpinner, TailorDots, TailorProgress, TailorBlinds, TailorRefreshOverlay } from './components/TailorLoadings';
export type { TailorSpinnerProps, TailorDotsProps, TailorProgressProps, TailorBlindsProps, TailorRefreshOverlayProps } from './components/TailorLoadings';
export { TailorChart, formatReportValue, reportVariation, drillTarget } from './components/TailorChart';
export type { TailorChartProps } from './components/TailorChart';
export { TailorReportBuilder, reportErrorMessage, novaDefinicao, dataCurta } from './components/TailorReportBuilder';
export type { TailorReportBuilderProps } from './components/TailorReportBuilder';
export { TailorReportAsk, reportSuggestions } from './components/TailorReportAsk';
export type { TailorReportAskProps, TailorReportAskAnswer } from './components/TailorReportAsk';
export { reportToCsv, downloadReportCsv } from './reports/csv';
export { TailorReportGrid } from './components/TailorReportGrid';
export type { TailorReportGridProps, TailorReportGridItem, TailorReportLayout } from './components/TailorReportGrid';
export type * from './reports/types';
