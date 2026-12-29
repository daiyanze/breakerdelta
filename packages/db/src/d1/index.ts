import type { Database, SqlValue } from "@bd/ports";

export function d1Database(d1: D1Database): Database {
  const statement = (sql: string, params: readonly SqlValue[]) => d1.prepare(sql).bind(...params);
  let written = 0;
  const count = (meta: { rows_written?: number } | undefined) => {
    written += meta?.rows_written ?? 0;
  };
  return {
    async all<T>(sql: string, ...params: SqlValue[]) {
      const result = await statement(sql, params).all<T>();
      count(result.meta);
      return result.results;
    },
    async values(sql: string, ...params: SqlValue[]) {
      return statement(sql, params).raw<SqlValue[]>();
    },
    async first<T>(sql: string, ...params: SqlValue[]) {
      return (await statement(sql, params).first<T>()) ?? null;
    },
    async run(sql: string, ...params: SqlValue[]) {
      const result = await statement(sql, params).run();
      count(result.meta);
      return { changes: result.meta.changes ?? 0 };
    },
    async batch(statements) {
      const results = await d1.batch(statements.map((s) => statement(s.sql, s.params ?? [])));
      for (const result of results) count(result.meta);
    },
    rowsWritten() {
      return written;
    },
  };
}
