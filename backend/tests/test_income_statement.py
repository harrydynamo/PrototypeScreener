import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from unittest.mock import patch, MagicMock
from income_statement import IncomeStatement
from yahoo_finance import YahooFinance

ANNUAL_JSON    = '[{"index": "2024-12-31T00:00:00.000", "Total Revenue": 61860000000, "Gross Profit": 30000000000}]'
QUARTERLY_JSON = '[{"index": "2024-09-30T00:00:00.000", "Total Revenue": 15000000000, "Gross Profit": 7500000000}]'


class TestIncomeStatement:

    def setup_method(self):
        self.income = IncomeStatement()
        self.income.client = YahooFinance()

    def _mock_ticker(self, annual=ANNUAL_JSON, quarterly=QUARTERLY_JSON):
        mock = MagicMock()
        mock.financials.T.reset_index.return_value.to_json.return_value = annual
        mock.quarterly_financials.T.reset_index.return_value.to_json.return_value = quarterly
        return mock

    def test_get_returns_symbol(self):
        with patch("income_statement.yf.Ticker", return_value=self._mock_ticker()):
            result = self.income.get(symbol="IBM")

        assert result["symbol"] == "IBM"

    def test_get_symbol_uppercased(self):
        with patch("income_statement.yf.Ticker", return_value=self._mock_ticker()):
            result = self.income.get(symbol="ibm")

        assert result["symbol"] == "IBM"

    def test_get_returns_annual_and_quarterly(self):
        with patch("income_statement.yf.Ticker", return_value=self._mock_ticker()):
            result = self.income.get(symbol="IBM")

        assert "annual_reports" in result
        assert "quarterly_reports" in result
        assert isinstance(result["annual_reports"], list)
        assert isinstance(result["quarterly_reports"], list)

    def test_get_annual_report_includes_date(self):
        with patch("income_statement.yf.Ticker", return_value=self._mock_ticker()):
            result = self.income.get(symbol="IBM")

        assert "index" in result["annual_reports"][0]
        assert result["annual_reports"][0]["index"] == "2024-12-31T00:00:00.000"

    def test_get_annual_report_fields(self):
        with patch("income_statement.yf.Ticker", return_value=self._mock_ticker()):
            result = self.income.get(symbol="IBM")

        assert result["annual_reports"][0]["Total Revenue"] == 61860000000

    def test_get_quarterly_report_fields(self):
        with patch("income_statement.yf.Ticker", return_value=self._mock_ticker()):
            result = self.income.get(symbol="IBM")

        assert result["quarterly_reports"][0]["Total Revenue"] == 15000000000

    def test_get_calls_yf_ticker_with_symbol(self):
        with patch("income_statement.yf.Ticker") as mock_yf:
            mock_yf.return_value = self._mock_ticker()
            self.income.get(symbol="AAPL")

        mock_yf.assert_called_once_with("AAPL")

    def test_get_different_symbols(self):
        for symbol in ["IBM", "AAPL", "TSLA", "GOOGL"]:
            with patch("income_statement.yf.Ticker") as mock_yf:
                mock_yf.return_value = self._mock_ticker()
                result = self.income.get(symbol=symbol)

            assert result["symbol"] == symbol
