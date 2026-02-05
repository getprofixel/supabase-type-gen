/** Configuration options for the type generator */
export interface GeneratorConfig {
  /** Postgres connection string */
  dbUrl: string;
  /** Output file path (absolute or relative to cwd) */
  output: string;
  /** Postgres schema to introspect (default: "public") */
  schema: string;
  /** Check mode: exit non-zero if types would change, don't write */
  check: boolean;
  /** Connection timeout in milliseconds (default: 10000) */
  connectionTimeout: number;
  /** Query timeout in milliseconds (default: 30000) */
  queryTimeout: number;
}

/** Raw table row from information_schema.tables */
export interface TableInfo {
  table_name: string;
}

/** Raw column row from information_schema.columns */
export interface ColumnInfo {
  table_name: string;
  column_name: string;
  data_type: string;
  udt_name: string;
  is_nullable: string;
  column_default: string | null;
  is_identity: string;
  identity_generation: string | null;
}

/** Raw enum row from pg_type + pg_enum */
export interface EnumInfo {
  enum_name: string;
  enum_value: string;
}

/** Raw view row from information_schema.views */
export interface ViewInfo {
  view_name: string;
}

/** Raw view column row */
export interface ViewColumnInfo {
  view_name: string;
  column_name: string;
  data_type: string;
  udt_name: string;
  is_nullable: string;
}

/** Raw function row from pg_proc */
export interface FunctionInfo {
  function_name: string;
  arg_names: string[] | null;
  arg_types: string[] | null;
  return_type: string;
  return_is_set: boolean;
}

/** Raw foreign key relationship */
export interface RelationshipInfo {
  source_table: string;
  source_columns: string[];
  target_table: string;
  target_columns: string[];
  constraint_name: string;
}

/** Complete introspected schema data */
export interface SchemaData {
  tables: TableInfo[];
  columns: ColumnInfo[];
  primaryKeys: Set<string>;
  enums: Record<string, string[]>;
  views: ViewInfo[];
  viewColumns: ViewColumnInfo[];
  functions: FunctionInfo[];
  relationships: RelationshipInfo[];
}
