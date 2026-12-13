import { api, escapeHtml, formatWhen, type CommandCenterData } from "../api.js";

interface PosTransaction {
  client_txn_id: string;
  store_id: string;
  serial_codes: string[];
  sold_at: string;
}

interface SyncResponse {
  results: Array<{ client_txn_id: string; replayed: boolean; result: { accepted: boolean; error?: string } }>;
}

const OUTBOX_KEY = "mgmi-pos-outbox";
const LAST_SYNC_KEY = "mgmi-pos-last-sync";
const ORDER_KEY = "mgmi-demo-online-order";

function readTransactions(key: string): PosTransaction[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value as PosTransaction[] : [];
  } catch {
    return [];
  }
}

export function renderPos(host: HTMLElement): void {
  const outbox = readTransactions(OUTBOX_KEY);
  const online = localStorage.getItem("mgmi-pos-online") === "true";
  const onlineOrder = localStorage.getItem(ORDER_KEY);
  host.innerHTML = [
    '<div class="page-heading"><div><h1>Kasir POS</h1><p>Catat penjualan secara lokal, lalu rekonsiliasi saat toko kembali tersambung.</p></div></div>',
    '<div class="pos-controls"><div class="connection-state ' + (online ? "" : "offline") + '" id="connection-state"><span class="status-dot"></span><span>' + (online ? "Online · koneksi simulasi" : "Offline · penjualan tersimpan di perangkat ini") + '</span><span class="outbox-count" id="outbox-count">' + outbox.length + ' BELUM SYNC</span></div><button class="button button-quiet" id="toggle-connection" aria-pressed="' + online + '">Jadi ' + (online ? "offline" : "online") + "</button></div>",
    '<div class="pos-layout">',
      '<section class="form-section"><h2>Catat penjualan toko</h2><p>Penjualan offline yang sudah terjadi tetap diterima. Tambahkan serial ke outbox lokal; sync ulang tidak memotong stok dua kali.</p>',
        '<form id="sale-form"><label class="field-label" for="pos-serial">Serial yang dipindai</label><input class="text-input" id="pos-serial" name="serial" value="MGMI-BAL-0002" autocomplete="off" required /><p class="field-help">Stok demo berada di MGMI Sehat — Kemang. Untuk split-brain, habiskan stok lewat order online dulu, lalu jual satu unit MGMI Balance.</p><div class="form-actions"><button class="button button-primary" type="submit">Tambah ke outbox</button></div></form>',
        '<div class="split-order"><strong>Simulasi split-brain</strong><br>Pindah ke offline, pesan semua sisa stok lewat web (dua order), antrekan penjualan serial, lalu sambungkan kembali dan sync. Penjualan tetap diterima; order web terbaru ditandai untuk dialihkan, order yang lebih awal aman.</div>',
        '<div class="form-actions"><button class="button button-quiet" id="reserve-pos-order">Habiskan stok lewat order online</button></div>',
        '<div class="sync-result" id="order-state" role="status">' + (onlineOrder ? "Order online " + escapeHtml(onlineOrder.slice(0, 8)) + " memegang unit terakhir untuk demo konflik." : "Belum ada order web demo.") + "</div>",
      "</section>",
      '<section class="outbox-section"><h2>Outbox toko</h2><p>Transaksi pending hanya tersimpan di browser ini.</p>',
        '<div id="outbox-list" class="outbox-list">' + renderOutbox(outbox) + "</div>",
        '<div class="outbox-actions"><button class="button button-primary" id="sync-outbox" ' + (online && outbox.length ? "" : "disabled") + '>Sync pending</button><button class="button button-quiet" id="replay-sync" ' + (online && readTransactions(LAST_SYNC_KEY).length ? "" : "disabled") + '>Sync ulang</button></div>',
        '<div class="sync-result" id="sync-result" role="status">' + (online ? "" : "Sedang offline. Sambungkan kembali untuk sync.") + "</div>",
      "</section>",
    "</div>",
  ].join("");

  host.querySelector<HTMLButtonElement>("#toggle-connection")!.addEventListener("click", () => {
    localStorage.setItem("mgmi-pos-online", String(!online));
    renderPos(host);
  });
  host.querySelector<HTMLFormElement>("#sale-form")!.addEventListener("submit", (event) => {
    event.preventDefault();
    addSale(host);
  });
  host.querySelector<HTMLButtonElement>("#sync-outbox")!.addEventListener("click", () => void syncTransactions(host, readTransactions(OUTBOX_KEY), false));
  host.querySelector<HTMLButtonElement>("#replay-sync")!.addEventListener("click", () => void syncTransactions(host, readTransactions(LAST_SYNC_KEY), true));
  host.querySelector<HTMLButtonElement>("#reserve-pos-order")!.addEventListener("click", () => void reserveOnlineOrder(host));
}

function renderOutbox(items: PosTransaction[]): string {
  if (!items.length) return '<div class="empty-state">Outbox kosong. Penjualan lokal akan muncul di sini sebelum sync.</div>';
  return items.map((item) =>
    '<article class="outbox-item"><strong>' + escapeHtml(item.client_txn_id) + '</strong><small>' + escapeHtml(item.serial_codes.join(", ")) + " · " + escapeHtml(formatWhen(item.sold_at)) + '</small><span class="status-pill status-warning">Belum sync</span></article>',
  ).join("");
}

function addSale(host: HTMLElement): void {
  const input = host.querySelector<HTMLInputElement>("#pos-serial")!;
  const code = input.value.trim();
  const items = readTransactions(OUTBOX_KEY);
  if (items.some((item) => item.serial_codes.includes(code))) {
    host.querySelector<HTMLElement>("#sync-result")!.textContent = "Serial " + code + " sudah ada di outbox.";
    return;
  }
  items.push({
    client_txn_id: "pos-" + crypto.randomUUID(),
    store_id: "store-jkt",
    serial_codes: [code],
    sold_at: new Date().toISOString(),
  });
  localStorage.setItem(OUTBOX_KEY, JSON.stringify(items));
  renderPos(host);
  host.querySelector<HTMLInputElement>("#pos-serial")!.focus();
  host.querySelector<HTMLElement>("#sync-result")!.textContent = "Penjualan tersimpan lokal. Stok server berubah setelah sync.";
}

async function syncTransactions(host: HTMLElement, transactions: PosTransaction[], replay: boolean): Promise<void> {
  const button = host.querySelector<HTMLButtonElement>(replay ? "#replay-sync" : "#sync-outbox")!;
  const result = host.querySelector<HTMLElement>("#sync-result")!;
  if (!transactions.length) return;
  button.disabled = true;
  result.textContent = replay ? "Mengirim ulang ID transaksi yang sama…" : "Mengirim transaksi lokal…";
  try {
    const response = await api<SyncResponse>("/pos/sync", {
      method: "POST",
      body: JSON.stringify({ transactions }),
    });
    const acceptedIds = new Set(response.results.filter((item) => item.result.accepted).map((item) => item.client_txn_id));
    if (!replay && acceptedIds.size) {
      // Rejected sales stay in the outbox so the cashier can check them.
      const pending = readTransactions(OUTBOX_KEY);
      localStorage.setItem(OUTBOX_KEY, JSON.stringify(pending.filter((item) => !acceptedIds.has(item.client_txn_id))));
      localStorage.setItem(LAST_SYNC_KEY, JSON.stringify(transactions.filter((item) => acceptedIds.has(item.client_txn_id))));
    }
    renderPos(host);
    const replays = response.results.filter((item) => item.replayed).length;
    const newSales = acceptedIds.size - replays;
    const rejected = response.results.filter((item) => !item.result.accepted).map((item) => item.result.error ?? "Ditolak.");
    host.querySelector<HTMLElement>("#sync-result")!.innerHTML = replay
      ? "<strong>Sync ulang selesai.</strong> " + replays + " ID transaksi duplikat mengembalikan hasil tersimpan; stok tidak dipotong lagi."
      : "<strong>Sync selesai.</strong> " + newSales + " penjualan diterima; " + replays + " replay idempoten."
        + (rejected.length ? " " + rejected.length + " perlu dicek: " + escapeHtml(rejected.join(" ")) : "");
  } catch (error) {
    result.textContent = error instanceof Error ? error.message : "Sync gagal. Outbox tidak berubah.";
    button.disabled = false;
  }
}

async function reserveOnlineOrder(host: HTMLElement): Promise<void> {
  const button = host.querySelector<HTMLButtonElement>("#reserve-pos-order")!;
  const state = host.querySelector<HTMLElement>("#order-state")!;
  button.disabled = true;
  const reserve = (qty: number) => api<{ id: string }>("/orders", {
    method: "POST",
    headers: { "idempotency-key": "demo-online-" + crypto.randomUUID() },
    body: JSON.stringify({ location_id: "store-jkt", channel: "web", lines: [{ sku_id: "mgmi-balance", qty }] }),
  });
  try {
    const data = await api<CommandCenterData>("/command-center/stock");
    const free = Number(data.stock.find((row) => row.location_id === "store-jkt" && row.sku_id === "mgmi-balance")?.atp ?? 0);
    if (free < 1) {
      state.textContent = "Stok bebas sudah habis. Antrekan penjualan serial, lalu sync.";
      return;
    }
    // An earlier bulk order, then the latest one-unit order that will give way.
    if (free > 1) await reserve(free - 1);
    const order = await reserve(1);
    localStorage.setItem(ORDER_KEY, order.id);
    state.textContent = "Stok bebas habis dipesan online. Order terbaru " + order.id.slice(0, 8) + " (1 unit) yang akan dialihkan jika toko menjual satu unit.";
  } catch (error) {
    state.textContent = error instanceof Error ? error.message : "Reservasi online tidak berhasil dibuat.";
  } finally {
    button.disabled = false;
  }
}
