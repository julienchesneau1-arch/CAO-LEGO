'use client';
/**
 * Plan 2D SVG dérivé du même modèle que le PDF (analyzeRoom). Repère géométrique y-haut,
 * converti en SVG y-bas par une seule transformation. Zoom : boutons et clavier (+/−/0).
 */
import { useLayoutEffect, useMemo, useState } from 'react';
import type { Room } from '@kitchenos/domain';
import { valueOrNull } from '@kitchenos/domain';
import { add, placeSpanOnWall, scale, wallRectangle } from '@kitchenos/geometry';
import type { Vec2 } from '@kitchenos/geometry';
import { analyzeRoom } from '@kitchenos/rules';

declare global {
  interface Window {
    __kosInputAt?: number | undefined;
    __kosLatencies?: number[];
  }
}

const ZOOMS = [0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8] as const;
const fmt = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export function PlanSvg({ room }: { room: Room }) {
  const analysis = useMemo(() => analyzeRoom(room), [room]);
  const [zoomIndex, setZoomIndex] = useState(2);
  const zoom = ZOOMS[zoomIndex]!;

  // Instrumentation de latence saisie → rendu (mesure p95, PRD §9). Lecture seule par l'E2E.
  useLayoutEffect(() => {
    if (typeof window === 'undefined' || window.__kosInputAt === undefined) return;
    (window.__kosLatencies ??= []).push(performance.now() - window.__kosInputAt);
    window.__kosInputAt = undefined;
  }, [room]);

  const pts = analysis.trace.points;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = pts.length ? Math.min(...xs) : 0;
  const maxX = pts.length ? Math.max(...xs) : 4000;
  const minY = pts.length ? Math.min(...ys) : 0;
  const maxY = pts.length ? Math.max(...ys) : 3000;
  const pad = Math.max(maxX - minX, maxY - minY, 1000) * 0.15;
  const w = (maxX - minX + 2 * pad) / zoom;
  const h = (maxY - minY + 2 * pad) / zoom;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const viewBox = `${cx - w / 2} ${-(cy + h / 2)} ${w} ${h}`;
  const S = (v: Vec2) => ({ x: v.x, y: -v.y }); // géométrie (y-haut) → SVG (y-bas)
  const unit = Math.max(maxX - minX, maxY - minY, 1000) / 34 / zoom; // taille de texte relative (≈ 11 px à 100 %)

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === '+' || e.key === '=') setZoomIndex((i) => Math.min(ZOOMS.length - 1, i + 1));
    else if (e.key === '-') setZoomIndex((i) => Math.max(0, i - 1));
    else if (e.key === '0') setZoomIndex(2);
    else return;
    e.preventDefault();
  };

  const t = analysis.trace;
  return (
    <figure className="panel">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-sm font-semibold">Plan (vue de dessus)</figcaption>
        <div className="flex items-center gap-1" role="group" aria-label="Zoom du plan">
          <button type="button" className="btn" onClick={() => setZoomIndex((i) => Math.max(0, i - 1))} aria-label="Dézoomer">−</button>
          <span className="w-14 text-center text-xs tabular-nums" aria-live="polite">{Math.round(zoom * 100)} %</span>
          <button type="button" className="btn" onClick={() => setZoomIndex((i) => Math.min(ZOOMS.length - 1, i + 1))} aria-label="Zoomer">+</button>
          <button type="button" className="btn" onClick={() => setZoomIndex(2)}>Ajuster</button>
        </div>
      </div>
      <svg
        data-testid="plan"
        role="img"
        aria-label={`Plan de la pièce : ${room.walls.length} murs, ${t.status === 'closed' ? 'contour fermé' : t.status === 'not_closed' ? `écart de fermeture ${fmt(t.closureErrorMm ?? 0)} mm` : 'relevé incomplet'}`}
        tabIndex={0}
        onKeyDown={onKey}
        viewBox={viewBox}
        className="h-[46vh] min-h-[260px] w-full touch-none rounded bg-stone-50"
      >
        {analysis.area.ok && (
          <polygon points={pts.slice(0, -1).map((p) => `${p.x},${-p.y}`).join(' ')} fill="#efe3d0" opacity={0.6} />
        )}
        {room.walls.map((wall, i) => {
          const f = analysis.frames[i];
          if (!f) return null;
          const a = S(f.start);
          const b = S(f.end);
          const mid = S(add(scale(add(f.start, f.end), 0.5), scale(f.inward, -unit * 1.6)));
          let ang = (-Math.atan2(f.dir.y, f.dir.x) * 180) / Math.PI;
          if (ang > 90 || ang <= -90) ang += 180;
          const L = valueOrNull(wall.lengthMm);
          return (
            <g key={wall.id} data-testid={`wall-${wall.id}`}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#1f1d1a" strokeWidth={unit * 0.22} strokeLinecap="round" />
              <text x={mid.x} y={mid.y} fontSize={unit} textAnchor="middle" dominantBaseline="middle" transform={`rotate(${ang} ${mid.x} ${mid.y})`} fill={L === null ? '#b91c1c' : '#1f1d1a'}>
                {wall.label} · {L === null ? '?' : `${fmt(L)} mm`}
              </text>
            </g>
          );
        })}
        {room.openings.map((o) => {
          const f = analysis.frames[room.walls.findIndex((x) => x.id === o.wallId)];
          const off = valueOrNull(o.offsetMm);
          const ow = valueOrNull(o.widthMm);
          if (!f || off === null || ow === null) return null;
          const sp = placeSpanOnWall(f, off, ow);
          if (!sp.ok) return null;
          const a = S(sp.from);
          const b = S(sp.to);
          return (
            <g key={o.id} data-testid={`opening-${o.id}`}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#faf8f4" strokeWidth={unit * 0.9} />
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#1d4ed8" strokeWidth={unit * 0.3} />
            </g>
          );
        })}
        {room.obstacles.map((ob) => {
          const f = analysis.frames[room.walls.findIndex((x) => x.id === ob.placement.wallId)];
          const off = valueOrNull(ob.placement.offsetMm);
          const ow = valueOrNull(ob.widthMm);
          const od = valueOrNull(ob.depthMm);
          if (!f || off === null || ow === null || od === null || !placeSpanOnWall(f, off, ow).ok) return null;
          const poly = wallRectangle(f, off, ow, od).map(S);
          return <polygon key={ob.id} points={poly.map((p) => `${p.x},${p.y}`).join(' ')} fill="#fde68a" stroke="#a16207" strokeWidth={unit * 0.1} />;
        })}
        {t.status === 'not_closed' && pts.length > 1 && (
          <g data-testid="closure-gap">
            <line x1={S(pts[pts.length - 1]!).x} y1={S(pts[pts.length - 1]!).y} x2={S(pts[0]!).x} y2={S(pts[0]!).y} stroke="#b91c1c" strokeWidth={unit * 0.25} strokeDasharray={`${unit / 2} ${unit / 4}`} />
            {/* Repères aux deux extrémités : l'écart reste visible même s'il est petit devant la pièce. */}
            <circle cx={S(pts[pts.length - 1]!).x} cy={S(pts[pts.length - 1]!).y} r={unit * 0.45} fill="none" stroke="#b91c1c" strokeWidth={unit * 0.15} />
            <circle cx={S(pts[0]!).x} cy={S(pts[0]!).y} r={unit * 0.45} fill="none" stroke="#b91c1c" strokeWidth={unit * 0.15} />
          </g>
        )}
        {pts[0] && <circle cx={S(pts[0]).x} cy={S(pts[0]).y} r={unit * 0.4} fill="#8c5f31"><title>Origine (début du Mur 1)</title></circle>}
      </svg>
      <p className="mt-2 text-xs text-stone-600">
        {t.status === 'closed' && analysis.area.ok && <>Surface : <strong data-testid="area">{(analysis.area.areaMm2 / 1e6).toFixed(2).replace('.', ',')} m²</strong>. </>}
        {t.status === 'not_closed' && (
          <strong className="text-red-700" data-testid="closure">Écart de fermeture : {fmt(t.closureErrorMm ?? 0)} mm — non corrigé. </strong>
        )}
        {t.status === 'incomplete' && <strong className="text-red-700">Relevé incomplet : tracé interrompu au mur {(t.firstUnknownIndex ?? 0) + 1}. </strong>}
        Cotes = valeurs saisies. Zoom : touches + / − / 0 sur le plan.
      </p>
    </figure>
  );
}
