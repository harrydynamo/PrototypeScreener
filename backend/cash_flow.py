import json
import yfinance as yf
from yahoo_finance import YahooFinance


class CashFlow:
    client: YahooFinance

    symbol: str
    annual_reports: list
    quarterly_reports: list

    fiscal_date_ending: str
    operating_cashflow: str
    investing_cashflow: str
    financing_cashflow: str
    free_cashflow: str
    capital_expenditures: str
    net_income: str
    depreciation_and_amortization: str
    change_in_working_capital: str

    def get(self, symbol: str) -> dict:
        ticker = yf.Ticker(symbol)
        annual    = json.loads(ticker.cashflow.T.reset_index().to_json(orient="records", date_format="iso"))
        quarterly = json.loads(ticker.quarterly_cashflow.T.reset_index().to_json(orient="records", date_format="iso"))
        currency  = (ticker.fast_info.currency or "USD").upper()
        return {
            "symbol": symbol.upper(),
            "currency": currency,
            "annual_reports": annual,
            "quarterly_reports": quarterly,
        }
