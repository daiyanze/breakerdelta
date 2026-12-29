export const REPORTS_PATH = "/reports";

export const reportPath = (kind: string, period?: string): string =>
  period === undefined ? `${REPORTS_PATH}/${kind}` : `${REPORTS_PATH}/${kind}/${period}`;
