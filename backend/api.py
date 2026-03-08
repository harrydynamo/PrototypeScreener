import yfinance as yf
from fastapi import APIRouter, HTTPException

from yahoo_finance import YahooFinance
from news_sentiment import NewsSentiment
from income_statement import IncomeStatement
from balance_sheet import BalanceSheet
from cash_flow import CashFlow
from corporate_actions import CorporateActionsDividends, CorporateActionsSplits
from indian_stocks import IndianStocks

router = APIRouter(prefix="/api")

_client = YahooFinance()


@router.get("/exchange-rate")
def get_exchange_rate():
    try:
        rate = yf.Ticker("USDINR=X").fast_info.last_price
        return {"rate": round(float(rate), 4), "from": "USD", "to": "INR"}
    except Exception:
        return {"rate": 83.5, "from": "USD", "to": "INR"}


@router.get("/news/{symbol}")
def get_news(symbol: str):
    news = NewsSentiment()
    news.client = _client
    return news.get(symbol=symbol)


@router.get("/income-statement/{symbol}")
def get_income_statement(symbol: str):
    income = IncomeStatement()
    income.client = _client
    return income.get(symbol=symbol)


@router.get("/balance-sheet/{symbol}")
def get_balance_sheet(symbol: str):
    balance = BalanceSheet()
    balance.client = _client
    return balance.get(symbol=symbol)


@router.get("/cash-flow/{symbol}")
def get_cash_flow(symbol: str):
    cash = CashFlow()
    cash.client = _client
    return cash.get(symbol=symbol)


@router.get("/dividends/{symbol}")
def get_dividends(symbol: str):
    dividends = CorporateActionsDividends()
    dividends.client = _client
    return dividends.get(symbol=symbol)


@router.get("/splits/{symbol}")
def get_splits(symbol: str):
    splits = CorporateActionsSplits()
    splits.client = _client
    return splits.get(symbol=symbol)


# ── Indian Stock Market ─────────────────────────────────────
_indian = IndianStocks()


def _nse_call(fn):
    """Run an NSE fetch function; convert any exception to a JSON 503 response."""
    try:
        return fn()
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"NSE API error: {exc}")


@router.get("/indian-stocks/nifty500")
def get_nifty500_stocks():
    return _nse_call(_indian.get_nifty500)


@router.get("/indian-stocks/microcap")
def get_microcap_stocks():
    return _nse_call(_indian.get_microcap)


@router.get("/indian-stocks/midcap")
def get_midcap_stocks():
    return _nse_call(_indian.get_midcap)


@router.get("/indian-stocks/smallcap")
def get_smallcap_stocks():
    return _nse_call(_indian.get_smallcap)


@router.get("/indian-stocks/all")
def get_all_indian_stocks():
    return _nse_call(_indian.get_all)


@router.get("/indian-stocks/all-listed")
def get_all_nse_listed():
    return _nse_call(_indian.get_all_nse)
