import { Pool } from "pg";
import type {
  ColumnInfo,
  EnumInfo,
  FunctionInfo,
  RelationshipInfo,
  SchemaData,
  TableInfo,
  ViewColumnInfo,
  ViewInfo,
} from "./types";

/**
 * Connect to a Postgres database and introspect the given schema.
 * Returns all tables, columns, enums, views, functions, and relationships.
 */
export async function introspectSchema(
  dbUrl: string,
  schema: string,
  connectionTimeout: number,
  queryTimeout: number
): Promise<SchemaData> {
  const pool = new Pool({
    connectionString: dbUrl,
    connectionTimeoutMillis: connectionTimeout,
    query_timeout: queryTimeout,
  });

  try {
    // --- Tables ---
    const tablesResult = await pool.query<TableInfo>(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = $1
         AND table_type = 'BASE TABLE'
       ORDER BY table_name`,
      [schema]
    );
    const tables = tablesResult.rows;

    // --- Columns (scoped to base tables) ---
    const columnsResult = await pool.query<ColumnInfo>(
      `SELECT
         table_name,
         column_name,
         data_type,
         udt_name,
         is_nullable,
         column_default,
         is_identity,
         identity_generation
       FROM information_schema.columns
       WHERE table_schema = $1
         AND table_name IN (
           SELECT table_name FROM information_schema.tables
           WHERE table_schema = $1 AND table_type = 'BASE TABLE'
         )
       ORDER BY table_name, ordinal_position`,
      [schema]
    );
    const columns = columnsResult.rows;

    // --- Primary keys ---
    const pkResult = await pool.query<{
      table_name: string;
      column_name: string;
    }>(
      `SELECT
         tc.table_name,
         kcu.column_name
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name = kcu.constraint_name
         AND tc.table_schema = kcu.table_schema
       WHERE tc.constraint_type = 'PRIMARY KEY'
         AND tc.table_schema = $1`,
      [schema]
    );
    const primaryKeys = new Set(
      pkResult.rows.map((r) => `${r.table_name}.${r.column_name}`)
    );

    // --- Enums ---
    const enumsResult = await pool.query<EnumInfo>(
      `SELECT
         t.typname AS enum_name,
         e.enumlabel AS enum_value
       FROM pg_type t
       JOIN pg_enum e ON t.oid = e.enumtypid
       JOIN pg_namespace n ON t.typnamespace = n.oid
       WHERE n.nspname = $1
       ORDER BY t.typname, e.enumsortorder`,
      [schema]
    );
    const enums: Record<string, string[]> = {};
    for (const row of enumsResult.rows) {
      if (!enums[row.enum_name]) enums[row.enum_name] = [];
      enums[row.enum_name].push(row.enum_value);
    }

    // --- Views ---
    const viewsResult = await pool.query<ViewInfo>(
      `SELECT table_name AS view_name
       FROM information_schema.views
       WHERE table_schema = $1
       ORDER BY table_name`,
      [schema]
    );
    const views = viewsResult.rows;

    // --- View columns (scoped to actual views) ---
    const viewColumnsResult = await pool.query<ViewColumnInfo>(
      `SELECT
         c.table_name AS view_name,
         c.column_name,
         c.data_type,
         c.udt_name,
         c.is_nullable
       FROM information_schema.columns c
       WHERE c.table_schema = $1
         AND c.table_name IN (
           SELECT table_name FROM information_schema.views
           WHERE table_schema = $1
         )
       ORDER BY c.table_name, c.ordinal_position`,
      [schema]
    );
    const viewColumns = viewColumnsResult.rows;

    // --- Functions (with arg names, arg types, return type) ---
    const functionsResult = await pool.query<FunctionInfo>(
      `SELECT
         p.proname AS function_name,
         COALESCE(p.proargnames::text[], '{}') AS arg_names,
         COALESCE(
           ARRAY(
             SELECT typname FROM unnest(p.proargtypes) WITH ORDINALITY AS a(oid, ord)
             JOIN pg_type t ON t.oid = a.oid
             ORDER BY a.ord
           ),
           '{}'
         ) AS arg_types,
         t.typname AS return_type,
         p.proretset AS return_is_set
       FROM pg_proc p
       JOIN pg_namespace n ON p.pronamespace = n.oid
       JOIN pg_type t ON p.prorettype = t.oid
       WHERE n.nspname = $1
         AND p.prokind = 'f'
       ORDER BY p.proname`,
      [schema]
    );
    const functions = functionsResult.rows;

    // --- Foreign key relationships ---
    const relResult = await pool.query<RelationshipInfo>(
      `SELECT
         tc.table_name AS source_table,
         ARRAY_AGG(kcu.column_name ORDER BY kcu.ordinal_position) AS source_columns,
         ccu.table_name AS target_table,
         ARRAY_AGG(ccu.column_name ORDER BY kcu.ordinal_position) AS target_columns,
         tc.constraint_name
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name = kcu.constraint_name
         AND tc.table_schema = kcu.table_schema
       JOIN information_schema.constraint_column_usage ccu
         ON tc.constraint_name = ccu.constraint_name
         AND tc.table_schema = ccu.table_schema
       WHERE tc.constraint_type = 'FOREIGN KEY'
         AND tc.table_schema = $1
       GROUP BY tc.table_name, ccu.table_name, tc.constraint_name
       ORDER BY tc.table_name, tc.constraint_name`,
      [schema]
    );
    const relationships = relResult.rows;

    return {
      tables,
      columns,
      primaryKeys,
      enums,
      views,
      viewColumns,
      functions,
      relationships,
    };
  } finally {
    await pool.end();
  }
}
