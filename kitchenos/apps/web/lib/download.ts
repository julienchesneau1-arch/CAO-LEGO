/** Téléchargements locaux (Blob) — aucun envoi réseau. */
export function downloadBytes(bytes: Uint8Array | string, filename: string, mime: string): void {
  const part: BlobPart = typeof bytes === 'string' ? bytes : (() => {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return copy.buffer;
  })();
  const url = URL.createObjectURL(new Blob([part], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Contrôles d'entrée de fichier : type MIME déclaré + extension + taille. */
export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;
export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export function checkJsonFile(f: File): string | null {
  if (f.size > IMPORT_MAX_BYTES) return `Fichier trop volumineux (${Math.round(f.size / 1024)} Ko > 2 Mo).`;
  if (!f.name.toLowerCase().endsWith('.json') || !(f.type === '' || f.type === 'application/json')) return 'Fichier JSON attendu (.json).';
  return null;
}

export function checkImageFile(f: File): string | null {
  if (f.size > IMAGE_MAX_BYTES) return 'Image trop volumineuse (> 10 Mo).';
  if (!(IMAGE_TYPES as readonly string[]).includes(f.type)) return 'Formats acceptés : PNG, JPEG, WebP.';
  return null;
}
