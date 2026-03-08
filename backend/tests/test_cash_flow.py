import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from unittest.mock import patch, MagicMock
from cash_flow import CashFlow
from yahoo_finance import YahooFinance

ANNUAL_JSON    = '[{"Operating Cash Flow": 13000000000, "Free Cash Flow": 9000000000}]'
QUARTERLY_JSON = '[{"Operating Cash Flow": 3200000000, "Free Cash Flow": 2100000000}]'


class TestCashFlow:

    def setup_method(self):
        self.cash_flow = CashFlow()
        self.cash_flow.client = YahooFinance()

    def _mock_ticker(self, annual=ANNUAL_JSON, quarterly=QUARTERLY_JSON):
        mock = MagicMock()
        mock.cashflow.T.to_json.return_value = annual
        mock.quarterly_cashflow.T.to_json.return_value = quarterly
        return mock

    def test_get_returns_symbol(self):
        with patch("cash_flow.yf.Ticker", return_value=self._mock_ticker()):
            result = self.cash_flow.get(symbol="IBM")

        assert result["symbol"] == "IBM"

    def test_get_symbol_uppercased(self):
        with patch("cash_flow.yf.Ticker", return_value=self._mock_ticker()):
            result = self.cash_flow.get(symbol="ibm")

        assert result["symbol"] == "IBM"

    def test_get_returns_annual_and_quarterly(self):
        with patch("cash_flow.yf.Ticker", return_value=self._mock_ticker()):
            result = self.cash_flow.get(symbol="IBM")

        assert "annual_reports" in result
        assert "quarterly_reports" in result
        assert isinstance(result["annual_reports"], list)
        assert isinstance(result["quarterly_reports"], list)

    def test_get_annual_report_fields(self):
        with patch("cash_flow.yf.Ticker", return_value=self._mock_ticker()):
            result = self.cash_flow.get(symbol="IBM")

        assert result["annual_reports"][0]["Operating Cash Flow"] == 13000000000

    def test_get_quarterly_report_fields(self):
        with patch("cash_flow.yf.Ticker", return_value=self._mock_ticker()):
            result = self.cash_flow.get(symbol="IBM")

        assert result["quarterly_reports"][0]["Operating Cash Flow"] == 3200000000

    def test_get_calls_yf_ticker_with_symbol(self):
        with patch("cash_flow.yf.Ticker") as mock_yf:
            mock_yf.return_value = self._mock_ticker()
            self.cash_flow.get(symbol="AAPL")

        mock_yf.assert_called_once_with("AAPL")

    def test_get_different_symbols(self):
        for symbol in ["IBM", "AAPL", "TSLA", "GOOGL"]:
            with patch("cash_flow.yf.Ticker") as mock_yf:
                mock_yf.return_value = self._mock_ticker()
                result = self.cash_flow.get(symbol=symbol)

            assert result["symbol"] == symbol
