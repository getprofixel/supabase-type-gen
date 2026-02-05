import { readFileSync, writeFileSync, existsSync } from "fs";
import { introspectSchema } from "./introspect";
import { generateTypesFile } from "./codegen";
import type { GeneratorConfig } from "./types";

export type { GeneratorConfig, SchemaData } from "./types";
export { generateTypesFile } from "./codegen";
export { introspectSchema } from "./introspect";
export { mapPgTypeToTs, PG_TO_TS } from "./pg-to-ts";

/**
 * Generate Supabase-compatible TypeScript types from a Postgres database.
 *
 * Connects directly to the database, introspects the schema, and writes
 * the types file. Returns the generated content.
 *
 * @example
 * ```ts
 * import { generate } from "supabase-type-gen";
 *
 * await generate({
 *   dbUrl: process.env.DATABASE_URL!,
 *   output: "./lib/supabase/database.types.ts",
 *   schema: "public",
 *   check: false,
 *   connectionTimeout: 10000,
 *   queryTimeout: 30000,
 * });
 * ```
 */
export async function generate(config: GeneratorConfig): Promise<string> {
  const {
    dbUrl,
    output,
    schema,
    check,
    connectionTimeout,
    queryTimeout,
  } = config;

  // Introspect
  const data = await introspectSchema(
    dbUrl,
    schema,
    connectionTimeout,
    queryTimeout
  );

  // Generate
  const content = generateTypesFile(data, schema);

  // Check mode: compare and exit
  if (check) {
    if (!existsSync(output)) {
      throw new Error(
        `Types file does not exist at ${output}. Run without --check to generate.`
      );
    }
    const existing = readFileSync(output, "utf-8");
    if (existing !== content) {
      throw new Error(
        "Types are out of date. Run without --check to regenerate."
      );
    }
    return content;
  }

  // Write
  writeFileSync(output, content, "utf-8");
  return content;
}
