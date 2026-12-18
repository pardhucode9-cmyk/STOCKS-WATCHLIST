"""Fetch prices for every ticker in companies.json and write data.js.

Run once:            python update_data.py
Keep refreshing:     python update_data.py --watch     (every 60 seconds)
Needs only Python 3.9+, no extra packages. Data source: Yahoo Finance.
"""
import http.cookiejar
import json
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
URL = "https://query1.finance.yahoo.com/v8/finance/chart/{}?{}"
EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)
LOCK = threading.RLock()   # held while companies.json or data.js is read and written together


def chart(symbol, **params):
    url = URL.format(urllib.parse.quote(symbol), urllib.parse.urlencode(params))
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return json.load(response)["chart"]["result"][0]
        except Exception as error:
            unknown = isinstance(error, urllib.error.HTTPError) and error.code == 404
            if attempt == 2 or unknown:
                raise
            time.sleep(2 * (attempt + 1))


def bars(result, field):
    """(timestamp, value) pairs, skipping empty bars."""
    values = result["indicators"]["quote"][0].get(field, [])
    return [(t, v) for t, v in zip(result.get("timestamp", []), values) if v]


def pct(now, then):
    return round((now / then - 1) * 100, 1) if then else None


def ohlc(result, digits=2):
    """[date, open, high, low, close] for the last two years of daily bars."""
    quotes = result["indicators"]["quote"][0]
    offset = result["meta"].get("gmtoffset", 0)
    rows = []
    for stamp, o, h, l, c in zip(result.get("timestamp", []), quotes.get("open", []),
                                 quotes.get("high", []), quotes.get("low", []), quotes.get("close", [])):
        if o and h and l and c:
            date = (EPOCH + timedelta(seconds=stamp + offset)).date().isoformat()
            rows.append([date] + [round(v, digits) for v in (o, h, l, c)])
    return rows[-505:]


def save_chart(symbol, rows):
    """One small file per symbol, loaded by the page only when it is needed."""
    folder = HERE / "charts"
    folder.mkdir(exist_ok=True)
    name = symbol.replace("^", "IDX-")
    (folder / f"{name}.js").write_text(
        f"(window.CHARTS=window.CHARTS||{{}})[{json.dumps(symbol)}]={json.dumps(rows, separators=(',', ':'))};\n",
        encoding="utf-8")


def usd_inr():
    """How many rupees one US dollar buys."""
    daily = chart("INR=X", range="5y", interval="1d")
    meta = daily["meta"]
    rate = meta["regularMarketPrice"]
    rows = ohlc(daily, 4)
    for row in rows:
        # This feed sometimes has single wild highs or lows; keep them near the open and close.
        row[2] = round(min(row[2], max(row[1], row[4]) * 1.015), 4)
        row[3] = round(max(row[3], min(row[1], row[4]) * 0.985), 4)
    today = (EPOCH + timedelta(seconds=meta["regularMarketTime"] + meta.get("gmtoffset", 0))).date().isoformat()
    before = [row for row in rows if row[0] < today]
    save_chart("USDINR", rows)

    def since(days):
        start = (datetime.now(timezone.utc) - timedelta(days=days)).date().isoformat()
        found = [row[4] for row in rows if row[0] <= start]
        return pct(rate, found[-1]) if found else None

    return {"rate": round(rate, 4), "dayChange": pct(rate, before[-1][4]) if before else None,
            "time": meta["regularMarketTime"], "y1": since(365), "m1": since(30)}


def quote(symbol):
    live =chart(symbol, range="1d", interval="1m", includePrePost="true")
    daily = chart(symbol, range="5y", interval="1d")
    monthly = chart(symbol, range="max", interval="1mo")
    meta = live["meta"]

    regular = meta["regularMarketPrice"]
    closes = bars(daily, "close")
    offset = meta.get("gmtoffset", -18000)

    def day(stamp):
        # Not fromtimestamp(): Windows rejects dates before 1970.
        return (EPOCH + timedelta(seconds=stamp + offset)).date()

    today = day(meta["regularMarketTime"])
    before_today = [c for t, c in closes if day(t) < today]
    previous = before_today[-1] if before_today else None

    # Latest pre-market or after-hours trade, if there is one.
    extended = None
    ticks = bars(live, "close")
    if ticks and not symbol.startswith("^"):
        stamp, price = ticks[-1]
        # Seconds since midnight at the exchange: outside 9:30-16:00 is extended trading.
        clock = (stamp + offset) % 86400
        label = "Pre-market" if clock < 34200 else "After hours" if clock >= 57600 else None
        if label and stamp > meta["regularMarketTime"]:
            extended = {"label": label, "price": round(price, 2),
                        "change": pct(price, regular), "time": stamp}

    def close_on_or_before(date):
        found = [c for t, c in closes if day(t) <= date]
        return found[-1] if found else None

    highs = bars(monthly, "high") + bars(daily, "high")
    ath_stamp, ath = max(highs, key=lambda pair: pair[1])
    if meta.get("regularMarketDayHigh", 0) > ath:
        ath_stamp, ath = meta["regularMarketTime"], meta["regularMarketDayHigh"]

    # About 100 points of the last year for the small line chart.
    year = [c for t, c in closes if day(t) > today - timedelta(days=365)]
    step = max(1, len(year) // 100)
    spark = [round(c, 2) for c in year[::step]] + [round(regular, 2)]

    # Biggest peak-to-bottom fall in the last five years (closing prices).
    peak, worst = 0, 0
    for _, close in closes:
        peak = max(peak, close)
        worst = min(worst, close / peak - 1)

    rows = ohlc(daily)
    save_chart(symbol, rows)

    return {
        "candles": rows[-30:],
        "worstFall": round(worst * 100),
        "price": round(regular, 2),
        "priceTime": meta["regularMarketTime"],
        "dayChange": pct(regular, previous),
        "extended": extended,
        "ath": round(ath, 2),
        "athDate": day(ath_stamp).strftime("%b %Y"),
        "fromAth": pct(regular, ath),
        "ytd": pct(regular, close_on_or_before(today.replace(month=1, day=1) - timedelta(days=1))),
        "y1": pct(regular, close_on_or_before(today - timedelta(days=365))),
        "y2": pct(regular, close_on_or_before(today - timedelta(days=730))),
        "listed": day(monthly["meta"].get("firstTradeDate") or monthly["timestamp"][0]).strftime("%b %Y"),
        "spark": spark,
    }


def overnight(symbols):
    """Prices from the 9 pm - 4 am ET session: {symbol: extended}. Empty when Yahoo has none."""
    browser = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def get(url):
        request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with browser.open(request, timeout=20) as response:
            return response.read().decode()

    try:
        get("https://fc.yahoo.com/")      # answers 404, but sets the cookie the next call needs
    except urllib.error.HTTPError:
        pass
    crumb = get("https://query1.finance.yahoo.com/v1/test/getcrumb")
    query = urllib.parse.urlencode({"symbols": ",".join(symbols), "overnightPrice": "true", "crumb": crumb})
    answer = json.loads(get("https://query1.finance.yahoo.com/v7/finance/quote?" + query))
    return read_overnight(answer["quoteResponse"]["result"])


def read_overnight(results):
    found = {}
    for q in results:
        price, stamp = q.get("overnightMarketPrice"), q.get("overnightMarketTime")
        if price and stamp:
            found[q["symbol"]] = {"label": "Overnight", "price": round(price, 2),
                                  "change": pct(price, q.get("regularMarketPrice")), "time": stamp}
    return found


def add_overnight(fresh, night):
    """Use an overnight price only where it is newer than everything else we have."""
    for symbol, extended in night.items():
        new = fresh.get(symbol)
        if new and extended["time"] > max(new["priceTime"], (new["extended"] or {}).get("time", 0)):
            new["extended"] = extended


QUOTE_KEYS = ("candles", "worstFall", "price", "priceTime", "dayChange", "extended", "ath", "athDate",
              "fromAth", "ytd", "y1", "y2", "listed", "spark", "stale")


def load_config():
    return json.loads((HERE / "companies.json").read_text(encoding="utf-8"))


def old_data():
    """Prices already in data.js: ({symbol: quote}, usd/inr, time of last update)."""
    try:
        text = (HERE / "data.js").read_text(encoding="utf-8")
        data = json.loads(text[text.index("{"):text.rindex("}") + 1])
        quotes = {c["symbol"]: {k: c[k] for k in QUOTE_KEYS if k in c}
                  for c in data["companies"] if "price" in c}
        return quotes, data.get("fx"), data["updated"]
    except Exception:
        return {}, None, 0


def write_data(config, quotes, fx, updated):
    """Join the text from companies.json with the prices. Call with LOCK held."""
    data = {
        "fx": fx,
        "updated": updated,
        "site": config["site"],
        "picks": config.get("picks", []),
        "categories": config["categories"],
        "companies": [{**c, **quotes.get(c["symbol"], {"stale": True})} for c in config["companies"]],
    }
    (HERE / "data.js").write_text(
        "window.STOCK_DATA = " + json.dumps(data, separators=(",", ":")) + ";\n",
        encoding="utf-8")


def update():
    symbols = [c["symbol"] for c in load_config()["companies"]]

    def fetch(symbol):
        try:
            return symbol, {**quote(symbol), "stale": False}
        except Exception as error:
            print(f"  {symbol}: {error}", file=sys.stderr)
            return symbol, None

    with ThreadPoolExecutor(max_workers=6) as pool:
        fresh = dict(pool.map(fetch, symbols))
    good = sum(q is not None for q in fresh.values())
    if symbols and not good:
        raise SystemExit("Every request failed; data.js left unchanged.")
    try:
        fx = usd_inr()
    except Exception as error:
        print(f"  USD/INR: {error}", file=sys.stderr)
        fx = None

    try:
        add_overnight(fresh, overnight([s for s in symbols if not s.startswith("^")]))
    except Exception as error:
        print(f"  Overnight prices: {error}", file=sys.stderr)

    with LOCK:   # companies.json is read again, in case it was edited meanwhile
        quotes, old_fx, _ = old_data()
        for symbol, new in fresh.items():
            if new:
                quotes[symbol] = new
            elif symbol in quotes:
                quotes[symbol]["stale"] = True
        write_data(load_config(), quotes, fx or old_fx, int(time.time()))
    print(f"{datetime.now():%H:%M:%S} updated {good}/{len(symbols)}")


def watch():
    while True:
        time.sleep(60)
        try:
            update()
        except (Exception, SystemExit) as error:
            print(error, file=sys.stderr)


if __name__ == "__main__":
    update()
    if "--watch" in sys.argv:
        watch()
