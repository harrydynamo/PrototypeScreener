import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from unittest.mock import patch, MagicMock
from corporate_actions import CorporateActionsDividends, CorporateActionsSplits
from yahoo_finance import YahooFinance

DIVIDENDS_JSON = '[{"date": "2023-11-10T00:00:00.000Z", "amount": 1.66}]'
SPLITS_JSON    = '[{"date": "2020-08-31T00:00:00.000Z", "split_ratio": 4.0}]'


class TestCorporateActionsDividends:

    def setup_method(self):
        self.dividends = CorporateActionsDividends()
        self.dividends.client = YahooFinance()

    def _mock_ticker(self, json_str=DIVIDENDS_JSON):
        mock = MagicMock()
        mock.dividends.reset_index.return_value.to_json.return_value = json_str
        return mock

    def test_get_returns_symbol(self):
        with patch("corporate_actions.yf.Ticker", return_value=self._mock_ticker()):
            result = self.dividends.get(symbol="IBM")

        assert result["symbol"] == "IBM"

    def test_get_symbol_uppercased(self):
        with patch("corporate_actions.yf.Ticker", return_value=self._mock_ticker()):
            result = self.dividends.get(symbol="ibm")

        assert result["symbol"] == "IBM"

    def test_get_returns_data_list(self):
        with patch("corporate_actions.yf.Ticker", return_value=self._mock_ticker()):
            result = self.dividends.get(symbol="IBM")

        assert "data" in result
        assert isinstance(result["data"], list)

    def test_get_data_fields(self):
        with patch("corporate_actions.yf.Ticker", return_value=self._mock_ticker()):
            result = self.dividends.get(symbol="IBM")

        assert result["data"][0]["amount"] == 1.66

    def test_get_empty_dividends(self):
        with patch("corporate_actions.yf.Ticker", return_value=self._mock_ticker(json_str="[]")):
            result = self.dividends.get(symbol="TSLA")

        assert result["data"] == []

    def test_get_calls_yf_ticker_with_symbol(self):
        with patch("corporate_actions.yf.Ticker") as mock_yf:
            mock_yf.return_value = self._mock_ticker()
            self.dividends.get(symbol="AAPL")

        mock_yf.assert_called_once_with("AAPL")

    def test_get_different_symbols(self):
        for symbol in ["IBM", "AAPL", "TSLA", "GOOGL"]:
            with patch("corporate_actions.yf.Ticker") as mock_yf:
                mock_yf.return_value = self._mock_ticker()
                result = self.dividends.get(symbol=symbol)

            assert result["symbol"] == symbol


class TestCorporateActionsSplits:

    def setup_method(self):
        self.splits = CorporateActionsSplits()
        self.splits.client = YahooFinance()

    def _mock_ticker(self, json_str=SPLITS_JSON):
        mock = MagicMock()
        mock.splits.reset_index.return_value.to_json.return_value = json_str
        return mock

    def test_get_returns_symbol(self):
        with patch("corporate_actions.yf.Ticker", return_value=self._mock_ticker()):
            result = self.splits.get(symbol="AAPL")

        assert result["symbol"] == "AAPL"

    def test_get_symbol_uppercased(self):
        with patch("corporate_actions.yf.Ticker", return_value=self._mock_ticker()):
            result = self.splits.get(symbol="aapl")

        assert result["symbol"] == "AAPL"

    def test_get_returns_data_list(self):
        with patch("corporate_actions.yf.Ticker", return_value=self._mock_ticker()):
            result = self.splits.get(symbol="AAPL")

        assert "data" in result
        assert isinstance(result["data"], list)

    def test_get_data_fields(self):
        with patch("corporate_actions.yf.Ticker", return_value=self._mock_ticker()):
            result = self.splits.get(symbol="AAPL")

        assert result["data"][0]["split_ratio"] == 4.0

    def test_get_empty_splits(self):
        with patch("corporate_actions.yf.Ticker", return_value=self._mock_ticker(json_str="[]")):
            result = self.splits.get(symbol="IBM")

        assert result["data"] == []

    def test_get_calls_yf_ticker_with_symbol(self):
        with patch("corporate_actions.yf.Ticker") as mock_yf:
            mock_yf.return_value = self._mock_ticker()
            self.splits.get(symbol="TSLA")

        mock_yf.assert_called_once_with("TSLA")

    def test_get_different_symbols(self):
        for symbol in ["IBM", "AAPL", "TSLA", "GOOGL"]:
            with patch("corporate_actions.yf.Ticker") as mock_yf:
                mock_yf.return_value = self._mock_ticker()
                result = self.splits.get(symbol=symbol)

            assert result["symbol"] == symbol
