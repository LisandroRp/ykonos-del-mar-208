import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";

type Parameter = string | number | null;

type QueryResult<Row> = {
  rows: Row[];
  changes: number;
};

type Connection = {
  query<Row extends object>(query: string, parameters?: Parameter[]): Promise<QueryResult<Row>>;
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
      async query<Row extends object>(query: string, parameters: Parameter[] = []) {
        const result = await sql.unsafe<Row[]>(query, parameters);
        return { rows: Array.from(result), changes: result.count };
      }
    };
  }

  if (process.env.VERCEL) {
    throw new Error("Falta configurar DATABASE_URL para conectar con Supabase.");
  }

  const { sqliteDb } = await import("./sqlite");
  const sqlite = sqliteDb();
  return {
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
}
