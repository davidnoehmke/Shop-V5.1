export const models = [
  {name: 'CX91', width: 60, depth: 35, levels: 5, slots: 3, watts: 100},
  {name: 'CX83Z', width: 40, depth: 30, levels: 4, slots: 2, watts: 30},
];
export type Plan = {model: number; rows: number[][]};
export function valid(plan: Plan) {
  const spec = models[plan?.model];
  return (
    Number.isInteger(plan?.model) &&
    !!spec &&
    Array.isArray(plan.rows) &&
    plan.rows.length === spec.levels &&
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
  const counts = new Map<number, number>([[plan.model, 1]]);
  for (const id of plan.rows.flat()) counts.set(id, (counts.get(id) || 0) + 1);
  return Array.from(counts, ([id, count]) => ({
    id,
    count,
    quantity: Math.ceil(count / 10),
  }));
}
