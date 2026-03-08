# Yahoo Finance Dashboard

A full-stack financial dashboard with a **FastAPI** backend and a **vanilla JS** frontend. Displays live market data for US and Indian stocks sourced from Yahoo Finance and NSE India.

---

## Project Structure

```
Prototype/
├── backend/
│   ├── main.py               # FastAPI app + server entry point
│   ├── api.py                # All API route definitions
│   ├── indian_stocks.py      # NSE India data fetcher
│   ├── yahoo_finance.py      # yfinance wrapper
│   ├── income_statement.py
│   ├── balance_sheet.py
│   ├── cash_flow.py
│   ├── corporate_actions.py
│   ├── news_sentiment.py
│   ├── requirements.txt
│   └── tests/
│       └── test_indian_stocks.py
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── app.js
└── README.md
```

---

## Prerequisites

- Python 3.10+
- pip

---

## Setup & Running

All commands are run from the **`backend/`** directory. The backend also serves the frontend as static files, so you only need to start one process.

### 1. Create a virtual environment (recommended)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate       # macOS/Linux
# .venv\Scripts\activate        # Windows
```

### 2. Install dependencies

```bash
pip install -r requirements.txt
```

### 3. Start the server

```bash
python main.py
```

The server starts on **http://localhost:8080** with hot-reload enabled.

Open your browser and go to **http://localhost:8080** — the dashboard loads automatically.

> **API docs** (Swagger UI): http://localhost:8080/docs

---

## Features & Tabs

| Tab | Description |
|-----|-------------|
| **News & Sentiment** | Latest news articles for any stock symbol |
| **Income Statement** | Annual / quarterly P&L with chart and key ratios |
| **Balance Sheet** | Annual / quarterly balance sheet with chart and ratios |
| **Cash Flow** | Annual / quarterly cash flow including CapEx |
| **Dividends** | Dividend history grouped by year or quarter |
| **Splits** | Stock split history with forward/reverse classification |
| **Indian Stocks** | Live NSE market data for Indian equities |

### Currency Toggle

Switch between **USD** and **INR** (₹) in the header. INR mode converts values to Lakhs and Crores.

### Indian Stocks Tab

Select an index to load:

| Option | Source | Stocks |
|--------|--------|--------|
| NIFTY 500 + MICROCAP (~750) | NSE live API | ~750 |
| NIFTY 500 | NSE live API | 500 |
| NIFTY MICROCAP 250 | NSE live API | 250 |
| NIFTY MIDCAP 150 | NSE live API | 150 |
| NIFTY SMALLCAP 250 | NSE live API | 250 |
| All NSE Listed (~2400) | NSE bhav copy (daily EOD) | ~2400 |

- **Search** filters by symbol or company name instantly
- Click any **column header** to sort ascending/descending
- "All NSE Listed" results are **cached for 1 hour** after first load

---

## API Endpoints

### Market Data (Yahoo Finance)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/exchange-rate` | USD → INR exchange rate |
| GET | `/api/news/{symbol}` | News and sentiment for a symbol |
| GET | `/api/income-statement/{symbol}` | Annual + quarterly income statement |
| GET | `/api/balance-sheet/{symbol}` | Annual + quarterly balance sheet |
| GET | `/api/cash-flow/{symbol}` | Annual + quarterly cash flow |
| GET | `/api/dividends/{symbol}` | Dividend history |
| GET | `/api/splits/{symbol}` | Stock split history |

### Indian Stocks (NSE India)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/indian-stocks/all` | NIFTY 500 + MICROCAP 250 combined |
| GET | `/api/indian-stocks/nifty500` | NIFTY 500 constituents |
| GET | `/api/indian-stocks/microcap` | NIFTY MICROCAP 250 |
| GET | `/api/indian-stocks/midcap` | NIFTY MIDCAP 150 |
| GET | `/api/indian-stocks/smallcap` | NIFTY SMALLCAP 250 |
| GET | `/api/indian-stocks/all-listed` | All NSE EQ-series stocks (bhav copy, cached 1hr) |

---

## Running Tests

```bash
cd backend
python -m pytest tests/ -v
```

---

## Notes

- **NSE India API** is rate-limited and occasionally flaky. The backend retries up to 3 times automatically.
- **Yahoo Finance** data is sourced via the `yfinance` library — symbol format for Indian stocks is `SYMBOL.NS` (e.g. `RELIANCE.NS`).
- The server runs with `reload=True` so any code changes are picked up automatically without restarting.
