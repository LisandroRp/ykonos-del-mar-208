import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";

type Parameter = string | number | null;
type QueryResult<Row> = { rows: Row[]; changes: number };

export type QueryConnection = {
  query<Row extends object>(query: string, parameters?: Parameter[]): Promise<QueryResult<Row>>;
};

type Connection = QueryConnection & {
  transaction<Result>(
    work: (db: QueryConnection) => Promise<Result>,
    options?: { readOnly?: boolean }
  ): Promise<Result>;
};

let connection: Promise<Connection> | undefined;

export function database(): Promise<Connection> {
  if (!connection) {
    connection = connect().catch((error: unknown) => {
      connection = undefined;
      throw error;
    });
  }
  return connection;
}

function postgresQueries(client: Pick<postgres.Sql, "unsafe">): QueryConnection {
  return {
    async query<Row extends object>(query: string, parameters: Parameter[] = []) {
      const result = await client.unsafe<Row[]>(query, parameters);
      return { rows: Array.from(result), changes: result.count };
    }
  };
}

async function connect(): Promise<Connection> {
  if (process.env.DATABASE_URL) {
    const sql = postgres(process.env.DATABASE_URL, {
      ssl: {
        ca: readFileSync(join(process.cwd(), "database/supabase-ca.crt"), "utf8"),
        rejectUnauthorized: true
      },
      prepare: false,
      max: 2,
      idle_timeout: 20,
      connect_timeout: 15,
      onnotice: () => {}
    });
    return {
      ...postgresQueries(sql),
      async transaction(work, { readOnly = false } = {}) {
        const options = readOnly ? "isolation level repeatable read read only" : "";
        const envelope = await sql.begin(options, async (tx) => ({
          result: await work(postgresQueries(tx))
        }));
        return envelope.result;
      }
    };
  }

  if (process.env.VERCEL) {
    throw new Error("Falta configurar DATABASE_URL para conectar con Supabase.");
  }

  const { sqliteDb } = await import("./sqlite");
  const sqlite = sqliteDb();
  const queries: QueryConnection = {
    async query<Row extends object>(query: string, parameters: Parameter[] = []) {
      const positional: Parameter[] = [];
      const statement = sqlite.prepare(query.replaceAll("ykonos.", "").replace(/\$(\d+)/g, (_, position: string) => {
        positional.push(parameters[Number(position) - 1]);
        return "?";
      }));
      if (statement.columns().length > 0) {
        const rows = statement.all(...positional) as Row[];
        return { rows, changes: rows.length };
      }
      const result = statement.run(...positional);
      return { rows: [], changes: Number(result.changes) };
    }
  };

  // Keep requests outside an in-progress SQLite transaction until it commits.
  let pending: Promise<unknown> = Promise.resolve();
  function schedule<Result>(work: () => Promise<Result>) {
    const result = pending.then(work);
    pending = result.catch(() => {});
    return result;
  }

  return {
    query: (query, parameters) => schedule(() => queries.query(query, parameters)),
    transaction: (work, { readOnly = false } = {}) => schedule(async () => {
      sqlite.exec(readOnly ? "BEGIN" : "BEGIN IMMEDIATE");
      try {
        const result = await work(queries);
        sqlite.exec("COMMIT");
        return result;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    })
  };
}
