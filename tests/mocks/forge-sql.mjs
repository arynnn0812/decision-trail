/**
 * In-memory stand-in for @forge/sql. Each test sets `db.handler(query, params)`
 * to return `{ rows }` for the queries it cares about; every executed query is
 * recorded in `db.log`. A query whose "?" count doesn't match its bound
 * parameters throws, as the real database would reject it.
 */
export const db = (globalThis.__testDb ??= { handler: null, log: [] });

export const sql = {
  prepare(query) {
    let params = [];
    return {
      bindParams(...values) {
        params = values;
        return this;
      },
      async execute() {
        const expected = (query.match(/\?/g) || []).length;
        if (expected !== params.length) {
          throw new Error(`parameter mismatch: ${expected} placeholders, ${params.length} values: ${query.slice(0, 80)}`);
        }
        db.log.push({ query, params });
        return db.handler ? db.handler(query, params) : { rows: [] };
      },
    };
  },
};

export const migrationRunner = {
  enqueue() {
    return this;
  },
  async run() {
    return [];
  },
};
