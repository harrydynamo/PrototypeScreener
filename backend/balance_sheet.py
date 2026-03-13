import json
import yfinance as yf
from yahoo_finance import YahooFinance


class BalanceSheet:
    client: YahooFinance

    symbol: str
    annual_reports: list
    quarterly_reports: list

    fiscal_date_ending: str
    total_assets: str
    total_current_assets: str
    cash_and_cash_equivalents: str
    inventory: str
    total_liabilities: str
    total_current_liabilities: str
    long_term_debt: str
    short_term_debt: str
    total_shareholder_equity: str
    retained_earnings: str
    common_stock: str
    goodwill: str
    intangible_assets: str
    investments: str

    def get(self, symbol: str) -> dict:
        ticker = yf.Ticker(symbol)
        annual    = json.loads(ticker.balance_sheet.T.reset_index().to_json(orient="records", date_format="iso"))
        quarterly = json.loads(ticker.quarterly_balance_sheet.T.reset_index().to_json(orient="records", date_format="iso"))
        currency  = (ticker.fast_info.currency or "USD").upper()
        return {
            "symbol": symbol.upper(),
            "currency": currency,
            "annual_reports": annual,
            "quarterly_reports": quarterly,
        }
