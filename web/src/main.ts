import "./style.css";
import { renderCommandCenter } from "./views/commandCenter.js";
import { renderPos } from "./views/pos.js";
import { renderVerify } from "./views/verify.js";

type ViewName = "command-center" | "verify" | "pos";

const routes: Record<ViewName, { render: (host: HTMLElement) => void }> = {
  "command-center": { render: renderCommandCenter },
  verify: { render: renderVerify },
  pos: { render: renderPos },
};

function currentView(): ViewName {
  const route = window.location.hash.replace(/^#\/?/, "");
  return route in routes ? route as ViewName : "command-center";
}

function renderApp(): void {
  const active = currentView();
  const now = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const links = [
    ["command-center", "Command Center"],
    ["verify", "Cek Keaslian"],
    ["pos", "Kasir POS"],
  ] as const;
  const nav = links.map(([route, label]) =>
    '<a href="#/' + route + '" class="' + (active === route ? "active" : "") + '"><span class="nav-mark"></span>' + label + "</a>",
  ).join("");

  document.querySelector<HTMLDivElement>("#app")!.innerHTML = [
    '<div class="app-shell">',
      '<aside class="side-rail" aria-label="Navigasi utama">',
        '<a class="wordmark" href="#/command-center" aria-label="MGMI Trace dan Operasi">MGMI<span>TRACE / OPERASI</span></a>',
        '<div class="rail-label">MENU UTAMA</div>',
        '<nav class="primary-nav">', nav, "</nav>",
        '<div class="rail-bottom"><span class="status-dot"></span> API terhubung <small>DEMO DATA</small></div>',
      "</aside>",
      '<div class="workspace">',
        '<header class="topbar">',
          '<div class="date-context"><span>MGMI / OPERASI</span><strong>' + now + "</strong></div>",
          '<div class="axis-control"><label for="weight-axis">BOBOT TEKS</label><input id="weight-axis" type="range" min="300" max="800" step="1" value="625" aria-describedby="weight-value" /><output id="weight-value" for="weight-axis">625</output></div>',
          '<div class="data-mode"><span class="status-dot"></span> Data demo</div>',
        "</header>",
        '<main id="view" class="main-content" aria-live="polite"></main>',
      "</div>",
    "</div>",
  ].join("");

  const axis = document.querySelector<HTMLInputElement>("#weight-axis")!;
  const output = document.querySelector<HTMLOutputElement>("#weight-value")!;
  const savedWeight = localStorage.getItem("mgmi-display-weight") ?? "625";
  axis.value = savedWeight;
  output.value = savedWeight;
  document.documentElement.style.setProperty("--display-weight", savedWeight);
  axis.addEventListener("input", () => {
    output.value = axis.value;
    document.documentElement.style.setProperty("--display-weight", axis.value);
    localStorage.setItem("mgmi-display-weight", axis.value);
  });

  routes[active].render(document.querySelector<HTMLElement>("#view")!);
}

window.addEventListener("hashchange", renderApp);
renderApp();
