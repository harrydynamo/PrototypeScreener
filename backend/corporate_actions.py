import json
import yfinance as yf
from yahoo_finance import YahooFinance


class CorporateActionsDividends:
    client: YahooFinance

    symbol: str
    date: str
    amount: float

    def get(self, symbol: str) -> dict:
        ticker = yf.Ticker(symbol)
        divs = ticker.dividends.reset_index()
        divs.columns = ["date", "amount"]
        data     = json.loads(divs.to_json(orient="records", date_format="iso"))
        currency = (ticker.fast_info.currency or "USD").upper()
        return {"symbol": symbol.upper(), "currency": currency, "data": data}


class CorporateActionsSplits:
    client: YahooFinance

    symbol: str
    date: str
    split_ratio: float

    def get(self, symbol: str) -> dict:
        ticker = yf.Ticker(symbol)
        splits = ticker.splits.reset_index()
        splits.columns = ["date", "split_ratio"]
        data = json.loads(splits.to_json(orient="records", date_format="iso"))
        return {"symbol": symbol.upper(), "data": data}
