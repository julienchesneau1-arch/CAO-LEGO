/**
 * Rendu PDF déterministe du Passport (pdf-lib, polices standard, dates figées).
 * Mêmes entrées → mêmes octets : vérifié par empreinte « golden » en test.
 * Les cotes imprimées sont les valeurs SAISIES (relevé), jamais des valeurs recalculées.
 */
import { PDFDocument, StandardFonts, rgb, degrees, LineCapStyle } from 'pdf-lib';
import type { PDFFont, PDFPage, RGB } from 'pdf-lib';
import type { ProjectContent, Room } from '@kitchenos/domain';
import { valueOrNull } from '@kitchenos/domain';
import { add, placeSpanOnWall, scale as vscale, wallRectangle } from '@kitchenos/geometry';
import type { Vec2 } from '@kitchenos/geometry';
import { analyzeRoom } from '@kitchenos/rules';
import type { RuleResult } from '@kitchenos/rules';
import type { PassportSnapshot } from './snapshot';

const PAGE: [number, number] = [841.89, 595.28]; // A4 paysage
const MARGIN = 40;
const PT_PER_MM = 72 / 25.4;
export const PRINT_SCALES = [10, 20, 25, 50, 75, 100, 150, 200] as const;

const INK = rgb(0.12, 0.12, 0.12);
const MUTED = rgb(0.4, 0.4, 0.4);
const RED = rgb(0.75, 0.1, 0.1);
const BLUE = rgb(0.1, 0.3, 0.7);
const AMBER = rgb(0.65, 0.4, 0.0);

/** Remplace les caractères hors WinAnsi (polices standard PDF) ; jamais d'exception de rendu. */
function makeSanitizer(font: PDFFont): (s: string) => string {
  const supported = new Set(font.getCharacterSet());
  const map: Record<string, string> = { '≤': '<=', '≥': '>=', '−': '-', 'Δ': 'd', '→': '->', ' ': ' ', ' ': ' ' };
  return (s) =>
    Array.from(s, (ch) => {
      const m = map[ch] ?? ch;
      return Array.from(m).every((c) => supported.has(c.codePointAt(0)!)) ? m : '?';
    }).join('');
}

const fmtInt = (n: number): string => {
  const s = Math.round(n).toString();
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
};
const fmtArea = (mm2: number): string => (mm2 / 1e6).toFixed(2).replace('.', ',');

function budgetLine(snapshot: PassportSnapshot): string {
  const e = snapshot.budget.envelope;
  if (e.kind === 'unknown') return `Budget déclaré : inconnu (${e.unknownReason}). Aucun montant supposé.`;
  const v = e.value;
  const eur = (c: number) => `${fmtInt(c / 100)} EUR`;
  const scope = snapshot.budget.scopeIncluded.length ? ` — postes déclarés inclus : ${snapshot.budget.scopeIncluded.join(', ')}` : '';
  return v.mode === 'amount'
    ? `Budget déclaré : ${eur(v.amountCents)} ${v.taxBasis} (déclaratif, pas un devis)${scope}.`
    : `Budget déclaré : ${eur(v.minCents)} à ${eur(v.maxCents)} ${v.taxBasis} (déclaratif, pas un devis)${scope}.`;
}

interface Ctx {
  doc: PDFDocument;
  font: PDFFont;
  bold: PDFFont;
  clean: (s: string) => string;
}

function text(ctx: Ctx, page: PDFPage, s: string, x: number, y: number, size = 10, opts: { bold?: boolean; color?: RGB; rotate?: number } = {}) {
  page.drawText(ctx.clean(s), {
    x,
    y,
    size,
    font: opts.bold ? ctx.bold : ctx.font,
    color: opts.color ?? INK,
    ...(opts.rotate !== undefined ? { rotate: degrees(opts.rotate) } : {}),
  });
}

/** Retour à la ligne glouton, O(nombre de mots). */
function wrap(ctx: Ctx, s: string, size: number, width: number): string[] {
  const words = ctx.clean(s).split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const cand = cur ? `${cur} ${w}` : w;
    if (ctx.font.widthOfTextAtSize(cand, size) > width && cur) {
      lines.push(cur);
      cur = w;
    } else cur = cand;
  }
  if (cur) lines.push(cur);
  return lines;
}

function header(ctx: Ctx, page: PDFPage, title: string, snapshot: PassportSnapshot) {
  text(ctx, page, 'KitchenOS — Passport (dossier de préparation)', MARGIN, PAGE[1] - MARGIN, 9, { color: MUTED });
  text(ctx, page, title, MARGIN, PAGE[1] - MARGIN - 22, 16, { bold: true });
  text(ctx, page, `Projet : ${snapshot.projectName}`, MARGIN, PAGE[1] - MARGIN - 40, 10);
}

function footer(ctx: Ctx, page: PDFPage, snapshot: PassportSnapshot, i: number, n: number) {
  text(
    ctx,
    page,
    `Révision ${snapshot.revision} · ${snapshot.contentChecksum} · généré ${snapshot.generatedAt} · page ${i}/${n}`,
    MARGIN,
    20,
    7,
    { color: MUTED },
  );
}

/* ------------------------------- Plan ------------------------------- */

export function chooseScale(widthMm: number, heightMm: number, boxPt: { w: number; h: number }): { denominator: number; standard: boolean } {
  for (const s of PRINT_SCALES) {
    if ((widthMm / s) * PT_PER_MM <= boxPt.w && (heightMm / s) * PT_PER_MM <= boxPt.h) return { denominator: s, standard: true };
  }
  const fit = Math.max((widthMm * PT_PER_MM) / boxPt.w, (heightMm * PT_PER_MM) / boxPt.h);
  return { denominator: Math.ceil(fit), standard: false };
}

function drawPlan(ctx: Ctx, page: PDFPage, room: Room) {
  const analysis = analyzeRoom(room);
  const pts = analysis.trace.points;
  const box = { x: MARGIN + 20, y: 90, w: PAGE[0] - 2 * MARGIN - 40, h: PAGE[1] - 90 - 110 };
  if (pts.length < 2) {
    text(ctx, page, 'Plan non traçable : la première cote de mur est inconnue.', box.x, box.y + box.h / 2, 12, { color: RED });
    return;
  }
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const w = Math.max(1, Math.max(...xs) - minX);
  const h = Math.max(1, Math.max(...ys) - minY);
  const sc = chooseScale(w, h, { w: box.w, h: box.h });
  const k = PT_PER_MM / sc.denominator;
  const ox = box.x + (box.w - w * k) / 2;
  const oy = box.y + (box.h - h * k) / 2;
  const P = (v: Vec2) => ({ x: ox + (v.x - minX) * k, y: oy + (v.y - minY) * k });

  // Murs tracés (relevé), libellés avec la cote SAISIE.
  room.walls.forEach((wall, i) => {
    const f = analysis.frames[i];
    if (!f) return;
    const a = P(f.start);
    const b = P(f.end);
    page.drawLine({ start: a, end: b, thickness: 2.2, color: INK, lineCap: LineCapStyle.Round });
    const mid = vscale(add(f.start, f.end), 0.5);
    const outward = vscale(f.inward, -1);
    const labelAt = P(add(mid, vscale(outward, 14 / k)));
    let ang = (Math.atan2(f.dir.y, f.dir.x) * 180) / Math.PI;
    if (ang > 90 || ang <= -90) ang += 180;
    const L = valueOrNull(wall.lengthMm);
    const label = `${wall.label} : ${L === null ? '? (inconnu)' : `${fmtInt(L)} mm`}`;
    const tw = ctx.font.widthOfTextAtSize(ctx.clean(label), 8);
    const rad = (ang * Math.PI) / 180;
    text(ctx, page, label, labelAt.x - (Math.cos(rad) * tw) / 2, labelAt.y - (Math.sin(rad) * tw) / 2, 8, { rotate: ang, color: L === null ? RED : INK });
  });

  // Écart de fermeture : matérialisé, jamais refermé.
  const t = analysis.trace;
  if (t.status === 'not_closed' && t.closureErrorMm !== null) {
    const a = P(pts[pts.length - 1]!);
    const b = P(pts[0]!);
    page.drawLine({ start: a, end: b, thickness: 1.2, color: RED, dashArray: [3, 2] });
    text(ctx, page, `Écart de fermeture ${fmtInt(t.closureErrorMm)} mm — non corrigé`, (a.x + b.x) / 2 + 6, (a.y + b.y) / 2 + 6, 8, { color: RED, bold: true });
  }
  if (t.status === 'incomplete') {
    const last = P(pts[pts.length - 1]!);
    text(ctx, page, 'Tracé interrompu : cote ou angle inconnu', last.x + 6, last.y + 6, 8, { color: RED, bold: true });
  }

  // Ouvertures (seulement si placement valide ; sinon listées comme rejetées).
  for (const o of room.openings) {
    const f = analysis.frames[room.walls.findIndex((x) => x.id === o.wallId)];
    const off = valueOrNull(o.offsetMm);
    const ow = valueOrNull(o.widthMm);
    if (!f || off === null || ow === null) continue;
    const sp = placeSpanOnWall(f, off, ow);
    if (!sp.ok) continue;
    page.drawLine({ start: P(sp.from), end: P(sp.to), thickness: 5, color: rgb(1, 1, 1) });
    page.drawLine({ start: P(sp.from), end: P(sp.to), thickness: 1.6, color: BLUE });
    const at = P(add(vscale(add(sp.from, sp.to), 0.5), vscale(f.inward, 10 / k)));
    const sill = valueOrNull(o.sillHeightMm);
    text(ctx, page, `${o.id} ${fmtInt(ow)}${sill === null ? ' allège ?' : ''}${o.swing.kind === 'unknown' ? ' sens ?' : ''}`, at.x - 10, at.y, 7, { color: BLUE });
  }

  // Éléments fixes (rectangles adossés).
  for (const ob of room.obstacles) {
    const f = analysis.frames[room.walls.findIndex((x) => x.id === ob.placement.wallId)];
    const off = valueOrNull(ob.placement.offsetMm);
    const ow = valueOrNull(ob.widthMm);
    const od = valueOrNull(ob.depthMm);
    if (!f || off === null || ow === null || od === null) continue;
    if (!placeSpanOnWall(f, off, ow).ok) continue;
    const poly = wallRectangle(f, off, ow, od).map(P);
    poly.forEach((p, i) => page.drawLine({ start: p, end: poly[(i + 1) % poly.length]!, thickness: 0.8, color: AMBER }));
    const c = poly.reduce((acc, p) => ({ x: acc.x + p.x / poly.length, y: acc.y + p.y / poly.length }), { x: 0, y: 0 });
    text(ctx, page, ob.label, c.x - 12, c.y - 3, 6, { color: AMBER });
  }

  const scaleLabel = sc.standard
    ? `Échelle 1:${sc.denominator} sur A4 — les cotes saisies font foi, ne pas mesurer sur le plan.`
    : `Échelle ajustée (~1:${sc.denominator}) — non normalisée ; ne pas mesurer sur le plan.`;
  text(ctx, page, scaleLabel, MARGIN, 62, 8, { color: MUTED });
  text(ctx, page, 'Convention : vue de dessus, murs parcourus dans le sens trigonométrique, Mur 1 horizontal en bas à gauche. Bleu = ouvertures, ambre = éléments fixes, rouge = inconnu / écart.', MARGIN, 50, 7, { color: MUTED });
  const ceil = valueOrNull(room.ceilingHeightMm);
  text(ctx, page, `Hauteur sous plafond : ${ceil === null ? 'inconnue' : `${fmtInt(ceil)} mm`}`, MARGIN, 74, 8);
}

/* ------------------------------- Document ------------------------------- */

const STATUS_FR: Record<RuleResult['status'], string> = { PASS: 'PASS', FAIL: 'FAIL', UNKNOWN: 'INCONNU', NOT_APPLICABLE: 'N/A' };

export async function renderPassportPdf(snapshot: PassportSnapshot, content: ProjectContent): Promise<Uint8Array> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ctx: Ctx = { doc, font, bold, clean: makeSanitizer(font) };
  const fixed = new Date(snapshot.generatedAt);
  doc.setTitle(ctx.clean(`Passport ${snapshot.projectName} — révision ${snapshot.revision}`));
  doc.setSubject(snapshot.contentChecksum);
  doc.setKeywords([`revision:${snapshot.revision}`, `project:${snapshot.projectId}`, `schema:${snapshot.schema}`]);
  doc.setProducer(`${snapshot.generator.name} ${snapshot.generator.version}`);
  doc.setCreator(`${snapshot.generator.name} ${snapshot.generator.version}`);
  doc.setCreationDate(fixed);
  doc.setModificationDate(fixed);

  const pages: PDFPage[] = [];

  // Page 1 — Synthèse
  const p1 = doc.addPage(PAGE);
  pages.push(p1);
  header(ctx, p1, 'Synthèse', snapshot);
  let y = PAGE[1] - MARGIN - 70;
  const line = (s: string, size = 10, opts: { bold?: boolean; color?: RGB } = {}) => {
    for (const l of wrap(ctx, s, size, PAGE[0] - 2 * MARGIN)) {
      text(ctx, p1, l, MARGIN, y, size, opts);
      y -= size + 4;
    }
  };
  line(`Révision figée : ${snapshot.revision}    Empreinte du contenu : ${snapshot.contentChecksum}`, 9);
  line(`Généré le ${snapshot.generatedAt} par ${snapshot.generator.name} ${snapshot.generator.version} · règles ${snapshot.ruleset.id} ${snapshot.ruleset.version}`, 9, { color: MUTED });
  y -= 6;
  const d = snapshot.derived;
  line(
    d.areaMm2 !== null
      ? `Surface au sol (calculée depuis le relevé fermé) : ${fmtArea(d.areaMm2)} m²`
      : `Surface au sol : non calculée (${d.areaRefusal ?? 'motif inconnu'}).`,
    11,
    { bold: true },
  );
  if (d.closureErrorMm !== null) line(`Écart de fermeture du relevé : ${fmtInt(d.closureErrorMm)} mm`, 10);
  line(budgetLine(snapshot), 10);
  y -= 6;
  const c = snapshot.counts;
  line(`Contrôles locaux : ${c.PASS} PASS · ${c.FAIL} FAIL · ${c.UNKNOWN} INCONNU · ${c.NOT_APPLICABLE} N/A — aucun verdict global.`, 10, { bold: true });
  line(
    snapshot.technicalExportBlocked
      ? 'Export technique (ex. logiciel de conception) : BLOQUÉ tant que les points signalés ne sont pas levés. Le présent dossier reste utilisable.'
      : 'Aucun point bloquant pour un export technique n’a été détecté par les contrôles locaux (ce n’est pas une validation).',
    9,
    { color: snapshot.technicalExportBlocked ? RED : INK },
  );
  line(`Valeurs inconnues conservées comme inconnues : ${snapshot.unknowns.length}.`, 9);
  y -= 10;
  line('Avertissements', 11, { bold: true });
  for (const dsc of snapshot.disclaimers) line(`• ${dsc}`, 9);

  // Page 2 — Plan coté
  const p2 = doc.addPage(PAGE);
  pages.push(p2);
  header(ctx, p2, 'Plan coté (préliminaire)', snapshot);
  drawPlan(ctx, p2, content.room);

  // Pages 3+ — Éléments à vérifier
  let p = doc.addPage(PAGE);
  pages.push(p);
  header(ctx, p, 'Éléments à vérifier', snapshot);
  y = PAGE[1] - MARGIN - 70;
  const ensure = (need: number) => {
    if (y - need < 40) {
      p = doc.addPage(PAGE);
      pages.push(p);
      header(ctx, p, 'Éléments à vérifier (suite)', snapshot);
      y = PAGE[1] - MARGIN - 70;
    }
  };
  const toVerify = snapshot.results.filter((r) => r.status === 'FAIL' || r.status === 'UNKNOWN');
  if (toVerify.length === 0) {
    text(ctx, p, 'Aucun contrôle local en échec ou inconnu.', MARGIN, y, 10);
    y -= 16;
  }
  for (const r of toVerify) {
    const lines = wrap(ctx, `[${STATUS_FR[r.status]}] ${r.ruleId} (${r.subject.kind} ${r.subject.id}) — ${r.message}`, 9, PAGE[0] - 2 * MARGIN);
    ensure(lines.length * 13 + 4);
    for (const l of lines) {
      text(ctx, p, l, MARGIN, y, 9, { color: r.status === 'FAIL' ? RED : INK });
      y -= 13;
    }
    y -= 3;
  }
  ensure(40);
  y -= 8;
  text(ctx, p, 'Champs inconnus (chemin dans le modèle → motif)', MARGIN, y, 11, { bold: true });
  y -= 16;
  if (snapshot.unknowns.length === 0) {
    text(ctx, p, 'Aucun champ inconnu dans le modèle à cette révision.', MARGIN, y, 8, { color: MUTED });
    y -= 12;
  }
  for (const u of snapshot.unknowns) {
    ensure(14);
    text(ctx, p, `${u.path.replace(/^\$\./, '')} → ${u.reason}`, MARGIN, y, 8, { color: MUTED });
    y -= 12;
  }

  pages.forEach((pg, i) => footer(ctx, pg, snapshot, i + 1, pages.length));
  return doc.save({ useObjectStreams: false });
}
