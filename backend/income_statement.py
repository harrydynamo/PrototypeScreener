import json
import yfinance as yf
from yahoo_finance import YahooFinance


class IncomeStatement:
    client: YahooFinance

    symbol: str
    annual_reports: list
    quarterly_reports: list

    fiscal_date_ending: str
    total_revenue: str
    gross_profit: str
    operating_income: str
    ebit: str
    ebitda: str
    net_income: str
    interest_expense: str
    income_before_tax: str
    income_tax_expense: str
    depreciation_and_amortization: str
    operating_expenses: str
    cost_of_revenue: str
    research_and_development: str
    selling_general_and_administrative: str

    def get(self, symbol: str) -> dict:
        ticker = yf.Ticker(symbol)
        annual    = json.loads(ticker.financials.T.reset_index().to_json(orient="records", date_format="iso"))
        quarterly = json.loads(ticker.quarterly_financials.T.reset_index().to_json(orient="records", date_format="iso"))
        currency  = (ticker.fast_info.currency or "USD").upper()
        return {
            "symbol": symbol.upper(),
            "currency": currency,
            "annual_reports": annual,
            "quarterly_reports": quarterly,
        }
