const API = "http://localhost:8080/api";

// ── Currency ───────────────────────────────────────────────
let _currencyRate = 83.5;  // will be updated from API on load
let _currencyCode = "INR";

async function loadExchangeRate() {
  try {
    const res  = await fetch(`${API}/exchange-rate`);
    const data = await res.json();
    return data.rate;
  } catch {
    return 83.5;
  }
}

document.querySelectorAll(".currency-btn").forEach(btn => {
  btn.addEventListener("click", async () => {
    if (btn.dataset.currency === _currencyCode) return;
    document.querySelectorAll(".currency-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    _currencyCode = btn.dataset.currency;
    _currencyRate = _currencyCode === "INR" ? await loadExchangeRate() : 1;
    // Re-render any loaded data
    if (_incomeData)   showIncomePeriod(document.querySelector("#income-toggle .period-btn.active")?.dataset.period     || "annual");
    if (_balanceData)  showBalancePeriod(document.querySelector("#balance-toggle .period-btn.active")?.dataset.period    || "annual");
    if (_cashflowData) showCashflowPeriod(document.querySelector("#cashflow-toggle .period-btn.active")?.dataset.period  || "annual");
    if (_dividendsData) showDividendsPeriod(document.querySelector("#dividends-toggle .period-btn.active")?.dataset.period || "annual");
  });
});

// Load real exchange rate on startup (default is INR)
loadExchangeRate().then(rate => { _currencyRate = rate; });

// ── Tab switching ──────────────────────────────────────────
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

// ── Helpers ────────────────────────────────────────────────
function setStatus(id, msg, type = "") {
  const el = document.getElementById(`status-${id}`);
  el.textContent = msg;
  el.className = `status ${type}`;
}

function setResult(id, data) {
  const el = document.getElementById(`result-${id}`);
  el.innerHTML = `<pre>${JSON.stringify(data, null, 2)}</pre>`;
}

function setLoading(id, btn) {
  setStatus(id, "Loading...");
  btn.disabled = true;
  btn.textContent = "Loading...";
}

function resetBtn(btn) {
  btn.disabled = false;
  btn.textContent = "Fetch";
}

async function callApi(id, url, btn) {
  setLoading(id, btn);
  try {
    const res  = await fetch(url);
    const data = await res.json();
    setResult(id, data);
    setStatus(id, "Data loaded successfully.", "success");
  } catch (err) {
    setStatus(id, `Error: ${err.message}`, "error");
    document.getElementById(`result-${id}`).innerHTML = "";
  } finally {
    resetBtn(btn);
  }
}

// ── Financial table helpers ────────────────────────────────
// yfinance uses "index" after reset_index(), but guard against variants
function dateKey(record) {
  return ["index", "Date", "date", "Unnamed: 0"].find(k => k in record) || "index";
}

// ── News rendering ─────────────────────────────────────────
function formatIsoTime(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function renderNewsFeed(data, id) {
  const el = document.getElementById(`result-${id}`);
  const feed = data.news || [];

  if (feed.length === 0) {
    el.innerHTML = `<p class="news-empty">No articles found for ${data.symbol}.</p>`;
    return;
  }

  const cards = feed.map((item) => {
    const thumb = item.thumbnail
      ? `<img class="news-thumb" src="${item.thumbnail}" alt="" onerror="this.style.display='none'" />`
      : "";

    const summary = item.summary
      ? `<p class="news-summary">${item.summary}</p>`
      : "";

    return `
      <div class="news-card">
        <div class="news-card-header">
          ${thumb}
          <div class="news-card-body">
            <a class="news-title" href="${item.link}" target="_blank" rel="noopener">${item.title}</a>
            <div class="news-meta">
              <span>${item.publisher}</span>
              <span>${formatIsoTime(item.pub_date)}</span>
            </div>
            ${summary}
          </div>
        </div>
      </div>`;
  }).join("");

  el.innerHTML = `
    <div class="news-summary-bar">${feed.length} article${feed.length === 1 ? "" : "s"} for ${data.symbol}</div>
    <div class="news-feed">${cards}</div>`;
}

// ── News & Sentiment ───────────────────────────────────────
document.getElementById("form-news").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn    = e.target.querySelector("button");
  const symbol = document.getElementById("news-symbol").value.trim().toUpperCase();
  if (!symbol) return;

  setLoading("news", btn);
  try {
    const res  = await fetch(`${API}/news/${symbol}`);
    const data = await res.json();
    renderNewsFeed(data, "news");
    setStatus("news", `${(data.news || []).length} article(s) loaded.`, "success");
  } catch (err) {
    setStatus("news", `Error: ${err.message}`, "error");
    document.getElementById("result-news").innerHTML = "";
  } finally {
    resetBtn(btn);
  }
});

// ── Income Statement ───────────────────────────────────────
let _incomeData  = null;
let _incomeChart = null;

function formatValue(val, dataCurrency = "USD") {
  if (val === null || val === undefined) return '<span class="nil">—</span>';
  if (typeof val === "number") {
    if (_currencyCode === "INR") {
      // If data is already INR, use as-is; otherwise convert USD → INR
      const inr    = dataCurrency === "INR" ? val : val * _currencyRate;
      const crores = inr / 1e7;
      if (Math.abs(crores) >= 1) return "₹" + crores.toFixed(2) + " Cr";
      const lakhs = inr / 1e5;
      if (Math.abs(lakhs) >= 1) return "₹" + lakhs.toFixed(2) + " L";
      return "₹" + inr.toFixed(2);
    }
    // USD display mode: convert INR data back to USD if needed
    const usd = dataCurrency === "INR" ? val / (_currencyRate || 83.5) : val;
    const abs = Math.abs(usd);
    if (abs >= 1e9)  return "$" + (usd / 1e9).toFixed(2) + " B";
    if (abs >= 1e6)  return "$" + (usd / 1e6).toFixed(2) + " M";
    if (abs >= 1e3)  return "$" + (usd / 1e3).toFixed(2) + " K";
    return "$" + usd.toFixed(2);
  }
  return val;
}

function chartUnit()    { return _currencyCode === "INR" ? "₹ Cr" : "$ B"; }
function chartDivisor() { return _currencyCode === "INR" ? 1e7 : 1e9; }
// Multiply raw data value → display-unit value, respecting data currency
function chartMultiplier(dataCurrency) {
  if (_currencyCode === "INR") {
    return dataCurrency === "INR" ? 1 / 1e7 : _currencyRate / 1e7;
  }
  return dataCurrency === "INR" ? (1 / (_currencyRate || 83.5)) / 1e9 : 1 / 1e9;
}

function formatPeriod(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short" });
}

const KEY_METRICS = [
  "Total Revenue", "Cost Of Revenue", "Gross Profit",
  "Research And Development", "Selling General And Administration",
  "Operating Expense", "Operating Income",
  "EBIT", "EBITDA", "Net Income",
  "Diluted EPS", "Basic EPS",
  "Pretax Income", "Tax Provision",
  "Interest Expense", "Interest Income",
];

function renderFinancialTable(reports, dataCurrency = "USD") {
  if (!reports || reports.length === 0) return '<p class="no-data">No data available.</p>';

  const dates   = reports.map(r => r[dateKey(r)] || "");
  const allKeys = Object.keys(reports[0]).filter(k => k !== dateKey(reports[0]));

  // Show key metrics first, then the rest
  const ordered = [
    ...KEY_METRICS.filter(k => allKeys.includes(k)),
    ...allKeys.filter(k => !KEY_METRICS.includes(k)),
  ];

  const headCols = dates.map(d => `<th>${formatPeriod(d)}</th>`).join("");
  const rows = ordered.map(key => {
    const cells = reports.map(r => {
      const v = r[key];
      const cls = typeof v === "number" && v < 0 ? " class=\"neg\"" : "";
      return `<td${cls}>${formatValue(v, dataCurrency)}</td>`;
    }).join("");
    const highlight = KEY_METRICS.includes(key) ? " class=\"key-row\"" : "";
    return `<tr${highlight}><td class="metric-name">${key}</td>${cells}</tr>`;
  }).join("");

  return `
    <div class="fin-table-wrap">
      <table class="fin-table">
        <thead><tr><th>Metric</th>${headCols}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

// ── Chart ──────────────────────────────────────────────────
const CHART_METRICS = ["Total Revenue", "Gross Profit", "Operating Income", "Net Income"];
const CHART_COLORS  = ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6"];

function renderIncomeChart(reports, dataCurrency = "USD") {
  const wrap = document.getElementById("income-chart-wrap");
  wrap.style.display = "block";

  const labels   = reports.map(r => formatPeriod(r[dateKey(r)] || ""));
  const unit     = chartUnit();
  const mult     = chartMultiplier(dataCurrency);
  const datasets = CHART_METRICS.map((metric, i) => ({
    label: metric,
    data: reports.map(r => {
      const v = r[metric];
      return v != null ? +(v * mult).toFixed(2) : null;
    }),
    borderColor: CHART_COLORS[i],
    backgroundColor: CHART_COLORS[i] + "22",
    borderWidth: 2,
    tension: 0.3,
    pointRadius: 4,
    pointHoverRadius: 6,
    fill: false,
  }));

  if (_incomeChart) _incomeChart.destroy();
  _incomeChart = new Chart(document.getElementById("income-chart"), {
    type: "line",
    data: { labels, datasets },
    options: {
      responsive: true,
      plugins: {
        legend: { position: "top" },
        title: { display: true, text: `Key Financials (${unit})`, font: { size: 13 } },
      },
      scales: {
        y: { title: { display: true, text: unit }, grid: { color: "#f3f4f6" } },
        x: { grid: { display: false } },
      },
    },
  });
}

// ── Ratios ─────────────────────────────────────────────────
const RATIO_DEFS = [
  { label: "Gross Margin",      fn: r => ratio(r["Gross Profit"],      r["Total Revenue"]) },
  { label: "Operating Margin",  fn: r => ratio(r["Operating Income"],  r["Total Revenue"]) },
  { label: "Net Margin",        fn: r => ratio(r["Net Income"],         r["Total Revenue"]) },
  { label: "EBITDA Margin",     fn: r => ratio(r["EBITDA"],            r["Total Revenue"]) },
  { label: "R&D % of Revenue",  fn: r => ratio(r["Research And Development"], r["Total Revenue"]) },
  { label: "SG&A % of Revenue", fn: r => ratio(r["Selling General And Administration"], r["Total Revenue"]) },
  { label: "Effective Tax Rate",fn: r => ratio(r["Tax Provision"],     r["Pretax Income"]) },
];

function ratio(num, den) {
  if (num == null || den == null || den === 0) return null;
  return (num / den) * 100;
}

function renderRatios(reports) {
  const el = document.getElementById("income-ratios");
  if (!reports || reports.length === 0) { el.style.display = "none"; return; }

  const recent = reports[0];
  const cards  = RATIO_DEFS.map(def => {
    const val = def.fn(recent);
    const display = val != null ? val.toFixed(1) + "%" : "—";
    const cls = val != null && val < 0 ? "ratio-card neg" : "ratio-card";
    return `<div class="${cls}"><div class="ratio-label">${def.label}</div><div class="ratio-value">${display}</div></div>`;
  }).join("");

  el.style.display = "flex";
  el.innerHTML = `<div class="ratio-heading">Key Ratios — Most Recent Period</div>${cards}`;
}

function showIncomePeriod(period) {
  if (!_incomeData) return;
  const reports  = period === "annual" ? _incomeData.annual_reports : _incomeData.quarterly_reports;
  const currency = (_incomeData.currency || "USD").toUpperCase();

  renderIncomeChart(reports, currency);
  renderRatios(reports);
  document.getElementById("result-income").innerHTML = renderFinancialTable(reports, currency);

  document.querySelectorAll("#income-toggle .period-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.period === period);
  });
}

document.getElementById("income-toggle").addEventListener("click", (e) => {
  if (e.target.classList.contains("period-btn")) {
    showIncomePeriod(e.target.dataset.period);
  }
});

document.getElementById("form-income").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn    = e.target.querySelector("button");
  const symbol = document.getElementById("income-symbol").value.trim().toUpperCase();
  if (!symbol) return;

  setLoading("income", btn);
  try {
    const res  = await fetch(`${API}/income-statement/${symbol}`);
    _incomeData = await res.json();
    document.getElementById("income-toggle").style.display = "flex";
    showIncomePeriod("annual");
    setStatus("income", `Income Statement for ${_incomeData.symbol} loaded.`, "success");
  } catch (err) {
    setStatus("income", `Error: ${err.message}`, "error");
    document.getElementById("result-income").innerHTML = "";
  } finally {
    resetBtn(btn);
  }
});

// ── Balance Sheet ──────────────────────────────────────────
let _balanceData  = null;
let _balanceChart = null;

const BALANCE_CHART_METRICS = ["Total Assets", "Stockholders Equity", "Total Liabilities Net Minority Interest", "Cash And Cash Equivalents"];
const BALANCE_CHART_COLORS  = ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6"];

const BALANCE_KEY_METRICS = [
  "Total Assets", "Current Assets", "Cash And Cash Equivalents",
  "Accounts Receivable", "Inventory", "Other Current Assets",
  "Total Liabilities Net Minority Interest", "Current Liabilities",
  "Accounts Payable", "Long Term Debt", "Short Term Debt",
  "Stockholders Equity", "Retained Earnings", "Common Stock",
  "Goodwill", "Intangible Assets",
];

const BALANCE_RATIO_DEFS = [
  { label: "Current Ratio",     fn: r => ratio(r["Current Assets"],          r["Current Liabilities"]) },
  { label: "Debt-to-Equity",    fn: r => ratio(r["Long Term Debt"],           r["Stockholders Equity"]) },
  { label: "Equity Ratio",      fn: r => ratio(r["Stockholders Equity"],      r["Total Assets"]) },
  { label: "Debt Ratio",        fn: r => ratio(r["Total Liabilities Net Minority Interest"], r["Total Assets"]) },
  { label: "Cash Ratio",        fn: r => ratio(r["Cash And Cash Equivalents"], r["Current Liabilities"]) },
  { label: "Goodwill % Assets", fn: r => ratio(r["Goodwill"],                 r["Total Assets"]) },
];

function renderBalanceChart(reports, dataCurrency = "USD") {
  const wrap = document.getElementById("balance-chart-wrap");
  wrap.style.display = "block";

  const labels   = reports.map(r => formatPeriod(r[dateKey(r)] || ""));
  const unit     = chartUnit();
  const mult     = chartMultiplier(dataCurrency);
  const datasets = BALANCE_CHART_METRICS.map((metric, i) => ({
    label: metric,
    data: reports.map(r => {
      const v = r[metric];
      return v != null ? +(v * mult).toFixed(2) : null;
    }),
    borderColor: BALANCE_CHART_COLORS[i],
    backgroundColor: BALANCE_CHART_COLORS[i] + "22",
    borderWidth: 2,
    tension: 0.3,
    pointRadius: 4,
    pointHoverRadius: 6,
    fill: false,
  }));

  if (_balanceChart) _balanceChart.destroy();
  _balanceChart = new Chart(document.getElementById("balance-chart"), {
    type: "line",
    data: { labels, datasets },
    options: {
      responsive: true,
      plugins: {
        legend: { position: "top" },
        title: { display: true, text: `Key Balance Sheet Items (${unit})`, font: { size: 13 } },
      },
      scales: {
        y: { title: { display: true, text: unit }, grid: { color: "#f3f4f6" } },
        x: { grid: { display: false } },
      },
    },
  });
}

function renderBalanceRatios(reports) {
  const el = document.getElementById("balance-ratios");
  if (!reports || reports.length === 0) { el.style.display = "none"; return; }

  const recent = reports[0];
  const cards  = BALANCE_RATIO_DEFS.map(def => {
    const val = def.fn(recent);
    const display = val != null ? val.toFixed(2) : "—";
    const cls = val != null && val < 0 ? "ratio-card neg" : "ratio-card";
    return `<div class="${cls}"><div class="ratio-label">${def.label}</div><div class="ratio-value">${display}</div></div>`;
  }).join("");

  el.style.display = "flex";
  el.innerHTML = `<div class="ratio-heading">Key Ratios — Most Recent Period</div>${cards}`;
}

function renderBalanceTable(reports, dataCurrency = "USD") {
  if (!reports || reports.length === 0) return '<p class="no-data">No data available.</p>';

  const dates   = reports.map(r => r[dateKey(r)] || "");
  const allKeys = Object.keys(reports[0]).filter(k => k !== dateKey(reports[0]));
  const ordered = [
    ...BALANCE_KEY_METRICS.filter(k => allKeys.includes(k)),
    ...allKeys.filter(k => !BALANCE_KEY_METRICS.includes(k)),
  ];

  const headCols = dates.map(d => `<th>${formatPeriod(d)}</th>`).join("");
  const rows = ordered.map(key => {
    const cells = reports.map(r => {
      const v = r[key];
      const cls = typeof v === "number" && v < 0 ? " class=\"neg\"" : "";
      return `<td${cls}>${formatValue(v, dataCurrency)}</td>`;
    }).join("");
    const highlight = BALANCE_KEY_METRICS.includes(key) ? " class=\"key-row\"" : "";
    return `<tr${highlight}><td class="metric-name">${key}</td>${cells}</tr>`;
  }).join("");

  return `
    <div class="fin-table-wrap">
      <table class="fin-table">
        <thead><tr><th>Metric</th>${headCols}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function showBalancePeriod(period) {
  if (!_balanceData) return;
  const reports  = period === "annual" ? _balanceData.annual_reports : _balanceData.quarterly_reports;
  const currency = (_balanceData.currency || "USD").toUpperCase();

  renderBalanceChart(reports, currency);
  renderBalanceRatios(reports);
  document.getElementById("result-balance").innerHTML = renderBalanceTable(reports, currency);

  document.querySelectorAll("#balance-toggle .period-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.period === period);
  });
}

document.getElementById("balance-toggle").addEventListener("click", (e) => {
  if (e.target.classList.contains("period-btn")) {
    showBalancePeriod(e.target.dataset.period);
  }
});

document.getElementById("form-balance").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn    = e.target.querySelector("button");
  const symbol = document.getElementById("balance-symbol").value.trim().toUpperCase();
  if (!symbol) return;

  setLoading("balance", btn);
  try {
    const res    = await fetch(`${API}/balance-sheet/${symbol}`);
    _balanceData = await res.json();
    document.getElementById("balance-toggle").style.display = "flex";
    showBalancePeriod("annual");
    setStatus("balance", `Balance Sheet for ${_balanceData.symbol} loaded.`, "success");
  } catch (err) {
    setStatus("balance", `Error: ${err.message}`, "error");
    document.getElementById("result-balance").innerHTML = "";
  } finally {
    resetBtn(btn);
  }
});

// ── Cash Flow ──────────────────────────────────────────────
let _cashflowData  = null;
let _cashflowChart = null;

const CASHFLOW_CHART_METRICS = [
  "Operating Cash Flow",
  "Investing Cash Flow",
  "Financing Cash Flow",
  "Capital Expenditure",
];
const CASHFLOW_CHART_COLORS = ["#10b981", "#f59e0b", "#8b5cf6", "#ef4444"];

const CASHFLOW_KEY_METRICS = [
  "Operating Cash Flow",
  "Net Income From Continuing Operations",
  "Depreciation And Amortization",
  "Change In Working Capital",
  "Change In Receivables",
  "Change In Inventory",
  "Investing Cash Flow",
  "Capital Expenditure",
  "Purchase Of Investment",
  "Sale Of Investment",
  "Financing Cash Flow",
  "Repurchase Of Capital Stock",
  "Common Stock Dividend Paid",
  "Long Term Debt Issuance",
  "Long Term Debt Payments",
  "Free Cash Flow",
];

const CASHFLOW_RATIO_DEFS = [
  { label: "Free Cash Flow",         fn: r => r["Free Cash Flow"],        fmt: "abs" },
  { label: "CapEx",                  fn: r => r["Capital Expenditure"],    fmt: "abs" },
  { label: "CapEx % of OCF",         fn: r => ratio(Math.abs(r["Capital Expenditure"]), r["Operating Cash Flow"]) },
  { label: "FCF / Operating CF",     fn: r => ratio(r["Free Cash Flow"], r["Operating Cash Flow"]) },
  { label: "D&A % of OCF",           fn: r => ratio(r["Depreciation And Amortization"], r["Operating Cash Flow"]) },
  { label: "Net Income / OCF",       fn: r => ratio(r["Net Income From Continuing Operations"], r["Operating Cash Flow"]) },
];

function renderCashflowChart(reports, dataCurrency = "USD") {
  const wrap = document.getElementById("cashflow-chart-wrap");
  wrap.style.display = "block";

  const labels   = reports.map(r => formatPeriod(r[dateKey(r)] || ""));
  const unit     = chartUnit();
  const mult     = chartMultiplier(dataCurrency);
  const datasets = CASHFLOW_CHART_METRICS.map((metric, i) => ({
    label: metric,
    data: reports.map(r => {
      const v = r[metric];
      return v != null ? +(v * mult).toFixed(2) : null;
    }),
    borderColor: CASHFLOW_CHART_COLORS[i],
    backgroundColor: CASHFLOW_CHART_COLORS[i] + "22",
    borderWidth: 2,
    tension: 0.3,
    pointRadius: 4,
    pointHoverRadius: 6,
    fill: false,
  }));

  if (_cashflowChart) _cashflowChart.destroy();
  _cashflowChart = new Chart(document.getElementById("cashflow-chart"), {
    type: "line",
    data: { labels, datasets },
    options: {
      responsive: true,
      plugins: {
        legend: { position: "top" },
        title: { display: true, text: `Cash Flow Overview (${unit})`, font: { size: 13 } },
      },
      scales: {
        y: { title: { display: true, text: unit }, grid: { color: "#f3f4f6" } },
        x: { grid: { display: false } },
      },
    },
  });
}

function renderCashflowRatios(reports, dataCurrency = "USD") {
  const el = document.getElementById("cashflow-ratios");
  if (!reports || reports.length === 0) { el.style.display = "none"; return; }

  const recent = reports[0];
  const cards  = CASHFLOW_RATIO_DEFS.map(def => {
    const val = def.fn(recent);
    let display = "—";
    if (val != null) {
      if (def.fmt === "abs") {
        display = formatValue(val, dataCurrency);
      } else {
        display = val.toFixed(1) + "%";
      }
    }
    const cls = val != null && val < 0 ? "ratio-card neg" : "ratio-card";
    return `<div class="${cls}"><div class="ratio-label">${def.label}</div><div class="ratio-value">${display}</div></div>`;
  }).join("");

  el.style.display = "flex";
  el.innerHTML = `<div class="ratio-heading">Key Metrics — Most Recent Period</div>${cards}`;
}

function renderCashflowTable(reports, dataCurrency = "USD") {
  if (!reports || reports.length === 0) return '<p class="no-data">No data available.</p>';

  const dates   = reports.map(r => r[dateKey(r)] || "");
  const allKeys = Object.keys(reports[0]).filter(k => k !== dateKey(reports[0]));
  const ordered = [
    ...CASHFLOW_KEY_METRICS.filter(k => allKeys.includes(k)),
    ...allKeys.filter(k => !CASHFLOW_KEY_METRICS.includes(k)),
  ];

  const headCols = dates.map(d => `<th>${formatPeriod(d)}</th>`).join("");
  const rows = ordered.map(key => {
    const cells = reports.map(r => {
      const v = r[key];
      const cls = typeof v === "number" && v < 0 ? " class=\"neg\"" : "";
      return `<td${cls}>${formatValue(v, dataCurrency)}</td>`;
    }).join("");
    const highlight = CASHFLOW_KEY_METRICS.includes(key) ? " class=\"key-row\"" : "";
    return `<tr${highlight}><td class="metric-name">${key}</td>${cells}</tr>`;
  }).join("");

  return `
    <div class="fin-table-wrap">
      <table class="fin-table">
        <thead><tr><th>Metric</th>${headCols}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function showCashflowPeriod(period) {
  if (!_cashflowData) return;
  const reports  = period === "annual" ? _cashflowData.annual_reports : _cashflowData.quarterly_reports;
  const currency = (_cashflowData.currency || "USD").toUpperCase();

  renderCashflowChart(reports, currency);
  renderCashflowRatios(reports, currency);
  document.getElementById("result-cashflow").innerHTML = renderCashflowTable(reports, currency);

  document.querySelectorAll("#cashflow-toggle .period-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.period === period);
  });
}

document.getElementById("cashflow-toggle").addEventListener("click", (e) => {
  if (e.target.classList.contains("period-btn")) {
    showCashflowPeriod(e.target.dataset.period);
  }
});

document.getElementById("form-cashflow").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn    = e.target.querySelector("button");
  const symbol = document.getElementById("cashflow-symbol").value.trim().toUpperCase();
  if (!symbol) return;

  setLoading("cashflow", btn);
  try {
    const res      = await fetch(`${API}/cash-flow/${symbol}`);
    _cashflowData  = await res.json();
    document.getElementById("cashflow-toggle").style.display = "flex";
    showCashflowPeriod("annual");
    setStatus("cashflow", `Cash Flow for ${_cashflowData.symbol} loaded.`, "success");
  } catch (err) {
    setStatus("cashflow", `Error: ${err.message}`, "error");
    document.getElementById("result-cashflow").innerHTML = "";
  } finally {
    resetBtn(btn);
  }
});

// ── Dividends ──────────────────────────────────────────────
let _dividendsData  = null;
let _dividendsChart = null;

function groupDividendsByYear(records) {
  const map = {};
  for (const r of records) {
    const year = new Date(r.date).getFullYear();
    map[year] = (map[year] || 0) + r.amount;
  }
  return Object.entries(map)
    .sort(([a], [b]) => a - b)
    .map(([year, amount]) => ({ label: String(year), amount }));
}

function groupDividendsByQuarter(records) {
  const map = {};
  for (const r of records) {
    const d = new Date(r.date);
    const key = `${d.getFullYear()} Q${Math.floor(d.getMonth() / 3) + 1}`;
    map[key] = (map[key] || 0) + r.amount;
  }
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, amount]) => ({ label, amount }));
}

function divSign()                    { return _currencyCode === "INR" ? "₹" : "$"; }
function divAmount(raw, dataCurrency = "USD") {
  if (_currencyCode === "INR") return dataCurrency === "INR" ? raw : raw * _currencyRate;
  return dataCurrency === "INR" ? raw / (_currencyRate || 83.5) : raw;
}

function renderDividendsStats(records) {
  const el = document.getElementById("dividends-stats");
  if (!records || records.length === 0) { el.style.display = "none"; return; }

  const recent    = records[records.length - 1];
  const total     = records.reduce((s, r) => s + r.amount, 0);
  const years     = new Set(records.map(r => new Date(r.date).getFullYear())).size;
  const s         = divSign();
  const dc        = (_dividendsData.currency || "USD").toUpperCase();

  const stats = [
    { label: "Total Payments",       value: records.length },
    { label: "Most Recent",          value: s + divAmount(recent.amount, dc).toFixed(4) },
    { label: "Avg Annual Div/Share", value: s + divAmount(total / years, dc).toFixed(4) },
    { label: "Years of History",     value: years },
    { label: "Cumulative / Share",   value: s + divAmount(total, dc).toFixed(2) },
  ];

  el.style.display = "flex";
  el.innerHTML = `<div class="ratio-heading">Dividend Summary — ${_dividendsData.symbol}</div>` +
    stats.map(st => `<div class="ratio-card"><div class="ratio-label">${st.label}</div><div class="ratio-value">${st.value}</div></div>`).join("");
}

function renderDividendsChart(grouped) {
  const wrap = document.getElementById("dividends-chart-wrap");
  wrap.style.display = "block";
  const s  = divSign();
  const dc = (_dividendsData.currency || "USD").toUpperCase();

  if (_dividendsChart) _dividendsChart.destroy();
  _dividendsChart = new Chart(document.getElementById("dividends-chart"), {
    type: "bar",
    data: {
      labels: grouped.map(r => r.label),
      datasets: [{
        label: `Dividend per Share (${s})`,
        data: grouped.map(r => +divAmount(r.amount, dc).toFixed(4)),
        borderColor: "#10b981",
        backgroundColor: "#10b98122",
        borderWidth: 2,
        tension: 0.3,
        pointRadius: 4,
        pointHoverRadius: 6,
        fill: false,
      }],
    },
    options: {
      responsive: true,
      plugins: {
        legend: { position: "top" },
        title: { display: true, text: `Dividend History (${s} per share)`, font: { size: 13 } },
      },
      scales: {
        y: { title: { display: true, text: `Amount (${s})` }, grid: { color: "#f3f4f6" } },
        x: { grid: { display: false } },
      },
    },
  });
}

function renderDividendsTable(grouped) {
  if (!grouped || grouped.length === 0) return '<p class="no-data">No dividend data available.</p>';
  const s  = divSign();
  const dc = (_dividendsData.currency || "USD").toUpperCase();
  const rows = [...grouped].reverse().map(r =>
    `<tr><td class="metric-name">${r.label}</td><td>${s}${divAmount(r.amount, dc).toFixed(4)}</td></tr>`
  ).join("");
  return `
    <div class="fin-table-wrap" style="max-height:400px">
      <table class="fin-table">
        <thead><tr><th>Period</th><th>Amount / Share</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function showDividendsPeriod(period) {
  if (!_dividendsData) return;
  const records = _dividendsData.data || [];
  const grouped = period === "annual"
    ? groupDividendsByYear(records)
    : groupDividendsByQuarter(records);

  document.getElementById("result-dividends").innerHTML = renderDividendsTable(grouped);
  renderDividendsStats(records);
  try { renderDividendsChart(grouped); } catch (e) { console.error("Dividend chart error:", e); }

  document.querySelectorAll("#dividends-toggle .period-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.period === period);
  });
}

document.getElementById("dividends-toggle").addEventListener("click", (e) => {
  if (e.target.classList.contains("period-btn")) showDividendsPeriod(e.target.dataset.period);
});

document.getElementById("form-dividends").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn    = e.target.querySelector("button");
  const symbol = document.getElementById("dividends-symbol").value.trim().toUpperCase();
  if (!symbol) return;

  setLoading("dividends", btn);
  try {
    const res      = await fetch(`${API}/dividends/${symbol}`);
    _dividendsData = await res.json();
    document.getElementById("dividends-toggle").style.display = "flex";
    showDividendsPeriod("annual");
    setStatus("dividends", `Dividends for ${_dividendsData.symbol} loaded.`, "success");
  } catch (err) {
    setStatus("dividends", `Error: ${err.message}`, "error");
    document.getElementById("result-dividends").innerHTML = "";
  } finally {
    resetBtn(btn);
  }
});

// ── Splits ─────────────────────────────────────────────────
function renderSplitsStats(records, symbol) {
  const el = document.getElementById("splits-stats");
  if (!records || records.length === 0) { el.style.display = "none"; return; }

  const recent     = records[records.length - 1];
  const recentDate = new Date(recent.date).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  const cumulative = records.reduce((acc, r) => acc * r.split_ratio, 1);

  const stats = [
    { label: "Total Splits",      value: records.length },
    { label: "Most Recent Ratio", value: `${recent.split_ratio}:1` },
    { label: "Most Recent Date",  value: recentDate },
    { label: "Cumulative Factor", value: cumulative.toFixed(0) + "x" },
  ];

  el.style.display = "flex";
  el.innerHTML = `<div class="ratio-heading">Split Summary — ${symbol}</div>` +
    stats.map(st => `<div class="ratio-card"><div class="ratio-label">${st.label}</div><div class="ratio-value">${st.value}</div></div>`).join("");
}

function renderSplitsTable(records) {
  if (!records || records.length === 0) return '<p class="no-data">No split history available.</p>';

  const rows = [...records].reverse().map(r => {
    const d       = new Date(r.date);
    const period  = `${d.getFullYear()} Q${Math.floor(d.getMonth() / 3) + 1}`;
    const dateStr = d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
    const type    = r.split_ratio >= 1 ? "Forward Split" : "Reverse Split";
    const cls     = r.split_ratio >= 1 ? "split-badge forward" : "split-badge reverse";
    return `<tr>
      <td class="metric-name">${dateStr}</td>
      <td>${period}</td>
      <td>${r.split_ratio}:1</td>
      <td><span class="${cls}">${type}</span></td>
    </tr>`;
  }).join("");

  return `
    <div class="fin-table-wrap" style="max-height:400px">
      <table class="fin-table">
        <thead><tr><th>Date</th><th>Period</th><th>Ratio</th><th>Type</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

document.getElementById("form-splits").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn    = e.target.querySelector("button");
  const symbol = document.getElementById("splits-symbol").value.trim().toUpperCase();
  if (!symbol) return;

  setLoading("splits", btn);
  try {
    const res  = await fetch(`${API}/splits/${symbol}`);
    const data = await res.json();
    renderSplitsStats(data.data || [], data.symbol);
    document.getElementById("result-splits").innerHTML = renderSplitsTable(data.data || []);
    setStatus("splits", `Splits for ${data.symbol} loaded.`, "success");
  } catch (err) {
    setStatus("splits", `Error: ${err.message}`, "error");
    document.getElementById("result-splits").innerHTML = "";
  } finally {
    resetBtn(btn);
  }
});

// ── Indian Stocks ───────────────────────────────────────────
let _indianData      = null;   // raw stocks array from last fetch
let _indianIndex     = "all";  // "all" | "midcap" | "smallcap"
let _indianSortCol   = "symbol";
let _indianSortAsc   = true;

const INDIAN_COLS = [
  { key: "symbol",        label: "Symbol",       fmt: "text" },
  { key: "company_name",  label: "Company",      fmt: "text" },
  { key: "series",        label: "Series",       fmt: "text" },
  { key: "last_price",    label: "Last Price (₹)",fmt: "inr" },
  { key: "change",        label: "Change",       fmt: "chg"  },
  { key: "pct_change",    label: "% Change",     fmt: "pct"  },
  { key: "year_high",     label: "52W High",     fmt: "inr"  },
  { key: "year_low",      label: "52W Low",      fmt: "inr"  },
  { key: "volume",        label: "Volume",       fmt: "vol"  },
  { key: "market_cap_cr", label: "Mkt Cap (Cr)", fmt: "cr"   },
];

function fmtIndianCell(val, fmt) {
  if (val == null) return '<span class="nil">—</span>';
  switch (fmt) {
    case "inr": return "₹" + Number(val).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    case "vol": return Number(val).toLocaleString("en-IN");
    case "cr":  return "₹" + Number(val).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " Cr";
    case "chg": {
      const n   = Number(val);
      const cls = n >= 0 ? "chg-pos" : "chg-neg";
      const pfx = n >= 0 ? "+" : "";
      return `<span class="${cls}">${pfx}₹${Math.abs(n).toFixed(2)}</span>`;
    }
    case "pct": {
      const n   = Number(val);
      const cls = n >= 0 ? "chg-pos" : "chg-neg";
      const pfx = n >= 0 ? "+" : "";
      return `<span class="${cls}">${pfx}${n.toFixed(2)}%</span>`;
    }
    default: return val;
  }
}

function renderIndianSummary(stocks, indexLabel) {
  const el = document.getElementById("indian-summary");
  if (!stocks.length) { el.style.display = "none"; return; }

  const gainers  = stocks.filter(s => (s.pct_change || 0) > 0).length;
  const losers   = stocks.filter(s => (s.pct_change || 0) < 0).length;
  const avgChg   = stocks.reduce((s, r) => s + (r.pct_change || 0), 0) / stocks.length;
  const totalMkt = stocks.reduce((s, r) => s + (r.market_cap_cr || 0), 0);

  const stats = [
    { label: "Stocks Listed",    value: stocks.length },
    { label: "Gainers",          value: gainers },
    { label: "Losers",           value: losers },
    { label: "Avg % Change",     value: (avgChg >= 0 ? "+" : "") + avgChg.toFixed(2) + "%" },
    { label: "Total Mkt Cap",    value: "₹" + (totalMkt / 1e5).toFixed(1) + " L Cr" },
  ];

  el.style.display = "flex";
  el.innerHTML = `<div class="ratio-heading">${indexLabel} — Live NSE Data</div>` +
    stats.map(s => {
      const isNeg = s.label === "Avg % Change" && s.value.startsWith("-");
      return `<div class="ratio-card${isNeg ? " neg" : ""}"><div class="ratio-label">${s.label}</div><div class="ratio-value">${s.value}</div></div>`;
    }).join("");
}

function renderIndianTable(stocks) {
  if (!stocks.length) return '<p class="no-data">No stocks found.</p>';

  // sort
  const sorted = [...stocks].sort((a, b) => {
    const av = a[_indianSortCol] ?? "";
    const bv = b[_indianSortCol] ?? "";
    if (typeof av === "number" && typeof bv === "number") {
      return _indianSortAsc ? av - bv : bv - av;
    }
    return _indianSortAsc
      ? String(av).localeCompare(String(bv))
      : String(bv).localeCompare(String(av));
  });

  const heads = INDIAN_COLS.map(c => {
    const isSorted = c.key === _indianSortCol;
    const arrow    = _indianSortAsc ? "▲" : "▼";
    return `<th data-col="${c.key}" class="${isSorted ? "sorted" : ""}">${c.label}<span class="sort-arrow">${arrow}</span></th>`;
  }).join("");

  const rows = sorted.map(s => {
    const cells = INDIAN_COLS.map(c => `<td>${fmtIndianCell(s[c.key], c.fmt)}</td>`).join("");
    return `<tr>${cells}</tr>`;
  }).join("");

  return `
    <div class="indian-table-wrap">
      <table class="indian-table" id="indian-tbl">
        <thead><tr>${heads}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function applyIndianFilter() {
  if (!_indianData) return;
  const q = document.getElementById("indian-search").value.trim().toLowerCase();
  const filtered = q
    ? _indianData.filter(s =>
        (s.symbol || "").toLowerCase().includes(q) ||
        (s.company_name || "").toLowerCase().includes(q))
    : _indianData;
  document.getElementById("result-indian").innerHTML = renderIndianTable(filtered);
  attachIndianSortListeners();
}

function attachIndianSortListeners() {
  document.querySelectorAll("#indian-tbl th[data-col]").forEach(th => {
    th.addEventListener("click", () => {
      const col = th.dataset.col;
      if (_indianSortCol === col) {
        _indianSortAsc = !_indianSortAsc;
      } else {
        _indianSortCol = col;
        _indianSortAsc = col === "symbol" || col === "company_name";
      }
      applyIndianFilter();
    });
  });
}

async function loadIndianStocks() {
  const btn = document.getElementById("indian-load-btn");
  btn.disabled  = true;
  btn.textContent = "Loading…";
  const slowMsg = _indianIndex === "all-listed"
    ? "Fetching all NSE stocks from bhav copy — please wait…"
    : "Fetching NSE data…";
  setStatus("indian", slowMsg);

  const endpointMap = {
    "all":        "all",
    "nifty500":   "nifty500",
    "microcap":   "microcap",
    "midcap":     "midcap",
    "smallcap":   "smallcap",
    "all-listed": "all-listed",
  };
  const url = `${API}/indian-stocks/${endpointMap[_indianIndex]}`;

  try {
    const res  = await fetch(url);
    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try { const e = await res.json(); detail = e.detail || detail; } catch {}
      throw new Error(detail);
    }
    const data = await res.json();
    _indianData = data.stocks || [];

    const labelMap = {
      "all":        "NIFTY 500 + NIFTY MICROCAP 250",
      "nifty500":   "NIFTY 500",
      "microcap":   "NIFTY MICROCAP 250",
      "midcap":     "NIFTY MIDCAP 150",
      "smallcap":   "NIFTY SMALLCAP 250",
      "all-listed": "All NSE Listed (EQ Series)",
    };
    const indexLabel = labelMap[_indianIndex] || data.index || _indianIndex.toUpperCase();

    renderIndianSummary(_indianData, indexLabel);
    _indianSortCol = "symbol";
    _indianSortAsc = true;
    applyIndianFilter();
    setStatus("indian", `${_indianData.length} stocks loaded from ${indexLabel}.`, "success");
  } catch (err) {
    setStatus("indian", `Error: ${err.message}`, "error");
    document.getElementById("result-indian").innerHTML = "";
  } finally {
    btn.disabled    = false;
    btn.textContent = "Load";
  }
}

document.querySelectorAll(".index-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".index-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    _indianIndex = btn.dataset.index;
    _indianData  = null;
    document.getElementById("result-indian").innerHTML = "";
    document.getElementById("indian-summary").style.display = "none";
    setStatus("indian", "");
  });
});

document.getElementById("indian-search").addEventListener("input", applyIndianFilter);
document.getElementById("indian-load-btn").addEventListener("click", loadIndianStocks);
