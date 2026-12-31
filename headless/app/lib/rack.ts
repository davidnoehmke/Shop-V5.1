export const models = [
  {
    name: 'CX91',
    manufacturer: 'Barrina',
    width: 60,
    depth: 35,
    height: 150,
    levels: 5,
    slots: 3,
    watts: 100,
  },
  {
    name: 'CX83Z',
    manufacturer: 'Barrina',
    width: 40,
    depth: 30,
    height: 150,
    levels: 4,
    slots: 2,
    watts: 30,
  },
];
export type RackSpec = (typeof models)[number];
export type CustomRack = RackSpec & {price?: number; url?: string};
export const MAX_RACKS_PER_PLAN = 10;
export type Plan = {
  model: number;
  rows: number[][];
  custom?: CustomRack;
  lights?: boolean[];
  rackCount?: number;
};
export type AvailableSpace = {
  width: number;
  depth: number;
  height: number;
  gap: number;
};
export const rackCount = (plan: Plan) => plan.rackCount ?? 1;
const integer = (value: unknown, min: number, max: number) =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= min &&
  value <= max;
const nameValid = (value: unknown) =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= 80;
function validUrl(value: unknown) {
  if (typeof value !== 'string' || value.length > 500) return false;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password;
  } catch {
    return false;
  }
}
export function validSpace(value: unknown): value is AvailableSpace {
  if (!value || typeof value !== 'object') return false;
  const s = value as AvailableSpace;
  return (
    integer(s.width, 20, 2000) &&
    integer(s.depth, 15, 500) &&
    integer(s.height, 30, 500) &&
    integer(s.gap, 0, 100)
  );
}
export function compareRackFit(space: AvailableSpace, spec: RackSpec) {
  if (!validSpace(space)) return null;
  const fits = spec.depth <= space.depth && spec.height <= space.height;
  const max = fits
    ? Math.floor((space.width + space.gap) / (spec.width + space.gap))
    : 0;
  const occupied = max ? max * spec.width + (max - 1) * space.gap : 0;
  return {
    max,
    occupied,
    remaining: space.width - occupied,
    positions: max * spec.levels * spec.slots,
    planned: Math.min(MAX_RACKS_PER_PLAN, max),
  };
}
export function validCustom(value: unknown): value is CustomRack {
  if (!value || typeof value !== 'object') return false;
  const r = value as CustomRack;
  return (
    nameValid(r.manufacturer) &&
    nameValid(r.name) &&
    integer(r.width, 20, 200) &&
    integer(r.depth, 15, 100) &&
    integer(r.height, 30, 250) &&
    integer(r.levels, 1, 8) &&
    integer(r.slots, 1, 8) &&
    integer(r.watts, 0, 2000) &&
    (r.price === undefined ||
      (typeof r.price === 'number' &&
        Number.isFinite(r.price) &&
        r.price >= 0 &&
        r.price <= 100000)) &&
    (r.url === undefined || validUrl(r.url))
  );
}
export function rackSpec(plan: Plan): RackSpec | undefined {
  if (!plan || !Number.isInteger(plan.model)) return undefined;
  if (plan.model === 2)
    return validCustom(plan.custom) ? plan.custom : undefined;
  return plan.custom === undefined ? models[plan.model] : undefined;
}
export function valid(plan: Plan) {
  const spec = rackSpec(plan);
  return (
    !!spec &&
    (plan.rackCount === undefined ||
      integer(plan.rackCount, 1, MAX_RACKS_PER_PLAN)) &&
    Array.isArray(plan.rows) &&
    plan.rows.length === spec.levels &&
    (plan.lights === undefined ||
      (Array.isArray(plan.lights) &&
        plan.lights.length === spec.levels &&
        plan.lights.every((v) => typeof v === 'boolean'))) &&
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
  if (plan.model < models.length) counts.set(plan.model, rackCount(plan));
  for (const id of plan.rows.flat())
    counts.set(id, (counts.get(id) || 0) + rackCount(plan));
  return Array.from(counts, ([id, count]) => ({
    id,
    count,
    quantity: id < models.length ? count : Math.ceil(count / 10),
  }));
}
export function blankPlan(model: number, custom?: CustomRack): Plan {
  const plan: Plan = {model, rows: [], ...(custom ? {custom} : {})};
  const spec = rackSpec(plan);
  if (!spec) throw Error('Ungültiges Regal');
  return {
    ...plan,
    rows: Array.from({length: spec.levels}, () => []),
    lights: Array(spec.levels).fill(spec.watts > 0),
  };
}
export function readCustomCatalog(raw: string | null): CustomRack[] {
  try {
    const value: unknown = JSON.parse(raw || '[]');
    return Array.isArray(value) ? value.filter(validCustom).slice(0, 20) : [];
  } catch {
    return [];
  }
}
