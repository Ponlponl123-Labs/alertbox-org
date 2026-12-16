import {
  MysqlAdapter,
  MysqlIntrospector,
  MysqlQueryCompiler,
  CompiledQuery,
  type Dialect,
  type Driver,
  type DatabaseConnection,
  type QueryResult,
  type Kysely,
} from "kysely";
import { sql } from "./index";

class BunSqlConnection implements DatabaseConnection {
  constructor(private readonly client: { unsafe: typeof sql.unsafe; release?: () => void }) {}

  async executeQuery<R>(compiledQuery: CompiledQuery): Promise<QueryResult<R>> {
    const parameters = compiledQuery.parameters.map((p) =>
      typeof p === "bigint" ? String(p) : p
    );
    const rawRows = await this.client.unsafe(compiledQuery.sql, parameters as any);
    const rows = Array.isArray(rawRows) ? rawRows : [];
    const numAffectedRows = BigInt(rawRows?.affectedRows ?? 0);
    const insertId = BigInt(rawRows?.lastInsertRowid ?? 0);

    return {
      rows: rows as R[],
      numAffectedRows,
      insertId,
    };
  }

  release(): void {
    this.client.release?.();
  }

  async *streamQuery<R>(): AsyncIterableIterator<QueryResult<R>> {
    throw new Error("Streaming queries not supported in native Bun.SQL driver");
  }
}

class BunSqlDriver implements Driver {
  async init(): Promise<void> {}
  async acquireConnection(): Promise<DatabaseConnection> {
    if (typeof (sql as any).reserve === "function") {
      const reserved = await (sql as any).reserve();
      return new BunSqlConnection(reserved);
    }
    return new BunSqlConnection(sql);
  }
  async beginTransaction(connection: DatabaseConnection): Promise<void> {
    await connection.executeQuery(CompiledQuery.raw("START TRANSACTION"));
  }
  async commitTransaction(connection: DatabaseConnection): Promise<void> {
    await connection.executeQuery(CompiledQuery.raw("COMMIT"));
  }
  async rollbackTransaction(connection: DatabaseConnection): Promise<void> {
    await connection.executeQuery(CompiledQuery.raw("ROLLBACK"));
  }
  async releaseConnection(connection: DatabaseConnection): Promise<void> {
    if (connection instanceof BunSqlConnection) {
      connection.release();
    }
  }
  async destroy(): Promise<void> {}
}

export class BunSqlDialect implements Dialect {
  createAdapter() {
    return new MysqlAdapter();
  }
  createDriver(): Driver {
    return new BunSqlDriver();
  }
  createIntrospector(db: Kysely<any>) {
    return new MysqlIntrospector(db);
  }
  createQueryCompiler() {
    return new MysqlQueryCompiler();
  }
}
