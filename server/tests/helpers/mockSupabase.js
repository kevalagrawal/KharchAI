// Chainable stand-in for a supabase-js client. Every query-builder call is
// recorded; awaiting a query resolves to the next queued response for that
// table (default: empty success). RPC results are configured per function.
import { vi } from 'vitest';

export function createMockSupabase() {
  const calls = [];
  const tableQueues = new Map();
  const rpcResults = new Map();

  function from(table) {
    const record = { table, ops: [] };
    calls.push(record);
    const proxy = new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === 'then') {
            const queue = tableQueues.get(table) ?? [];
            const next = queue.length ? queue.shift() : { data: [], error: null };
            const value = typeof next === 'function' ? next(record) : next;
            return (resolve, reject) => Promise.resolve(value).then(resolve, reject);
          }
          return (...args) => {
            record.ops.push([prop, args]);
            return proxy;
          };
        },
      },
    );
    return proxy;
  }

  const rpc = vi.fn(async (fn, args) => {
    const result = rpcResults.get(fn);
    if (typeof result === 'function') return result(args);
    return result ?? { data: [], error: null };
  });

  return {
    client: { from, rpc },
    calls,
    rpc,
    /** Queue responses for successive queries against a table. */
    queue(table, ...responses) {
      tableQueues.set(table, [...(tableQueues.get(table) ?? []), ...responses]);
    },
    setRpc(fn, result) {
      rpcResults.set(fn, result);
    },
    /** All recorded queries on a table that used a given builder method. */
    queriesWith(table, method) {
      return calls.filter((c) => c.table === table && c.ops.some(([m]) => m === method));
    },
    reset() {
      calls.length = 0;
      tableQueues.clear();
      rpcResults.clear();
      rpc.mockClear();
    },
  };
}

export const opArgs = (record, method) => record.ops.filter(([m]) => m === method).map(([, args]) => args);
