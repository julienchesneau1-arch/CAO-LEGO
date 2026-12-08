/**
 * Dépôt de projets en mémoire — implémentation de référence du contrat d'API candidat
 * (PRD V3 §5) sans réseau : POST projects, GET projects/:id, PATCH projects/:id/revisions.
 * Codes : 201/200 succès, 403 tenant, 404 absent, 409 révision obsolète, 422 données invalides.
 * Révisions immuables (gel profond). Clé d'idempotence obligatoire sur les commandes.
 */
import { canonicalJson, contentChecksum, deepFreeze, sha256Hex } from './canonical';
import type { IsoDateTime, Project, ProjectOrigin, Revision } from './model';
import { parseProjectContent } from './validate';
import type { Issue } from './validate';

export type StoreResult<T> =
  | { readonly status: 200 | 201; readonly value: T; readonly replayed: boolean }
  | { readonly status: 403 | 404; readonly error: string }
  | { readonly status: 409; readonly error: 'stale_revision'; readonly currentRevision: number }
  | { readonly status: 422; readonly error: string; readonly issues: readonly Issue[] };

interface IdemEntry {
  readonly fingerprint: string;
  readonly result: StoreResult<Project>;
}

export interface Clock {
  now(): IsoDateTime;
}

export interface IdGenerator {
  next(): string;
}

export class InMemoryProjectStore {
  private readonly projects = new Map<string, Project>();
  private readonly revisions = new Map<string, Revision[]>();
  private readonly idem = new Map<string, IdemEntry>();

  constructor(
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async create(cmd: {
    tenantId: string;
    origin: ProjectOrigin;
    content: unknown;
    idempotencyKey: string;
  }): Promise<StoreResult<Project>> {
    const fp = await sha256Hex(canonicalJson({ op: 'create', t: cmd.tenantId, o: cmd.origin, c: cmd.content }));
    const replay = this.replay(`${cmd.tenantId}:${cmd.idempotencyKey}`, fp);
    if (replay) return replay;
    const parsed = parseProjectContent(cmd.content);
    if (!parsed.ok) return { status: 422, error: 'invalid_content', issues: parsed.issues };
    const now = this.clock.now();
    const id = this.ids.next();
    const content = deepFreeze(structuredClone(parsed.value));
    const project: Project = deepFreeze({
      id,
      tenantId: cmd.tenantId,
      origin: cmd.origin,
      createdAt: now,
      updatedAt: now,
      revision: 1,
      content,
    });
    this.projects.set(id, project);
    this.revisions.set(id, [
      deepFreeze({ projectId: id, revision: 1, createdAt: now, content, contentChecksum: await contentChecksum(content) }),
    ]);
    const result: StoreResult<Project> = { status: 201, value: project, replayed: false };
    this.idem.set(`${cmd.tenantId}:${cmd.idempotencyKey}`, { fingerprint: fp, result });
    return result;
  }

  get(tenantId: string, id: string): StoreResult<Project> {
    const p = this.projects.get(id);
    if (!p) return { status: 404, error: 'not_found' };
    if (p.tenantId !== tenantId) return { status: 403, error: 'forbidden' };
    return { status: 200, value: p, replayed: false };
  }

  async commitRevision(cmd: {
    tenantId: string;
    projectId: string;
    expectedRevision: number;
    content: unknown;
    idempotencyKey: string;
  }): Promise<StoreResult<Project>> {
    const key = `${cmd.tenantId}:${cmd.idempotencyKey}`;
    const fp = await sha256Hex(
      canonicalJson({ op: 'patch', p: cmd.projectId, e: cmd.expectedRevision, c: cmd.content }),
    );
    const replay = this.replay(key, fp);
    if (replay) return replay;
    const current = this.get(cmd.tenantId, cmd.projectId);
    if (current.status !== 200) return current;
    if (cmd.expectedRevision !== current.value.revision) {
      return { status: 409, error: 'stale_revision', currentRevision: current.value.revision };
    }
    const parsed = parseProjectContent(cmd.content);
    if (!parsed.ok) return { status: 422, error: 'invalid_content', issues: parsed.issues };
    const now = this.clock.now();
    const content = deepFreeze(structuredClone(parsed.value));
    const next: Project = deepFreeze({
      ...current.value,
      revision: current.value.revision + 1,
      updatedAt: now,
      content,
    });
    this.projects.set(next.id, next);
    this.revisions.get(next.id)!.push(
      deepFreeze({
        projectId: next.id,
        revision: next.revision,
        createdAt: now,
        content,
        contentChecksum: await contentChecksum(content),
      }),
    );
    const result: StoreResult<Project> = { status: 200, value: next, replayed: false };
    this.idem.set(key, { fingerprint: fp, result });
    return result;
  }

  listRevisions(tenantId: string, projectId: string): readonly Revision[] | null {
    const p = this.get(tenantId, projectId);
    if (p.status !== 200) return null;
    return [...(this.revisions.get(projectId) ?? [])];
  }

  private replay(key: string, fingerprint: string): StoreResult<Project> | null {
    const hit = this.idem.get(key);
    if (!hit) return null;
    if (hit.fingerprint !== fingerprint) {
      return {
        status: 422,
        error: 'idempotency_key_reuse',
        issues: [{ path: '$', code: 'idempotency_key_reuse', message: 'clé réutilisée avec une charge différente' }],
      };
    }
    return hit.result.status === 200 || hit.result.status === 201 ? { ...hit.result, replayed: true } : hit.result;
  }
}
