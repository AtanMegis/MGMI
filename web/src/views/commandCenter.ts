import { api, escapeHtml, formatWhen, type CommandCenterData, type StockRow } from "../api.js";

const formatNumber = (value: number | null, suffix = "") => value === null ? "—" : new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(value) + suffix;

export function renderCommandCenter(host: HTMLElement): void {
  host.innerHTML = [
    '<div class="page-heading"><div><h1>Command Center</h1><p>Pantau stok, jejak produk, dan aktivitas di seluruh lokasi.</p></div><button class="button button-quiet" id="refresh-command">Muat ulang data</button></div>',
    '<div id="command-state" class="inline-state" role="status">Memuat stok dan sinyal terbaru…</div>',
    '<div id="command-content" hidden></div>',
  ].join("");
  host.querySelector<HTMLButtonElement>("#refresh-command")!.addEventListener("click", () => loadData(host));
  void loadData(host);
}

async function loadData(host: HTMLElement): Promise<void> {
  const state = host.querySelector<HTMLElement>("#command-state")!;
  const content = host.querySelector<HTMLElement>("#command-content")!;
  state.textContent = "Memuat stok dan sinyal terbaru…";
  state.hidden = false;
  try {
    const data = await api<CommandCenterData>("/command-center/stock");
    state.hidden = true;
    content.hidden = false;
    content.innerHTML = renderData(data);
    attachActions(host, data);
    void loadTrace(content);
  } catch (error) {
    state.innerHTML = '<span class="state-error">' + escapeHtml(error instanceof Error ? error.message : "Data tidak dapat dimuat.") + '</span> <button class="text-button" id="retry-command">Coba lagi</button>';
    state.hidden = false;
    content.hidden = true;
    host.querySelector("#retry-command")?.addEventListener("click", () => loadData(host));
  }
}

function renderData(data: CommandCenterData): string {
  const totalAtp = data.stock.reduce((sum, row) => sum + Number(row.atp), 0);
  const totalReserved = data.stock.reduce((sum, row) => sum + Number(row.reserved), 0);
  const totalQuarantine = data.stock.reduce((sum, row) => sum + Number(row.quarantine), 0);
  const locationCount = new Set(data.stock.map((row) => row.location_id)).size;
  return [
    '<section class="metric-strip" aria-label="Operational totals">',
      metric("Stok siap dijanjikan", formatNumber(totalAtp), "Di " + locationCount + " lokasi"),
      metric("Dipesan", formatNumber(totalReserved), "Order web dan toko"),
      metric("Karantina", formatNumber(totalQuarantine), "Tidak dihitung ke ATP"),
      metric("Perlu ditinjau", formatNumber(data.anomalies.length + data.conflicts.length), data.anomalies.length + " scan · " + data.conflicts.length + " sync"),
    "</section>",
    '<div class="data-grid">',
      '<section class="table-section"><div class="section-heading"><div><h2>Stok per lokasi</h2><p>ATP = fisik − dipesan − karantina</p></div><span class="column-note">PENJUALAN 7 HARI / CAKUPAN STOK</span></div>',
        renderStockTable(data.stock),
      "</section>",
      '<section class="signal-section"><div class="section-heading"><div><h2>Sinyal</h2><p>Perlu ditinjau; bukan bukti kecurangan.</p></div><span class="count-chip">' + (data.anomalies.length + data.conflicts.length) + " TERBUKA</span></div>",
        renderSignals(data),
      "</section>",
    "</div>",
    '<section class="trace-section trace-section-secondary"><div class="section-heading"><div><h2>Dari batch ke rak</h2><p>Jejak lineage unit contoh.</p></div><label class="trace-select">SERIAL <select id="trace-code"><option>MGMI-BAL-0002</option><option>MGMI-BAL-0001</option><option>MGMI-BAL-0003</option></select></label></div><div id="trace-path" class="trace-path"><span class="loading-mark"></span> Memuat jejak serial…</div></section>',
    '<section class="simulation-section"><div class="simulation-copy"><h2>Uji konkurensi</h2><p>Reservasikan sementara 10 unit lewat 50 order serentak. Reservasi yang berhasil dilepas setelah uji selesai.</p><div class="simulation-result" id="simulation-result" aria-live="polite"></div></div><div class="simulation-actions"><button class="button button-primary" id="simulate-stock">Simulasikan 50 order</button><button class="button button-quiet" id="reserve-online">Buat satu reservasi online</button></div></section>',
  ].join("");
}

function metric(label: string, value: string, detail: string): string {
  return '<div class="metric"><span class="metric-label">' + label + '</span><strong class="measure">' + value + '</strong><span class="metric-detail">' + detail + "</span></div>";
}

function renderStockTable(rows: StockRow[]): string {
  if (!rows.length) return '<div class="empty-state">Belum ada baris stok.</div>';
  return [
    '<div class="table-scroll"><table class="data-table"><thead><tr><th>Lokasi / SKU</th><th>Fisik</th><th>Dipesan</th><th>Karantina</th><th>ATP</th><th>Hari</th><th>Kondisi</th></tr></thead><tbody>',
    ...rows.map((row) => '<tr><td><strong>' + escapeHtml(row.location_name) + '</strong><small>' + escapeHtml(row.sku_name) + '</small><span class="mobile-stock-meta">Fisik ' + formatNumber(Number(row.on_hand)) + ' · Dipesan ' + formatNumber(Number(row.reserved)) + ' · Karantina ' + formatNumber(Number(row.quarantine)) + ' · Hari ' + formatNumber(row.days_of_inventory) + '</span></td><td class="numeric">' + formatNumber(Number(row.on_hand)) + '</td><td class="numeric">' + formatNumber(Number(row.reserved)) + '</td><td class="numeric">' + formatNumber(Number(row.quarantine)) + '</td><td class="numeric measure">' + formatNumber(Number(row.atp)) + '</td><td class="numeric">' + formatNumber(row.days_of_inventory) + '</td><td>' + (row.low_stock ? '<span class="status-pill status-warning">Di bawah minimum</span>' : '<span class="status-pill status-good">Tersedia</span>') + "</td></tr>"),
    "</tbody></table></div>",
  ].join("");
}

function renderSignals(data: CommandCenterData): string {
  const signals = [
    ...data.anomalies.map((item) => ({
      title: item.serial_code,
      detail: (item.region ?? "Tanpa lokasi") + " · " + reasonLabel(item.reason),
      at: item.at,
      kind: "Anomali scan",
      status: "status-warning",
    })),
    ...data.conflicts.map((item) => ({
      title: item.serial_code,
      detail: "POS " + item.pos_txn_id + " · " + resolutionLabel(item.resolution),
      at: item.created_at,
      kind: "Konflik sync",
      status: "status-critical",
    })),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  if (!signals.length) return '<div class="empty-state">Belum ada sinyal. Anomali dan konflik sync baru akan muncul di sini.</div>';
  return signals.map((item) =>
    '<article class="signal-row"><div class="signal-meta"><span class="status-pill ' + item.status + '">' + item.kind + "</span><time>" + escapeHtml(formatWhen(item.at)) + '</time></div><strong>' + escapeHtml(item.title) + '</strong><p>' + escapeHtml(item.detail) + "</p></article>",
  ).join("");
}

function resolutionLabel(resolution: string): string {
  if (resolution === "offline_sale_wins_order_needs_reallocation") return "penjualan offline menang; order web perlu dialihkan";
  return resolution.replaceAll("_", " ");
}

function reasonLabel(reason: string | null): string {
  if (reason === "impossible_travel") return "Kecepatan perjalanan di atas 900 km/jam";
  if (reason === "region_mismatch") return "Di luar wilayah alokasi";
  if (reason === "on_hold") return "Unit ditahan atau dikarantina";
  if (reason === "not_released") return "Discan sebelum keluar dari gudang";
  if (reason === "claim_before_sale") return "Klaim poin sebelum unit terjual";
  if (reason === "invalid_claim_code") return "Kode klaim salah";
  return reason ?? "Tinjau scan";
}

function attachActions(host: HTMLElement, data: CommandCenterData): void {
  host.querySelector<HTMLSelectElement>("#trace-code")!.addEventListener("change", (event) => {
    void loadTrace(host.querySelector<HTMLElement>("#command-content")!, (event.currentTarget as HTMLSelectElement).value);
  });
  host.querySelector<HTMLButtonElement>("#simulate-stock")!.addEventListener("click", () => void simulateStock(host));
  host.querySelector<HTMLButtonElement>("#reserve-online")!.addEventListener("click", () => void reserveOnline(host));
}

async function loadTrace(host: HTMLElement, code = "MGMI-BAL-0002"): Promise<void> {
  const holder = host.querySelector<HTMLElement>("#trace-path");
  if (!holder) return;
  try {
    const result = await api<{ lineage: Array<{ code: string; level: string; status: string; location_name: string | null }> }>("/serials/" + encodeURIComponent(code) + "/trace");
    holder.innerHTML = result.lineage.map((item) =>
      '<div class="trace-stop"><span class="trace-node"></span><strong>' + escapeHtml(item.level) + '</strong><b>' + escapeHtml(item.code) + '</b><small>' + escapeHtml(item.location_name ?? "Location not set") + " · " + escapeHtml(item.status.replaceAll("_", " ")) + "</small></div>",
    ).join('<span class="trace-connector"></span>');
  } catch (error) {
    holder.innerHTML = '<span class="state-error">' + escapeHtml(error instanceof Error ? error.message : "Trace tidak dapat dimuat.") + "</span>";
  }
}

async function simulateStock(host: HTMLElement): Promise<void> {
  const button = host.querySelector<HTMLButtonElement>("#simulate-stock")!;
  const result = host.querySelector<HTMLElement>("#simulation-result")!;
  button.disabled = true;
    result.textContent = "Mengirim 50 reservasi serentak…";
  const runId = crypto.randomUUID();
  try {
    const responses = await Promise.all(Array.from({ length: 50 }, (_, index) => fetch("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json", "idempotency-key": "demo-" + runId + "-" + index },
      body: JSON.stringify({ location_id: "store-jkt", channel: "web", lines: [{ sku_id: "mgmi-balance", qty: 1 }] }),
    })));
    const accepted = [];
    let rejected = 0;
    for (const response of responses) {
      const body = await response.json().catch(() => ({}));
      if (response.status === 201) accepted.push(body.id as string);
      else if (response.status === 409) rejected += 1;
    }
    await Promise.all(accepted.map((id) => api("/orders/" + id + "/cancel", { method: "POST" })));
    await loadData(host);
    host.querySelector<HTMLElement>("#simulation-result")!.textContent =
      accepted.length + " diterima · " + rejected + " ditolak · ATP kembali setelah reservasi sementara dilepas.";
  } catch (error) {
    result.textContent = error instanceof Error ? error.message : "Simulasi tidak selesai.";
  } finally {
    button.disabled = false;
  }
}

async function reserveOnline(host: HTMLElement): Promise<void> {
  const button = host.querySelector<HTMLButtonElement>("#reserve-online")!;
  const result = host.querySelector<HTMLElement>("#simulation-result")!;
  button.disabled = true;
  try {
    const order = await api<{ id: string; status: string }>("/orders", {
      method: "POST",
      headers: { "idempotency-key": "demo-online-" + crypto.randomUUID() },
      body: JSON.stringify({ location_id: "store-jkt", channel: "web", lines: [{ sku_id: "mgmi-balance", qty: 1 }] }),
    });
    localStorage.setItem("mgmi-demo-online-order", order.id);
    await loadData(host);
    host.querySelector<HTMLElement>("#simulation-result")!.textContent =
      "Order online " + order.id.slice(0, 8) + " memesan 1 unit.";
  } catch (error) {
    result.textContent = error instanceof Error ? error.message : "Reservasi tidak berhasil dibuat.";
  } finally {
    button.disabled = false;
  }
}
