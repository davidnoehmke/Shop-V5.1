export const models = [
  {name: 'CX91', manufacturer: 'Barrina', width: 60, depth: 35, height: 150, levels: 5, slots: 3, watts: 100},
  {name: 'CX83Z', manufacturer: 'Barrina', width: 40, depth: 30, height: 150, levels: 4, slots: 2, watts: 30},
];
export type RackSpec = (typeof models)[number];
export type CustomRack = RackSpec & {price?: number; url?: string};
export type Plan = {model: number; rows: number[][]; custom?: CustomRack; lights?: boolean[]};
const integer = (value: unknown, min: number, max: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
const nameValid = (value: unknown) =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= 80;
function validUrl(value: unknown) {
  if (typeof value !== 'string' || value.length > 500) return false;
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password; } catch { return false; }
}
export function validCustom(value: unknown): value is CustomRack {
  if (!value || typeof value !== 'object') return false;
  const r = value as CustomRack;
  return nameValid(r.manufacturer) && nameValid(r.name) &&
    integer(r.width, 20, 200) && integer(r.depth, 15, 100) &&
    integer(r.height, 30, 250) && integer(r.levels, 1, 8) &&
    integer(r.slots, 1, 8) && integer(r.watts, 0, 2000) &&
    (r.price === undefined || (typeof r.price === 'number' && Number.isFinite(r.price) && r.price >= 0 && r.price <= 100000)) &&
    (r.url === undefined || validUrl(r.url));
}
export function rackSpec(plan: Plan): RackSpec | undefined {
  if (!plan || !Number.isInteger(plan.model)) return undefined;
  if (plan.model === 2) return validCustom(plan.custom) ? plan.custom : undefined;
  return plan.custom === undefined ? models[plan.model] : undefined;
}
export function valid(plan: Plan) {
  const spec = rackSpec(plan);
  return (
    !!spec &&
    Array.isArray(plan.rows) &&
    plan.rows.length === spec.levels &&
    (plan.lights === undefined || (Array.isArray(plan.lights) &&
      plan.lights.length === spec.levels && plan.lights.every((v) => typeof v === 'boolean'))) &&
    plan.rows.every(
      (row) =>
        Array.isArray(row) &&
        row.length <= spec.slots &&
        row.every((id) => Number.isInteger(id) && id >= 2 && id < 32),
    )
  );
}
export function packs(plan: Plan) {
  if (!valid(plan)) throw Error('Ungültiger Plan');
  const counts = new Map<number, number>();
  // Custom racks are planning objects, never Shopify merchandise.
  if (plan.model < models.length) counts.set(plan.model, 1);
  for (const id of plan.rows.flat()) counts.set(id, (counts.get(id) || 0) + 1);
  return Array.from(counts, ([id, count]) => ({
    id, count, quantity: Math.ceil(count / 10),
  }));
}
export function blankPlan(model: number, custom?: CustomRack): Plan {
  const plan: Plan = {model, rows: [], ...(custom ? {custom} : {})};
  const spec = rackSpec(plan);
  if (!spec) throw Error('Ungültiges Regal');
  return {...plan, rows: Array.from({length: spec.levels}, () => []),
    lights: Array(spec.levels).fill(spec.watts > 0)};
}
export function readCustomCatalog(raw: string | null): CustomRack[] {
  try {
    const value: unknown = JSON.parse(raw || '[]');
    return Array.isArray(value) ? value.filter(validCustom).slice(0, 20) : [];
  } catch {
    return [];
  }
}
