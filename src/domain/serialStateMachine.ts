export const serialTransitions = {
  produced: ["in_warehouse", "quarantined"],
  in_warehouse: ["in_transit", "quarantined"],
  in_transit: ["at_partner", "at_store", "quarantined"],
  at_partner: ["in_transit", "at_store", "quarantined"],
  at_store: ["sold", "flagged", "quarantined"],
  sold: ["verified", "flagged"],
  verified: [],
  quarantined: [],
  flagged: [],
} as const;

export type SerialStatus = keyof typeof serialTransitions;

export function canTransition(from: string, to: string): to is SerialStatus {
  return from in serialTransitions && (serialTransitions[from as SerialStatus] as readonly string[]).includes(to);
}
