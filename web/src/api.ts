export interface StockRow {
  sku_id: string;
  sku_name: string;
  location_id: string;
  location_name: string;
  on_hand: number;
  reserved: number;
  quarantine: number;
  atp: number;
  min_stock: number;
  sold_7d: number | null;
  days_of_inventory: number | null;
  low_stock: boolean;
}

export interface ScanAnomaly {
  id: number;
  serial_code: string;
  region: string | null;
  at: string;
  reason: string | null;
  allocated_region: string | null;
}

export interface SyncConflict {
  id: number;
  serial_code: string;
  pos_txn_id: string;
  order_id: string;
  resolution: string;
  created_at: string;
}

export interface CommandCenterData {
  stock: StockRow[];
  anomalies: ScanAnomaly[];
  conflicts: SyncConflict[];
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch("/api" + path, {
    ...init,
    headers: { ...(init.body ? { "content-type": "application/json" } : {}), ...init.headers },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? "Permintaan tidak berhasil.");
  return result as T;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

export function formatWhen(value: string): string {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}
