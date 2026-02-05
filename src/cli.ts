#!/usr/bin/env node

import { resolve } from "path";
import { generate } from "./generator";

// --- CLI Argument Parsing (zero dependencies) ---

const args = process.argv.slice(2);

function getFlag(name: string): boolean {
  return args.includes(`--${name}`);
}

function getOption(name: string): string | undefined {
  const index = args.indexOf(`--${name}`);
  if (index === -1 || index + 1 >= args.length) return undefined;
  return args[index + 1];
}

// --- Help ---

if (getFlag("help") || getFlag("h")) {
  console.log(`
supabase-type-gen — Fast Supabase TypeScript type generation

USAGE
  supabase-type-gen --db-url <connection_string> [options]

OPTIONS
  --db-url <url>       Postgres connection string (required)
                       Can also be set via SUPABASE_DB_URL or DATABASE_URL env var
  --output <path>      Output file path (default: ./database.types.ts)
  --schema <name>      Postgres schema to introspect (default: public)
  --check              Don't write — exit 1 if types would change (for CI)
  --connection-timeout Milliseconds to wait for connection (default: 10000)
  --query-timeout      Milliseconds to wait per query (default: 30000)
  --help, -h           Show this help message
  --version, -v        Show version

EXAMPLES
  # Basic usage
  supabase-type-gen --db-url "postgresql://user:pass@host:5432/db"

  # Custom output path
  supabase-type-gen --db-url "$SUPABASE_DB_URL" --output ./lib/supabase/database.types.ts

  # CI check (fails if types are stale)
  supabase-type-gen --db-url "$SUPABASE_DB_URL" --output ./types.ts --check

  # Custom schema
  supabase-type-gen --db-url "$DATABASE_URL" --schema my_schema

  # Using env var (no --db-url needed)
  export SUPABASE_DB_URL="postgresql://..."
  supabase-type-gen --output ./types.ts

ENVIRONMENT VARIABLES
  SUPABASE_DB_URL      Postgres connection string (fallback if --db-url not provided)
  DATABASE_URL         Postgres connection string (fallback if neither above is set)
`);
  process.exit(0);
}

// --- Version ---

if (getFlag("version") || getFlag("v")) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pkg = require("../package.json") as { version: string };
  console.log(pkg.version);
  process.exit(0);
}

// --- Resolve config ---

const dbUrl =
  getOption("db-url") ||
  process.env.SUPABASE_DB_URL ||
  process.env.DATABASE_URL;

if (!dbUrl) {
  console.error("Error: No database connection string provided.");
  console.error("");
  console.error("Provide one via:");
  console.error("  --db-url <connection_string>");
  console.error("  SUPABASE_DB_URL environment variable");
  console.error("  DATABASE_URL environment variable");
  console.error("");
  console.error(
    "Get it from: Supabase Dashboard → Settings → Database → Connection string → URI"
  );
  process.exit(1);
}

const output = resolve(getOption("output") ?? "./database.types.ts");
const schema = getOption("schema") ?? "public";
const check = getFlag("check");
const connectionTimeout = parseInt(
  getOption("connection-timeout") ?? "10000",
  10
);
const queryTimeout = parseInt(getOption("query-timeout") ?? "30000", 10);

// --- Run ---

const sanitizedUrl = dbUrl.replace(/:([^:@]+)@/, ":****@");
console.log(`supabase-type-gen`);
console.log(`  Database: ${sanitizedUrl}`);
console.log(`  Schema:   ${schema}`);
console.log(`  Output:   ${output}`);
console.log(`  Mode:     ${check ? "check" : "generate"}`);
console.log("");

const start = Date.now();

generate({
  dbUrl,
  output,
  schema,
  check,
  connectionTimeout,
  queryTimeout,
})
  .then((content) => {
    const elapsed = Date.now() - start;
    const lines = content.split("\n").length;

    if (check) {
      console.log(`✓ Types are up to date (${lines} lines, ${elapsed}ms)`);
    } else {
      console.log(
        `✓ Types written to ${output} (${lines} lines, ${elapsed}ms)`
      );
    }
    process.exit(0);
  })
  .catch((err: Error) => {
    const elapsed = Date.now() - start;

    if (check && err.message.includes("out of date")) {
      console.error(`✗ ${err.message} (${elapsed}ms)`);
      process.exit(1);
    }

    console.error(`✗ Failed after ${elapsed}ms`);
    console.error("");

    if (err.message.includes("ECONNREFUSED")) {
      console.error("Could not connect to the database. Check your connection string.");
    } else if (err.message.includes("timeout")) {
      console.error(
        "Connection timed out. Try increasing --connection-timeout or check network access."
      );
    } else if (err.message.includes("password authentication")) {
      console.error("Authentication failed. Check your database password.");
    } else {
      console.error(err.message);
    }

    process.exit(1);
  });
