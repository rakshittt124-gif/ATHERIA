import { query, type Db } from '../db/pool.js';

export function audit(actorId: string | null, action: string, entity: string, entityId: string | null, detail?: unknown, db?: Db) {
  return query(
    'insert into audit_log(actor_id, action, entity, entity_id, detail) values ($1,$2,$3,$4,$5)',
    [actorId, action, entity, entityId, detail ? JSON.stringify(detail) : null],
    db
  );
}
