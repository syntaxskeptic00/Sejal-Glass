// Monotonic + random ID generator so two records created in the same millisecond
// can never collide (previously `prefix-${Date.now()}-${idx}` collided across
// concurrent/rapid uploads and broke PostgreSQL batch upserts).
let sequence = 0;

export function makeId(prefix: string): string {
  sequence = (sequence + 1) % 1_000_000_000;
  return `${prefix}-${Date.now().toString(36)}-${sequence.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}
