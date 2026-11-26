// TanStack Start seroval node-tree encoder/decoder (MERAKI_API.md §8.2)

const CONSTANTS = [null, undefined, true, false, -0, Infinity, -Infinity, NaN];

const ESCAPES = {
  '"': '\\"',
  '\\': '\\\\',
  '\n': '\\n',
  '\r': '\\r',
  '\b': '\\b',
  '\t': '\\t',
  '\f': '\\f',
  '<': '\\x3C',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

const UNESCAPES = { n: '\n', r: '\r', b: '\b', t: '\t', f: '\f' };

export function escapeSerovalString(str) {
  return String(str).replace(/["\\\n\r\b\t\f<\u2028\u2029]/g, (ch) => ESCAPES[ch]);
}

export function unescapeSerovalString(str) {
  return String(str).replace(/\\(x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|[\s\S])/g, (_, esc) => {
    if (esc.length > 1) return String.fromCharCode(parseInt(esc.slice(1), 16));
    return UNESCAPES[esc] ?? esc;
  });
}

export function encodeServerFnPayload(data) {
  let nextId = 0;
  const encodeNode = (val) => {
    if (val === null) return { t: 2, s: 0 };
    if (val === undefined) return { t: 2, s: 1 };
    if (typeof val === 'boolean') return { t: 2, s: val ? 2 : 3 };
    if (typeof val === 'number') {
      if (!Number.isFinite(val)) throw new Error(`Non-finite number in server fn payload: ${val}`);
      return { t: 0, s: val };
    }
    if (typeof val === 'string') return { t: 1, s: escapeSerovalString(val) };
    if (Array.isArray(val)) {
      const i = nextId++;
      return { t: 9, i, a: val.map(encodeNode), o: 0 };
    }
    if (typeof val === 'object') {
      const i = nextId++;
      const keys = Object.keys(val);
      return {
        t: 10,
        i,
        p: { k: keys.map(escapeSerovalString), v: keys.map((k) => encodeNode(val[k])) },
        o: 0,
      };
    }
    throw new Error(`Unsupported seroval payload type: ${typeof val}`);
  };
  return { t: encodeNode({ data }), f: 127, m: [] };
}

export function decodeSerovalTree(node) {
  const refs = new Map();
  const read = (n) => {
    if (n == null) return undefined;
    switch (n.t) {
      case 0: return n.s;
      case 1: return unescapeSerovalString(n.s);
      case 2:
        if (!(n.s in CONSTANTS)) throw new Error(`Unknown seroval constant: ${n.s}`);
        return CONSTANTS[n.s];
      case 4:
        if (!refs.has(n.i)) throw new Error(`Dangling seroval ref: ${n.i}`);
        return refs.get(n.i);
      case 9: {
        const arr = [];
        refs.set(n.i, arr);
        for (const item of n.a) arr.push(read(item));
        return arr;
      }
      case 10:
      case 11: {
        const obj = {};
        refs.set(n.i, obj);
        n.p.k.forEach((rawKey, idx) => {
          Object.defineProperty(obj, unescapeSerovalString(rawKey), {
            value: read(n.p.v[idx]),
            enumerable: true,
            writable: true,
            configurable: true,
          });
        });
        return obj;
      }
      default:
        throw new Error(`Unsupported seroval node type: ${n.t}`);
    }
  };
  return read(node);
}

export function decodeServerFnResponse(body) {
  const parsed = decodeSerovalTree(body);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Malformed server function response');
  }
  return { result: parsed.result, error: parsed.error };
}
