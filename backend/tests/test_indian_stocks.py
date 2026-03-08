import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from unittest.mock import patch, MagicMock
from indian_stocks import IndianStocks
from yahoo_finance import YahooFinance

# ── Mock NSE API payloads ───────────────────────────────────
# Index header row (priority=0, symbol matches index name) — must be skipped
_INDEX_ROW = {
    "symbol":    "NIFTY MIDCAP 150",
    "priority":  0,
    "lastPrice": 0,
    "change":    0,
    "pChange":   0,
    "yearHigh":  0,
    "yearLow":   0,
    "totalTradedVolume": 0,
    "ffmc":      0,
    "meta":      {},
}

COSMOFIRST_ROW = {
    "symbol":    "COSMOFIRST",
    "series":    "EQ",
    "lastPrice": 1023.50,
    "change":    12.30,
    "pChange":   1.22,
    "yearHigh":  1250.00,
    "yearLow":   780.00,
    "totalTradedVolume": 125000,
    "ffmc":      3456.78,
    "priority":  1,
    "meta": {"companyName": "Cosmo First Limited"},
}

ANOTHER_ROW = {
    "symbol":    "AAVAS",
    "series":    "EQ",
    "lastPrice": 1875.00,
    "change":    -10.50,
    "pChange":   -0.56,
    "yearHigh":  2100.00,
    "yearLow":   1500.00,
    "totalTradedVolume": 55000,
    "ffmc":      7890.12,
    "priority":  1,
    "meta": {"companyName": "Aavas Financiers Limited"},
}

MOCK_MIDCAP_RESPONSE  = {"data": [_INDEX_ROW, COSMOFIRST_ROW, ANOTHER_ROW]}
MOCK_SMALLCAP_RESPONSE = {"data": [
    {**_INDEX_ROW, "symbol": "NIFTY SMALLCAP 250"},
    ANOTHER_ROW,
]}


def _make_session_mock(json_payload: dict) -> MagicMock:
    """Return a mock requests.Session whose .get() returns a response with the given JSON."""
    resp = MagicMock()
    resp.json.return_value = json_payload
    resp.raise_for_status.return_value = None

    session = MagicMock()
    session.get.return_value = resp
    return session


class TestIndianStocks:

    def setup_method(self):
        self.indian = IndianStocks()
        self.indian.client = YahooFinance()

    # ── _parse ──────────────────────────────────────────────

    def test_parse_skips_index_header_row(self):
        result = self.indian._parse(MOCK_MIDCAP_RESPONSE, "NIFTY MIDCAP 150")
        symbols = [s["symbol"] for s in result["stocks"]]
        assert "NIFTY MIDCAP 150" not in symbols

    def test_parse_includes_cosmofirst(self):
        result = self.indian._parse(MOCK_MIDCAP_RESPONSE, "NIFTY MIDCAP 150")
        symbols = [s["symbol"] for s in result["stocks"]]
        assert "COSMOFIRST" in symbols

    def test_parse_returns_correct_count(self):
        result = self.indian._parse(MOCK_MIDCAP_RESPONSE, "NIFTY MIDCAP 150")
        assert result["count"] == 2

    def test_parse_stock_fields_present(self):
        result = self.indian._parse(MOCK_MIDCAP_RESPONSE, "NIFTY MIDCAP 150")
        stock = next(s for s in result["stocks"] if s["symbol"] == "COSMOFIRST")
        for field in ("symbol", "company_name", "series", "last_price",
                      "change", "pct_change", "year_high", "year_low",
                      "volume", "market_cap_cr"):
            assert field in stock

    def test_parse_cosmofirst_last_price(self):
        result = self.indian._parse(MOCK_MIDCAP_RESPONSE, "NIFTY MIDCAP 150")
        stock = next(s for s in result["stocks"] if s["symbol"] == "COSMOFIRST")
        assert stock["last_price"] == 1023.50

    def test_parse_cosmofirst_company_name(self):
        result = self.indian._parse(MOCK_MIDCAP_RESPONSE, "NIFTY MIDCAP 150")
        stock = next(s for s in result["stocks"] if s["symbol"] == "COSMOFIRST")
        assert stock["company_name"] == "Cosmo First Limited"

    def test_parse_cosmofirst_pct_change(self):
        result = self.indian._parse(MOCK_MIDCAP_RESPONSE, "NIFTY MIDCAP 150")
        stock = next(s for s in result["stocks"] if s["symbol"] == "COSMOFIRST")
        assert stock["pct_change"] == 1.22

    def test_parse_returns_index_name(self):
        result = self.indian._parse(MOCK_MIDCAP_RESPONSE, "NIFTY MIDCAP 150")
        assert result["index"] == "NIFTY MIDCAP 150"

    def test_parse_empty_data(self):
        result = self.indian._parse({"data": []}, "NIFTY MIDCAP 150")
        assert result["count"] == 0
        assert result["stocks"] == []

    def test_parse_only_header_row(self):
        result = self.indian._parse({"data": [_INDEX_ROW]}, "NIFTY MIDCAP 150")
        assert result["count"] == 0

    # ── get_midcap ──────────────────────────────────────────

    def test_get_midcap_returns_correct_index(self):
        with patch("indian_stocks.requests.Session", return_value=_make_session_mock(MOCK_MIDCAP_RESPONSE)):
            result = self.indian.get_midcap()
        assert result["index"] == IndianStocks.MIDCAP_INDEX

    def test_get_midcap_stocks_is_list(self):
        with patch("indian_stocks.requests.Session", return_value=_make_session_mock(MOCK_MIDCAP_RESPONSE)):
            result = self.indian.get_midcap()
        assert isinstance(result["stocks"], list)

    def test_get_midcap_includes_cosmofirst(self):
        with patch("indian_stocks.requests.Session", return_value=_make_session_mock(MOCK_MIDCAP_RESPONSE)):
            result = self.indian.get_midcap()
        symbols = [s["symbol"] for s in result["stocks"]]
        assert "COSMOFIRST" in symbols

    def test_get_midcap_count_matches_stocks(self):
        with patch("indian_stocks.requests.Session", return_value=_make_session_mock(MOCK_MIDCAP_RESPONSE)):
            result = self.indian.get_midcap()
        assert result["count"] == len(result["stocks"])

    # ── get_smallcap ────────────────────────────────────────

    def test_get_smallcap_returns_correct_index(self):
        with patch("indian_stocks.requests.Session", return_value=_make_session_mock(MOCK_SMALLCAP_RESPONSE)):
            result = self.indian.get_smallcap()
        assert result["index"] == IndianStocks.SMALLCAP_INDEX

    def test_get_smallcap_stocks_is_list(self):
        with patch("indian_stocks.requests.Session", return_value=_make_session_mock(MOCK_SMALLCAP_RESPONSE)):
            result = self.indian.get_smallcap()
        assert isinstance(result["stocks"], list)

    def test_get_smallcap_count_matches_stocks(self):
        with patch("indian_stocks.requests.Session", return_value=_make_session_mock(MOCK_SMALLCAP_RESPONSE)):
            result = self.indian.get_smallcap()
        assert result["count"] == len(result["stocks"])

    # ── get_all ─────────────────────────────────────────────

    def test_get_all_returns_both_indices(self):
        with patch.object(self.indian, "get_nifty500", return_value={"stocks": [COSMOFIRST_ROW]}), \
             patch.object(self.indian, "get_microcap", return_value={"stocks": [ANOTHER_ROW]}):
            result = self.indian.get_all()
        assert IndianStocks.NIFTY500_INDEX in result["indices"]
        assert IndianStocks.MICROCAP_INDEX in result["indices"]

    def test_get_all_deduplicates_symbols(self):
        duplicate = {**COSMOFIRST_ROW}  # same symbol in both indices
        with patch.object(self.indian, "get_nifty500", return_value={"stocks": [COSMOFIRST_ROW]}), \
             patch.object(self.indian, "get_microcap", return_value={"stocks": [duplicate]}):
            result = self.indian.get_all()
        assert result["count"] == 1

    def test_get_all_combines_unique_stocks(self):
        with patch.object(self.indian, "get_nifty500", return_value={"stocks": [COSMOFIRST_ROW]}), \
             patch.object(self.indian, "get_microcap", return_value={"stocks": [ANOTHER_ROW]}):
            result = self.indian.get_all()
        assert result["count"] == 2

    def test_get_all_count_matches_stocks(self):
        with patch.object(self.indian, "get_nifty500", return_value={"stocks": [COSMOFIRST_ROW]}), \
             patch.object(self.indian, "get_microcap", return_value={"stocks": [ANOTHER_ROW]}):
            result = self.indian.get_all()
        assert result["count"] == len(result["stocks"])
