import io
import time
import requests
import pandas as pd
from datetime import datetime, timedelta
from urllib.parse import quote
from yahoo_finance import YahooFinance

# ── Simple in-memory cache ──────────────────────────────────
_cache: dict = {}
_CACHE_TTL   = 3600  # 1 hour


def _cache_get(key: str):
    entry = _cache.get(key)
    if entry and time.time() - entry["ts"] < _CACHE_TTL:
        return entry["data"]
    return None


def _cache_set(key: str, data):
    _cache[key] = {"ts": time.time(), "data": data}


class IndianStocks:
    client: YahooFinance

    # NSE index names
    MIDCAP_INDEX   = "NIFTY MIDCAP 150"
    SMALLCAP_INDEX = "NIFTY SMALLCAP 250"
    NIFTY500_INDEX = "NIFTY 500"
    MICROCAP_INDEX = "NIFTY MICROCAP 250"

    _BASE_URL   = "https://www.nseindia.com/api/equity-stockIndices?index={}"
    _EQUITY_CSV = "https://archives.nseindia.com/content/equities/EQUITY_L.csv"
    _BHAV_URL   = "https://archives.nseindia.com/products/content/sec_bhavdata_full_{date}.csv"

    _HEADERS = {
        "User-Agent": (
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/120.0.0.0 Safari/537.36"
        ),
        "Accept":          "application/json, text/plain, */*",
        "Accept-Language": "en-US,en;q=0.9",
        "Accept-Encoding": "gzip, deflate",
        "Referer":         "https://www.nseindia.com/",
        "Connection":      "keep-alive",
    }

    def _get_session(self) -> requests.Session:
        """Open a session against the NSE home page to acquire cookies."""
        session = requests.Session()
        session.get("https://www.nseindia.com", headers=self._HEADERS, timeout=15)
        return session

    def _fetch(self, index_name: str) -> dict:
        url = self._BASE_URL.format(quote(index_name))
        last_exc = None
        for _ in range(3):   # up to 3 attempts (NSE is flaky)
            try:
                session = self._get_session()
                resp = session.get(url, headers=self._HEADERS, timeout=15)
                resp.raise_for_status()
                data = resp.json()
                if data.get("data"):   # valid payload
                    return data
            except Exception as exc:
                last_exc = exc
        raise last_exc

    def _parse(self, raw_json: dict, index_name: str) -> dict:
        rows = raw_json.get("data", [])
        stocks = []
        for item in rows:
            # The first row is the index summary itself; skip it
            if item.get("symbol") == index_name or not item.get("series"):
                continue
            meta = item.get("meta") or {}
            stocks.append({
                "symbol":        item.get("symbol", ""),
                "company_name":  meta.get("companyName", item.get("symbol", "")),
                "series":        item.get("series", "EQ"),
                "last_price":    item.get("lastPrice"),
                "change":        item.get("change"),
                "pct_change":    item.get("pChange"),
                "year_high":     item.get("yearHigh"),
                "year_low":      item.get("yearLow"),
                "volume":        item.get("totalTradedVolume"),
                "market_cap_cr": round(item["ffmc"] / 1e7, 2) if item.get("ffmc") else None,
            })
        return {
            "index":  index_name,
            "count":  len(stocks),
            "stocks": stocks,
        }

    # ── NSE-index-backed methods ────────────────────────────

    def get_midcap(self) -> dict:
        """NIFTY MIDCAP 150 constituents with live market data."""
        return self._parse(self._fetch(self.MIDCAP_INDEX), self.MIDCAP_INDEX)

    def get_smallcap(self) -> dict:
        """NIFTY SMALLCAP 250 constituents with live market data."""
        return self._parse(self._fetch(self.SMALLCAP_INDEX), self.SMALLCAP_INDEX)

    def get_nifty500(self) -> dict:
        """NIFTY 500 constituents (top 500 stocks by market cap)."""
        return self._parse(self._fetch(self.NIFTY500_INDEX), self.NIFTY500_INDEX)

    def get_microcap(self) -> dict:
        """NIFTY MICROCAP 250 constituents."""
        return self._parse(self._fetch(self.MICROCAP_INDEX), self.MICROCAP_INDEX)

    def get_all(self) -> dict:
        """NIFTY 500 + NIFTY MICROCAP 250 combined (~750 unique stocks)."""
        n500  = self.get_nifty500()
        micro = self.get_microcap()
        seen, combined = set(), []
        for stock in n500["stocks"] + micro["stocks"]:
            if stock["symbol"] not in seen:
                seen.add(stock["symbol"])
                combined.append(stock)
        return {
            "indices": [self.NIFTY500_INDEX, self.MICROCAP_INDEX],
            "count":   len(combined),
            "stocks":  combined,
        }

    # ── Full NSE listing via CSV + yfinance ─────────────────

    def _fetch_bhav(self, session: requests.Session) -> pd.DataFrame:
        """Download the latest NSE bhav copy (tries last 5 calendar days)."""
        for days_back in range(1, 6):
            date_str = (datetime.now() - timedelta(days=days_back)).strftime("%d%m%Y")
            url = self._BHAV_URL.format(date=date_str)
            try:
                resp = session.get(url, headers=self._HEADERS, timeout=30)
                if resp.status_code == 200 and len(resp.content) > 5000:
                    df = pd.read_csv(io.StringIO(resp.text))
                    df.columns = df.columns.str.strip()
                    return df
            except Exception:
                continue
        raise RuntimeError("Could not fetch NSE bhav copy for the last 5 days")

    def get_all_nse(self) -> dict:
        """
        All NSE EQ-series stocks from the daily bhav copy (~1800-2200 stocks).
        Company names come from EQUITY_L.csv. Results cached for 1 hour.
        """
        cached = _cache_get("all_nse")
        if cached:
            return cached

        session = self._get_session()

        # 1. Symbol → company name from master list
        csv_resp = session.get(self._EQUITY_CSV, headers=self._HEADERS, timeout=30)
        csv_resp.raise_for_status()
        eq_master = pd.read_csv(io.StringIO(csv_resp.text))
        eq_master.columns = eq_master.columns.str.strip()
        company_map = dict(zip(
            eq_master["SYMBOL"].str.strip(),
            eq_master["NAME OF COMPANY"].str.strip(),
        ))

        # 2. Daily prices from latest bhav copy
        bhav = self._fetch_bhav(session)
        bhav_eq = bhav[bhav["SERIES"].str.strip() == "EQ"].copy()

        stocks = []
        for _, row in bhav_eq.iterrows():
            try:
                sym        = str(row["SYMBOL"]).strip()
                close      = float(row["CLOSE_PRICE"])
                prev_close = float(row["PREV_CLOSE"])
                change     = round(close - prev_close, 2)
                pct_change = round((change / prev_close) * 100, 2) if prev_close else 0.0
                volume     = int(row["TTL_TRD_QNTY"]) if pd.notna(row["TTL_TRD_QNTY"]) else None

                stocks.append({
                    "symbol":        sym,
                    "company_name":  company_map.get(sym, sym),
                    "series":        "EQ",
                    "last_price":    close,
                    "change":        change,
                    "pct_change":    pct_change,
                    "year_high":     float(row["HIGH_PRICE"]),
                    "year_low":      float(row["LOW_PRICE"]),
                    "volume":        volume,
                    "market_cap_cr": None,
                })
            except Exception:
                continue

        result = {
            "source":  "NSE Bhav Copy (daily EOD)",
            "count":   len(stocks),
            "stocks":  stocks,
        }
        _cache_set("all_nse", result)
        return result
