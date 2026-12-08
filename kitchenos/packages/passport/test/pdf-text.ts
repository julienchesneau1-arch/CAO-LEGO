/**
 * Extraction minimale du texte d'un PDF produit par pdf-lib (flux FlateDecode, chaînes hex
 * `<…> Tj`). Outil de test uniquement : sans dépendance externe, pour vérifier que le PDF
 * contient bien la révision et l'empreinte annoncées.
 */
import { inflateSync } from 'node:zlib';

// Les polices standard PDF utilisent WinAnsiEncoding (≈ windows-1252), pas latin1.
const CP1252 = new TextDecoder('windows-1252');

export function pdfText(bytes: Uint8Array): string[] {
  const buf = Buffer.from(bytes);
  const out: string[] = [];
  let from = 0;
  for (;;) {
    const s = buf.indexOf('stream', from, 'latin1');
    if (s < 0) break;
    let start = s + 'stream'.length;
    if (buf[start] === 0x0d) start++;
    if (buf[start] === 0x0a) start++;
    const e = buf.indexOf('endstream', start, 'latin1');
    if (e < 0) break;
    const raw = buf.subarray(start, e);
    let decoded: string;
    try {
      decoded = inflateSync(raw).toString('latin1');
    } catch {
      decoded = raw.toString('latin1');
    }
    for (const m of decoded.matchAll(/<([0-9A-Fa-f]*)>\s*Tj/g)) {
      out.push(CP1252.decode(Buffer.from(m[1]!, 'hex')));
    }
    from = e + 'endstream'.length;
  }
  return out;
}

/** Métadonnées Info (non compressées) : /Subject, /Keywords… en clair ou en hex. */
export function pdfInfoRaw(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('latin1');
}
