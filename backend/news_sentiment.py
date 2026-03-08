import yfinance as yf
from yahoo_finance import YahooFinance


class NewsSentiment:
    client: YahooFinance

    title: str
    summary: str
    link: str
    publisher: str
    pub_date: str
    thumbnail: str

    def get(self, symbol: str) -> dict:
        ticker = yf.Ticker(symbol)
        raw = ticker.news or []

        news = []
        for item in raw:
            c = item.get("content", {})
            news.append({
                "title":     c.get("title", ""),
                "summary":   c.get("summary", ""),
                "link":      (c.get("clickThroughUrl") or c.get("canonicalUrl") or {}).get("url", ""),
                "publisher": (c.get("provider") or {}).get("displayName", ""),
                "pub_date":  c.get("pubDate", ""),
                "thumbnail": (c.get("thumbnail") or {}).get("resolutions", [{}])[1].get("url", "") if (c.get("thumbnail") or {}).get("resolutions") else "",
            })

        return {"symbol": symbol.upper(), "news": news}
