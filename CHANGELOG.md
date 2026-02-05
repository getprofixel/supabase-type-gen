# Changelog

## 1.0.0 (2025-02-05)

### Features

- Direct Postgres connection — bypasses the Supabase CLI and Management API entirely
- Generates types in the exact format the Supabase JS client expects (drop-in replacement)
- Full schema introspection: tables, columns, views, functions (with typed args/returns), enums, foreign key relationships
- `--check` mode for CI pipelines (exits non-zero if types are stale)
- Configurable schema, output path, and timeouts
- Connection timeout (10s default) and query timeout (30s default) — fails fast instead of hanging
- All identifiers quoted for safety (reserved words, special characters)
- Enum values properly escaped
- Zero runtime dependencies beyond `pg`
- Programmatic API for custom tooling
