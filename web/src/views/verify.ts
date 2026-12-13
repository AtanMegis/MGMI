import { api, escapeHtml, formatWhen } from "../api.js";

interface VerifyResult {
  verdict: "authentic" | "previously_verified" | "suspected";
  flagged: boolean;
  reason: string | null;
  speedKmh: number | null;
  serial: { code: string; status: string; product: string; allocated_region: string | null };
  seenBefore: boolean;
  lineage: Array<{ code: string; level: string; status: string; location_name: string | null }>;
  history: Array<{ from_status: string; to_status: string; actor: string; at: string }>;
}

const regions = {
  "DKI Jakarta": { lat: -6.2088, lng: 106.8456 },
  "Sumatera Utara": { lat: 3.5952, lng: 98.6722 },
};

export function renderVerify(host: HTMLElement): void {
  host.innerHTML = [
    '<div class="page-heading"><div><h1>Cek Keaslian</h1><p>Periksa serial pada kemasan dan lihat jejak distribusinya.</p></div></div>',
    '<div class="verify-layout">',
      '<section class="form-section"><h2>Periksa satu produk</h2><p>Kode serial ada di label luar. Lokasi demo bersifat simulasi dan bukan verifikasi GPS.</p>',
        '<form id="verify-form">',
          '<label class="field-label" for="serial-code">Kode serial</label><input class="text-input" id="serial-code" name="code" value="MGMI-BAL-0001" autocomplete="off" required />',
          '<label class="field-label" for="scan-region">Lokasi scan (demo)</label><select class="select-input" id="scan-region"><option value="DKI Jakarta">DKI Jakarta</option><option value="Sumatera Utara">Sumatera Utara</option></select>',
          '<p class="field-help">Pilih wilayah berbeda dari alokasi atau ulangi serial untuk melihat sinyal anomali.</p>',
          '<div class="form-actions"><button class="button button-primary" id="verify-button" type="submit">Periksa serial</button><span id="verify-state" class="field-help" role="status"></span></div>',
        "</form>",
      "</section>",
      '<section class="result-section"><h2>Hasil pemeriksaan</h2><p>Setiap hasil menunjukkan status yang diketahui, bukan jaminan medis atau bukti identitas.</p><div id="verify-result" class="result-empty">Masukkan kode serial untuk melihat hasil dan riwayat.</div></section>',
    "</div>",
  ].join("");
  host.querySelector<HTMLFormElement>("#verify-form")!.addEventListener("submit", (event) => {
    event.preventDefault();
    void submitVerification(host);
  });
}

async function submitVerification(host: HTMLElement): Promise<void> {
  const button = host.querySelector<HTMLButtonElement>("#verify-button")!;
  const state = host.querySelector<HTMLElement>("#verify-state")!;
  const output = host.querySelector<HTMLElement>("#verify-result")!;
  const code = host.querySelector<HTMLInputElement>("#serial-code")!.value.trim();
  const region = host.querySelector<HTMLSelectElement>("#scan-region")!.value as keyof typeof regions;
  const coordinates = regions[region];
  button.disabled = true;
  state.textContent = "Memeriksa serial…";
  try {
    const query = new URLSearchParams({ lat: String(coordinates.lat), lng: String(coordinates.lng), region });
    const result = await api<VerifyResult>("/verify/" + encodeURIComponent(code) + "?" + query.toString());
    output.className = "";
    output.innerHTML = renderResult(result);
    output.querySelector<HTMLFormElement>("#claim-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      void submitClaim(host, code);
    });
    state.textContent = "Scan dicatat pada linimasa data demo.";
  } catch (error) {
    output.className = "result-empty state-error";
    output.textContent = error instanceof Error ? error.message : "Serial tidak dapat diperiksa.";
    state.textContent = "Pemeriksaan gagal.";
  } finally {
    button.disabled = false;
  }
}

function renderResult(result: VerifyResult): string {
  const verdict = result.verdict === "authentic"
    ? { className: "authentic", label: "Asli · scan pertama" }
    : result.verdict === "previously_verified"
      ? { className: "previous", label: "Sudah pernah diverifikasi" }
      : { className: "suspected", label: "Perlu ditinjau" };
  const reason = result.reason === "impossible_travel"
        ? "Perjalanan antarscan melampaui 900 km/jam."
    : result.reason === "region_mismatch"
      ? "Wilayah scan berbeda dari alokasi serial."
      : result.reason === "on_hold"
        ? "Unit ini ditahan (karantina atau ditandai). Jangan dikonsumsi sebelum dicek."
        : result.reason === "not_released"
          ? "Unit ini belum tercatat keluar ke toko atau mitra."
          : result.verdict === "previously_verified"
            ? "Serial ini sudah pernah diverifikasi. Kalau bukan oleh Anda, periksa segel kemasan."
            : "Tidak ada anomali yang terdeteksi pada scan ini.";
  const history = result.history.length
    ? result.history.map((event) => '<div class="history-row"><span>' + escapeHtml(event.from_status.replaceAll("_", " ")) + " → " + escapeHtml(event.to_status.replaceAll("_", " ")) + '</span><small>' + escapeHtml(formatWhen(event.at)) + "</small></div>").join("")
    : '<div class="empty-state">Belum ada catatan perpindahan status.</div>';
  const lineage = result.lineage.map((item) => '<span class="lineage-chip">' + escapeHtml(item.level) + " · " + escapeHtml(item.code) + "</span>").join('<span class="lineage-separator">/</span>');
  return [
    '<div class="verdict ' + verdict.className + '"><span class="status-dot"></span><div><strong>' + verdict.label + '</strong><p>' + escapeHtml(reason) + "</p></div></div>",
    '<div class="serial-summary"><span class="mono-label">SERIAL</span><strong>' + escapeHtml(result.serial.code) + '</strong><span class="product-name">' + escapeHtml(result.serial.product) + '</span><span class="product-meta">Status: ' + escapeHtml(result.serial.status.replaceAll("_", " ")) + ' · Alokasi: ' + escapeHtml(result.serial.allocated_region ?? "belum ditetapkan") + "</span></div>",
    '<div class="lineage-list"><h3>Jejak produk</h3><div>' + lineage + "</div></div>",
    '<div class="trace-history"><h3>Perjalanan status</h3>' + history + "</div>",
    '<div class="claim-box"><h3>Klaim poin dalam kemasan</h3><p class="field-help">Kode tersembunyi demo untuk serial 0001: MGMI-CLAIM-001. Poin aktif setelah unit tercatat terjual di Kasir POS; satu klaim per serial.</p>',
      '<form id="claim-form"><label class="field-label" for="claim-code">Kode klaim</label><div class="claim-fields"><input class="text-input" id="claim-code" name="claim_code" placeholder="Masukkan kode dari dalam kemasan" required /><button class="button button-quiet" type="submit">Klaim poin</button></div></form>',
      '<div class="claim-result" id="claim-result" role="status"></div></div>',
  ].join("");
}

async function submitClaim(host: HTMLElement, code: string): Promise<void> {
  const form = host.querySelector<HTMLFormElement>("#claim-form")!;
  const result = host.querySelector<HTMLElement>("#claim-result")!;
  const button = form.querySelector<HTMLButtonElement>("button")!;
  const claimCode = form.querySelector<HTMLInputElement>("#claim-code")!.value.trim();
  button.disabled = true;
  result.textContent = "Mengirim klaim…";
  try {
    const response = await api<{ points: number; message: string }>("/claims", {
      method: "POST",
      body: JSON.stringify({ code, claim_code: claimCode }),
    });
    result.textContent = response.message + " +" + response.points + " poin.";
    form.reset();
  } catch (error) {
    result.textContent = error instanceof Error ? error.message : "Klaim tidak berhasil.";
  } finally {
    button.disabled = false;
  }
}
