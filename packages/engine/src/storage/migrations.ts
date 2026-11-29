import type Database from 'better-sqlite3';
import { MESSAGING_CONNECTIONS_SQL, SCHEMA_SQL } from './schema.js';

/**
 * Schema migrations, tracked in SQLite's `PRAGMA user_version`.
 *
 * To change the schema, append a migration with the next version number.
 * Never edit or reorder a migration that has shipped: users' databases have
 * already recorded it as applied. Each migration runs in a transaction with
 * its version bump, so a failure leaves the database as it was.
 */
export interface Migration {
  version: number;
  name: string;
  up: (db: Database.Database) => void;
  /**
   * Runs with foreign keys off, for rebuilding a table other tables refer to
   * (SQLite can't change a CHECK in place). With them on, dropping the old
   * table would cascade-delete every row that refers to it. They go back on
   * afterwards, and the migration only commits if `foreign_key_check` finds
   * nothing broken.
   */
  foreignKeysOff?: boolean;
}

function ensureColumn(db: Database.Database, table: string, column: string, definition: string): void {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!columns.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export const MIGRATIONS: Migration[] = [
  {
    // Every database created before versioning existed has user_version 0 and
    // could be at any earlier shape, so the baseline is idempotent: create
    // missing tables, then add the columns that later versions introduced
    // (`CREATE TABLE IF NOT EXISTS` doesn't change an existing table).
    version: 1,
    name: 'baseline',
    up(db) {
      db.exec(SCHEMA_SQL);
      // Requests gained a protocol.
      ensureColumn(db, 'requests', 'protocol', "TEXT NOT NULL DEFAULT 'http'");
      // Sidebar categories: collections gain a category (existing
      // ones are all 'api'), and saved connections gain a collection and a
      // sort order. Existing connections keep a NULL collection_id here and
      // are adopted into their category's default collection by
      // getOrCreateDefaultWorkspace (repository.ts). The indexes live here,
      // not in schema.ts, because on an older database they'd otherwise be
      // created before their columns exist.
      ensureColumn(
        db,
        'collections',
        'category',
        "TEXT NOT NULL DEFAULT 'api' CHECK (category IN ('api', 'websocket', 'mcp'))",
      );
      for (const table of ['ws_connections', 'mcp_connections']) {
        ensureColumn(db, table, 'collection_id', 'TEXT REFERENCES collections(id) ON DELETE CASCADE');
        ensureColumn(db, table, 'sort_order', 'INTEGER NOT NULL DEFAULT 0');
      }
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_collections_category ON collections(workspace_id, category);
        CREATE INDEX IF NOT EXISTS idx_ws_connections_collection ON ws_connections(collection_id);
        CREATE INDEX IF NOT EXISTS idx_mcp_connections_collection ON mcp_connections(collection_id);
      `);
    },
  },
  {
    // request_history existed from the start, unused. It gains what a history
    // list needs (storage/history.ts): its workspace (deleting the workspace
    // deletes its history), what was sent, the test results, whether the
    // stored body was truncated, and a send error. Newest-first listing per
    // workspace is indexed.
    version: 2,
    name: 'request history',
    up(db) {
      ensureColumn(db, 'request_history', 'workspace_id', 'TEXT REFERENCES workspaces(id) ON DELETE CASCADE');
      ensureColumn(db, 'request_history', 'name', 'TEXT');
      ensureColumn(db, 'request_history', 'protocol', 'TEXT');
      ensureColumn(db, 'request_history', 'method', 'TEXT');
      ensureColumn(db, 'request_history', 'url', 'TEXT');
      ensureColumn(db, 'request_history', 'request_json', 'TEXT');
      ensureColumn(db, 'request_history', 'size_bytes', 'INTEGER');
      ensureColumn(db, 'request_history', 'tests_passed', 'INTEGER NOT NULL DEFAULT 0');
      ensureColumn(db, 'request_history', 'tests_total', 'INTEGER NOT NULL DEFAULT 0');
      ensureColumn(db, 'request_history', 'response_truncated', 'INTEGER NOT NULL DEFAULT 0');
      ensureColumn(db, 'request_history', 'error', 'TEXT');
      db.exec(
        'CREATE INDEX IF NOT EXISTS idx_history_workspace ON request_history(workspace_id, executed_at DESC, id DESC)',
      );
    },
  },
  {
    // Saved connections gain the TLS certificate check setting
    // (RequestConfig.verifyTls), on for every existing connection. Saved
    // requests carry it in config_json, so they need no change.
    version: 3,
    name: 'connection TLS verification',
    up(db) {
      ensureColumn(db, 'ws_connections', 'verify_tls', 'INTEGER NOT NULL DEFAULT 1');
      ensureColumn(db, 'mcp_connections', 'verify_tls', 'INTEGER NOT NULL DEFAULT 1');
    },
  },
  {
    // The 'messaging' category and its connections table. Collections gain
    // the category by rebuilding the table (its CHECK lists the categories),
    // following SQLite's procedure: foreign keys off, copy, drop, rename,
    // indexes back. A database created with the current schema already
    // allows it and keeps its table.
    version: 4,
    name: 'messaging connections',
    foreignKeysOff: true,
    up(db) {
      const { sql } = db
        .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'collections'")
        .get() as {
        sql: string;
      };
      if (!sql.includes("'messaging'")) {
        db.exec(`
          CREATE TABLE collections_new (
            id TEXT PRIMARY KEY,
            workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
            parent_folder_id TEXT REFERENCES collections(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            kind TEXT NOT NULL CHECK (kind IN ('collection', 'folder')),
            category TEXT NOT NULL DEFAULT 'api' CHECK (category IN ('api', 'websocket', 'mcp', 'messaging')),
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL
          );
          INSERT INTO collections_new (id, workspace_id, parent_folder_id, name, kind, category, sort_order, created_at)
            SELECT id, workspace_id, parent_folder_id, name, kind, category, sort_order, created_at FROM collections;
          DROP TABLE collections;
          ALTER TABLE collections_new RENAME TO collections;
          CREATE INDEX IF NOT EXISTS idx_collections_workspace ON collections(workspace_id);
          CREATE INDEX IF NOT EXISTS idx_collections_parent ON collections(parent_folder_id);
          CREATE INDEX IF NOT EXISTS idx_collections_category ON collections(workspace_id, category);
        `);
      }
      // The table and its index, as in schema.ts (a no-op where they exist).
      db.exec(MESSAGING_CONNECTIONS_SQL);
    },
  },
  {
    // A cookie jar per workspace (storage/cookies.ts): what responses set,
    // one row per domain, path and name, deleted with the workspace.
    version: 5,
    name: 'cookies',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS cookies (
          workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
          domain TEXT NOT NULL,
          path TEXT NOT NULL,
          name TEXT NOT NULL,
          value TEXT NOT NULL,
          host_only INTEGER NOT NULL,
          expires_at INTEGER,
          secure INTEGER NOT NULL,
          http_only INTEGER NOT NULL,
          same_site TEXT,
          created_at INTEGER NOT NULL,
          PRIMARY KEY (workspace_id, domain, path, name)
        );
      `);
    },
  },
  {
    // OAuth 2.0 tokens per workspace (storage/oauth2Tokens.ts), by
    // oauth2TokenKey, so requests with the same client share one.
    version: 6,
    name: 'OAuth 2.0 tokens',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS oauth2_tokens (
          workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
          key TEXT NOT NULL,
          token_json TEXT NOT NULL,
          updated_at INTEGER NOT NULL,
          PRIMARY KEY (workspace_id, key)
        );
      `);
    },
  },
  {
    // WebSocket and messaging connections gain a test script, run over the
    // messages a connection sees (scripting/connectionTests.ts).
    version: 7,
    name: 'connection test scripts',
    up(db) {
      ensureColumn(db, 'ws_connections', 'test_script', 'TEXT');
      ensureColumn(db, 'messaging_connections', 'test_script', 'TEXT');
    },
  },
  {
    // Responses saved as named examples of their request (storage/examples.ts).
    version: 8,
    name: 'response examples',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS response_examples (
          id TEXT PRIMARY KEY,
          request_id TEXT NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          status INTEGER NOT NULL,
          status_text TEXT NOT NULL,
          headers_json TEXT NOT NULL,
          body TEXT NOT NULL,
          sort_order INTEGER NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS response_examples_by_request ON response_examples (request_id, sort_order);
      `);
    },
  },
  {
    // A saved connection's TLS check can be left unset, to follow its
    // caller's default (as RequestConfig.verifyTls can): verify_tls becomes
    // nullable. Before, every connection was on unless turned off, so off
    // stays off and on becomes unset. SQLite can't drop NOT NULL in place,
    // so the column is copied to a new one that takes its name.
    version: 9,
    name: 'connection TLS verification can follow a default',
    up(db) {
      for (const table of ['ws_connections', 'mcp_connections', 'messaging_connections']) {
        const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string; notnull: number }>;
        if (!columns.find((c) => c.name === 'verify_tls')?.notnull) continue;
        db.exec(`
          ALTER TABLE ${table} ADD COLUMN verify_tls_setting INTEGER;
          UPDATE ${table} SET verify_tls_setting = CASE WHEN verify_tls = 0 THEN 0 ELSE NULL END;
          ALTER TABLE ${table} DROP COLUMN verify_tls;
          ALTER TABLE ${table} RENAME COLUMN verify_tls_setting TO verify_tls;
        `);
      }
    },
  },
  {
    // Global environments: an environment with no workspace, usable from any.
    // SQLite can't drop a NOT NULL in place, so the table is rebuilt (nothing
    // refers to it). A database created at v1 or later already has the
    // nullable column from SCHEMA_SQL.
    version: 10,
    name: 'global environments',
    up(db) {
      const columns = db.prepare('PRAGMA table_info(environments)').all() as Array<{ name: string; notnull: number }>;
      if (!columns.find((c) => c.name === 'workspace_id')?.notnull) return;
      db.exec(`
        CREATE TABLE environments_v10 (
          id TEXT PRIMARY KEY,
          workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          variables_json TEXT NOT NULL DEFAULT '{}'
        );
        INSERT INTO environments_v10 (id, workspace_id, name, variables_json)
          SELECT id, workspace_id, name, variables_json FROM environments;
        DROP TABLE environments;
        ALTER TABLE environments_v10 RENAME TO environments;
      `);
    },
  },
  {
    // Environment variables can be marked secret (repository.ts's
    // setEnvironmentSecrets): a workspace folder keeps their names and never
    // their values. Migration 10's rebuilt table lacks the column.
    version: 11,
    name: 'secret environment variables',
    up(db) {
      ensureColumn(db, 'environments', 'secrets_json', "TEXT NOT NULL DEFAULT '[]'");
    },
  },
  {
    // A response example keeps the request it answers and can be its
    // request's default (storage/examples.ts): what a mock server matches.
    version: 12,
    name: 'response examples keep their request',
    up(db) {
      ensureColumn(db, 'response_examples', 'request_json', 'TEXT');
      ensureColumn(db, 'response_examples', 'is_default', 'INTEGER NOT NULL DEFAULT 0');
    },
  },
  {
    // API descriptions kept in a workspace (storage/specs.ts): imported
    // OpenAPI and WSDL documents and introspected GraphQL schemas.
    version: 13,
    name: 'API specs',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS api_specs (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
          kind TEXT NOT NULL,
          name TEXT NOT NULL,
          location TEXT,
          source TEXT NOT NULL,
          imported_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS api_specs_by_workspace ON api_specs (workspace_id, kind, location);
      `);
    },
  },
  {
    // What a mock server serves for a WebSocket connection (rules) or an MCP
    // server (saved tool results and its contract), kept with the connection.
    version: 14,
    name: 'connection mocks',
    up(db) {
      ensureColumn(db, 'ws_connections', 'mock_json', 'TEXT');
      ensureColumn(db, 'mcp_connections', 'mock_json', 'TEXT');
    },
  },
  {
    // A top-level collection's own variables (repository.ts's setCollectionVariables): the resolver's
    // `collection` scope, between the environment and the workspace. Null when it has none.
    version: 15,
    name: 'collection variables',
    up(db) {
      ensureColumn(db, 'collections', 'variables_json', 'TEXT');
    },
  },
];

export class DatabaseTooNewError extends Error {
  constructor(
    readonly databaseVersion: number,
    readonly supportedVersion: number,
  ) {
    super(
      `This database was created by a newer version of the app (schema v${databaseVersion}; ` +
        `this version supports up to v${supportedVersion}). Update the app to open it.`,
    );
    this.name = 'DatabaseTooNewError';
  }
}

export function schemaVersion(db: Database.Database): number {
  return db.pragma('user_version', { simple: true }) as number;
}

/** Applies every migration newer than the database's recorded version, in order. */
export function migrate(db: Database.Database, migrations: Migration[] = MIGRATIONS): void {
  const latest = migrations.at(-1)?.version ?? 0;
  const current = schemaVersion(db);
  if (current > latest) throw new DatabaseTooNewError(current, latest);

  for (const migration of migrations) {
    if (migration.version <= current) continue;
    // The pragma has no effect inside a transaction, so it's set around it.
    const foreignKeysWereOn = migration.foreignKeysOff && db.pragma('foreign_keys', { simple: true }) === 1;
    if (migration.foreignKeysOff) db.pragma('foreign_keys = OFF');
    try {
      db.transaction(() => {
        migration.up(db);
        if (migration.foreignKeysOff) {
          const broken = db.pragma('foreign_key_check') as unknown[];
          if (broken.length > 0)
            throw new Error(`Migration ${migration.version} would break ${broken.length} reference(s).`);
        }
        db.pragma(`user_version = ${migration.version}`);
      })();
    } finally {
      if (foreignKeysWereOn) db.pragma('foreign_keys = ON');
    }
  }
}
