import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from unittest.mock import patch, MagicMock
from news_sentiment import NewsSentiment
from yahoo_finance import YahooFinance


# Raw yfinance 1.x news structure (nested under "content")
MOCK_RAW_NEWS = [
    {
        "id": "abc123",
        "content": {
            "title": "IBM Reports Strong Q3 Earnings",
            "summary": "IBM beat analyst expectations with strong cloud revenue.",
            "pubDate": "2024-10-20T13:12:00Z",
            "provider": {"displayName": "Reuters"},
            "clickThroughUrl": {"url": "https://finance.yahoo.com/news/ibm-q3"},
            "thumbnail": {
                "resolutions": [
                    {"url": "https://example.com/img_large.jpg", "width": 1920, "height": 1080},
                    {"url": "https://example.com/img_thumb.jpg", "width": 170, "height": 128},
                ]
            },
        },
    },
    {
        "id": "def456",
        "content": {
            "title": "IBM Cloud Revenue Surges",
            "summary": "Cloud division grows 15% YoY.",
            "pubDate": "2024-10-19T10:00:00Z",
            "provider": {"displayName": "Bloomberg"},
            "canonicalUrl": {"url": "https://bloomberg.com/news/ibm-cloud"},
            "thumbnail": None,
        },
    },
]


class TestNewsSentiment:

    def setup_method(self):
        self.news = NewsSentiment()
        self.news.client = YahooFinance()

    def _mock_ticker(self, raw=None):
        mock = MagicMock()
        mock.news = raw if raw is not None else MOCK_RAW_NEWS
        return mock

    def test_get_returns_symbol_and_news(self):
        with patch("news_sentiment.yf.Ticker", return_value=self._mock_ticker()):
            result = self.news.get(symbol="IBM")

        assert result["symbol"] == "IBM"
        assert "news" in result
        assert isinstance(result["news"], list)

    def test_get_symbol_uppercased(self):
        with patch("news_sentiment.yf.Ticker", return_value=self._mock_ticker()):
            result = self.news.get(symbol="ibm")

        assert result["symbol"] == "IBM"

    def test_get_news_count(self):
        with patch("news_sentiment.yf.Ticker", return_value=self._mock_ticker()):
            result = self.news.get(symbol="IBM")

        assert len(result["news"]) == 2

    def test_get_normalizes_title(self):
        with patch("news_sentiment.yf.Ticker", return_value=self._mock_ticker()):
            result = self.news.get(symbol="IBM")

        assert result["news"][0]["title"] == "IBM Reports Strong Q3 Earnings"

    def test_get_normalizes_publisher(self):
        with patch("news_sentiment.yf.Ticker", return_value=self._mock_ticker()):
            result = self.news.get(symbol="IBM")

        assert result["news"][0]["publisher"] == "Reuters"

    def test_get_normalizes_link_from_clickthrough(self):
        with patch("news_sentiment.yf.Ticker", return_value=self._mock_ticker()):
            result = self.news.get(symbol="IBM")

        assert result["news"][0]["link"] == "https://finance.yahoo.com/news/ibm-q3"

    def test_get_normalizes_link_from_canonical(self):
        with patch("news_sentiment.yf.Ticker", return_value=self._mock_ticker()):
            result = self.news.get(symbol="IBM")

        assert result["news"][1]["link"] == "https://bloomberg.com/news/ibm-cloud"

    def test_get_normalizes_thumbnail(self):
        with patch("news_sentiment.yf.Ticker", return_value=self._mock_ticker()):
            result = self.news.get(symbol="IBM")

        assert result["news"][0]["thumbnail"] == "https://example.com/img_thumb.jpg"

    def test_get_empty_thumbnail_when_none(self):
        with patch("news_sentiment.yf.Ticker", return_value=self._mock_ticker()):
            result = self.news.get(symbol="IBM")

        assert result["news"][1]["thumbnail"] == ""

    def test_get_normalizes_pub_date(self):
        with patch("news_sentiment.yf.Ticker", return_value=self._mock_ticker()):
            result = self.news.get(symbol="IBM")

        assert result["news"][0]["pub_date"] == "2024-10-20T13:12:00Z"

    def test_get_empty_news(self):
        with patch("news_sentiment.yf.Ticker", return_value=self._mock_ticker(raw=[])):
            result = self.news.get(symbol="AAPL")

        assert result["news"] == []

    def test_get_calls_yf_ticker_with_symbol(self):
        with patch("news_sentiment.yf.Ticker") as mock_yf:
            mock_yf.return_value = self._mock_ticker()
            self.news.get(symbol="TSLA")

        mock_yf.assert_called_once_with("TSLA")

    def test_get_different_symbols(self):
        for symbol in ["IBM", "AAPL", "TSLA", "GOOGL"]:
            with patch("news_sentiment.yf.Ticker") as mock_yf:
                mock_yf.return_value = self._mock_ticker()
                result = self.news.get(symbol=symbol)

            assert result["symbol"] == symbol
