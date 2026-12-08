/**
 * Sérialisation canonique (clés triées, sans espaces) et empreinte SHA-256.
 * Sert à lier un export (PDF/JSON) à une révision exacte du contenu.
 */

export function canonicalJson(value: unknown): string {
  return serialize(value, '$');
}

function serialize(v: unknown, path: string): string {
  if (v === null) return 'null';
  switch (typeof v) {
    case 'boolean':
      return v ? 'true' : 'false';
    case 'number':
      if (!Number.isFinite(v)) throw new TypeError(`Nombre non fini à ${path}`);
      return JSON.stringify(v);
    case 'string':
      return JSON.stringify(v);
    case 'object': {
      if (Array.isArray(v)) {
        return `[${v.map((x, i) => serialize(x, `${path}[${i}]`)).join(',')}]`;
      }
      const obj = v as Record<string, unknown>;
      const keys = Object.keys(obj)
        .filter((k) => obj[k] !== undefined)
        .sort();
      return `{${keys.map((k) => `${JSON.stringify(k)}:${serialize(obj[k], `${path}.${k}`)}`).join(',')}}`;
    }
    default:
      throw new TypeError(`Type non sérialisable (${typeof v}) à ${path}`);
  }
}

export async function sha256Hex(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  // Copie dans un ArrayBuffer dédié : exigence de typage de SubtleCrypto.digest.
  const buf = new Uint8Array(bytes.byteLength);
  buf.set(bytes);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function contentChecksum(content: unknown): Promise<string> {
  return `sha256:${await sha256Hex(canonicalJson(content))}`;
}

export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const k of Object.keys(value as object)) {
      deepFreeze((value as Record<string, unknown>)[k]);
    }
  }
  return value;
}
