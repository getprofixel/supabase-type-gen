/** Maps Postgres type names to TypeScript type strings */
export const PG_TO_TS: Record<string, string> = {
  // Numeric
  int2: "number",
  int4: "number",
  int8: "number",
  float4: "number",
  float8: "number",
  numeric: "number",
  decimal: "number",
  smallint: "number",
  integer: "number",
  bigint: "number",
  real: "number",
  "double precision": "number",

  // String
  text: "string",
  varchar: "string",
  char: "string",
  uuid: "string",
  citext: "string",
  name: "string",
  character: "string",
  "character varying": "string",

  // Boolean
  bool: "boolean",
  boolean: "boolean",

  // JSON
  json: "Json",
  jsonb: "Json",

  // Date/time
  timestamp: "string",
  timestamptz: "string",
  "timestamp without time zone": "string",
  "timestamp with time zone": "string",
  date: "string",
  time: "string",
  timetz: "string",
  "time without time zone": "string",
  "time with time zone": "string",
  interval: "string",

  // Binary
  bytea: "string",

  // Network
  inet: "string",
  cidr: "string",
  macaddr: "string",
  macaddr8: "string",

  // Full-text search
  tsvector: "string",
  tsquery: "string",

  // Geometric
  point: "string",
  line: "string",
  lseg: "string",
  box: "string",
  path: "string",
  polygon: "string",
  circle: "string",

  // Range types
  int4range: "string",
  int8range: "string",
  numrange: "string",
  tsrange: "string",
  tstzrange: "string",
  daterange: "string",

  // Other
  money: "string",
  xml: "string",
  void: "undefined",
  record: "Record<string, unknown>",
  trigger: "unknown",
};

/**
 * Map a Postgres type to its TypeScript equivalent.
 *
 * Resolution order:
 * 1. ARRAY → recurse on element type, append []
 * 2. User-defined enum → Database["public"]["Enums"]["..."]
 * 3. data_type exact match
 * 4. udt_name exact match
 * 5. Fallback → unknown
 */
export function mapPgTypeToTs(
  dataType: string,
  udtName: string,
  enums: Record<string, string[]>,
  schemaName: string
): string {
  // Array type: udt_name has a leading underscore for the element type
  if (dataType === "ARRAY") {
    const elementType = udtName.replace(/^_/, "");
    const baseType = mapPgTypeToTs(elementType, elementType, enums, schemaName);
    return `${baseType}[]`;
  }

  // User-defined enum
  if (enums[udtName]) {
    return `Database["${escapeStr(schemaName)}"]["Enums"]["${escapeStr(udtName)}"]`;
  }

  // Direct match on data_type
  if (PG_TO_TS[dataType]) return PG_TO_TS[dataType];

  // Fallback match on udt_name
  if (PG_TO_TS[udtName]) return PG_TO_TS[udtName];

  // USER-DEFINED but not an enum we know about (composite types, domains, etc.)
  if (dataType === "USER-DEFINED") return "unknown";

  return "unknown";
}

/**
 * Map a function's return type, handling set-returning functions.
 */
export function mapPgReturnTypeToTs(
  returnType: string,
  returnIsSet: boolean,
  enums: Record<string, string[]>,
  schemaName: string
): string {
  const base = mapPgTypeToTs(returnType, returnType, enums, schemaName);
  if (returnIsSet) return `${base}[]`;
  return base;
}

/** Escape a string for use inside double quotes in generated TypeScript */
export function escapeStr(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/** Quote an identifier for use as a TypeScript object key */
export function quoteKey(name: string): string {
  return `"${escapeStr(name)}"`;
}
