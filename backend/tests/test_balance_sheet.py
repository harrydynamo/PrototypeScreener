import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from unittest.mock import patch, MagicMock
from balance_sheet import BalanceSheet
from yahoo_finance import YahooFinance

ANNUAL_JSON    = '[{"Total Assets": 135000000000, "Total Liabilities Net Minority Interest": 120000000000}]'
QUARTERLY_JSON = '[{"Total Assets": 130000000000, "Total Liabilities Net Minority Interest": 118000000000}]'


class TestBalanceSheet:

    def setup_method(self):
        self.balance = BalanceSheet()
        self.balance.client = YahooFinance()

    def _mock_ticker(self, annual=ANNUAL_JSON, quarterly=QUARTERLY_JSON):
        mock = MagicMock()
        mock.balance_sheet.T.to_json.return_value = annual
        mock.quarterly_balance_sheet.T.to_json.return_value = quarterly
        return mock

    def test_get_returns_symbol(self):
        with patch("balance_sheet.yf.Ticker", return_value=self._mock_ticker()):
            result = self.balance.get(symbol="IBM")

        assert result["symbol"] == "IBM"

    def test_get_symbol_uppercased(self):
        with patch("balance_sheet.yf.Ticker", return_value=self._mock_ticker()):
            result = self.balance.get(symbol="ibm")

        assert result["symbol"] == "IBM"

    def test_get_returns_annual_and_quarterly(self):
        with patch("balance_sheet.yf.Ticker", return_value=self._mock_ticker()):
            result = self.balance.get(symbol="IBM")

        assert "annual_reports" in result
        assert "quarterly_reports" in result
        assert isinstance(result["annual_reports"], list)
        assert isinstance(result["quarterly_reports"], list)

    def test_get_annual_report_fields(self):
        with patch("balance_sheet.yf.Ticker", return_value=self._mock_ticker()):
            result = self.balance.get(symbol="IBM")

        assert result["annual_reports"][0]["Total Assets"] == 135000000000

    def test_get_quarterly_report_fields(self):
        with patch("balance_sheet.yf.Ticker", return_value=self._mock_ticker()):
            result = self.balance.get(symbol="IBM")

        assert result["quarterly_reports"][0]["Total Assets"] == 130000000000

    def test_get_calls_yf_ticker_with_symbol(self):
        with patch("balance_sheet.yf.Ticker") as mock_yf:
            mock_yf.return_value = self._mock_ticker()
            self.balance.get(symbol="AAPL")

        mock_yf.assert_called_once_with("AAPL")

    def test_get_different_symbols(self):
        for symbol in ["IBM", "AAPL", "TSLA", "GOOGL"]:
            with patch("balance_sheet.yf.Ticker") as mock_yf:
                mock_yf.return_value = self._mock_ticker()
                result = self.balance.get(symbol=symbol)

            assert result["symbol"] == symbol
