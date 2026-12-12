
import os
import time
from urllib.error import HTTPError
import json
import gzip
import math
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from collections import Counter
from urllib.request import Request, urlopen

API_URL = "https://api.pulsescore.net/api/betclic/soccer/events"
API_KEY = os.environ.get("PULSESCORE_API_KEY")
OUTPUT = Path("data/betclic_odds.json")
LIMIT = 30
MAX_PAGES = 30


def utc_now():
    return datetime.now(timezone.utc)


def normalize(value):
    return "".join(
        c for c in unicodedata.normalize("NFKD", str(value))
        if not unicodedata.combining(c)
    ).lower()


def fetch_page(page):
    url = f"{API_URL}?limit={LIMIT}&page={page}"
    request = Request(url, headers={
        "X-Secret": API_KEY,
        "Accept": "application/json",
        "Accept-Encoding": "gzip"
    })

    time.sleep(5)

    for attempt in range(5):
        try:
            with urlopen(request, timeout=60) as response:
                body = response.read()
                if response.headers.get("Content-Encoding") == "gzip":
                    body = gzip.decompress(body)
                return json.loads(body)
        except HTTPError as error:
            if error.code != 429 or attempt == 4:
                raise
            retry_after = error.headers.get("Retry-After")
            try:
                delay = int(retry_after)
            except (TypeError, ValueError):
                delay = 60 * (attempt + 1)
            delay = max(60, delay)
            print(
                f"Rate limit reached on page {page}. "
                f"Waiting {delay} seconds.",
                flush=True
            )
            time.sleep(delay)


def market_category(market):
    category = market.get("canonicalMarket", "OTHER")
    name = normalize(market.get("rawName", ""))

    if category == "OTHER" and "corner" in name:
        return "CORNERS"

    return category


def clean_market(market):
    if market.get("isActive") is not True:
        return None

    if market.get("suspended") is not False:
        return None

    selections = []

    for selection in market.get("selections", []):
        if selection.get("isActive") is not True:
            continue

        if selection.get("suspended") is not False:
            continue

        try:
            odds = float(selection.get("odds"))
        except (ValueError, TypeError):
            continue

        if not math.isfinite(odds) or odds <= 1:
            continue

        item = {
            key: selection[key]
            for key in (
                "selectionId", "canonicalOutcome",
                "rawName", "line", "context"
            )
            if key in selection
        }

        item["odds"] = odds
        selections.append(item)

    if not selections:
        return None

    result = {
        key: market[key]
        for key in (
            "marketId", "canonicalMarket",
            "rawName", "period", "line", "context"
        )
        if key in market
    }

    result["category"] = market_category(market)
    result["selections"] = selections

    return result


def clean_event(event, captured_at):
    if event.get("live") is not False:
        return None

    if event.get("suspended") is not False:
        return None

    try:
        kickoff = datetime.fromisoformat(
            event["startTime"].replace("Z", "+00:00")
        )
    except (KeyError, ValueError, TypeError):
        return None

    if kickoff.tzinfo is None or kickoff <= captured_at:
        return None

    markets = []

    for market in event.get("markets", []):
        cleaned = clean_market(market)

        if cleaned:
            markets.append(cleaned)

    if not markets:
        return None

    result = {
        key: event[key]
        for key in (
            "eventId", "betradarId", "home", "away",
            "league", "country", "startTime", "updatedAt"
        )
        if key in event
    }

    result["capturedAt"] = captured_at.isoformat()
    result["markets"] = markets

    return result


def main():
    if not API_KEY:
        raise RuntimeError("Missing PULSESCORE_API_KEY")

    events = []
    seen = set()
    categories = Counter()
    page = 1

    while True:
        if page > MAX_PAGES:
            raise RuntimeError("Pagination limit exceeded")

        payload = fetch_page(page)
        captured_at = utc_now()

        if not isinstance(payload.get("events"), list):
            raise RuntimeError("Invalid API response")

        batch = payload["events"]

        print(
            f"Page {page}/{payload.get('totalPages')}: "
            f"{len(batch)} events"
        )

        for event in batch:
            event_id = event.get("eventId")

            if not event_id:
                raise RuntimeError("Missing event ID")

            if event_id in seen:
                raise RuntimeError("Duplicate event across pages")

            seen.add(event_id)

            cleaned = clean_event(event, captured_at)

            if not cleaned:
                continue

            events.append(cleaned)

            for market in cleaned["markets"]:
                categories[market["category"]] += 1

        has_next = payload.get("hasNextPage")

        if has_next is False:
            break

        if has_next is not True or not batch:
            raise RuntimeError("Invalid pagination")

        page += 1

    if not events:
        raise RuntimeError(
            "No valid prematch events. Existing data preserved."
        )

    selection_count = sum(
        len(market["selections"])
        for event in events
        for market in event["markets"]
    )

    result = {
        "source": "PulseScore",
        "bookmaker": "Betclic",
        "sport": "soccer",
        "mode": "prematch",
        "updated_at": utc_now().isoformat(),
        "pages": page,
        "received_events": len(seen),
        "event_count": len(events),
        "selection_count": selection_count,
        "categories": dict(categories),
        "events": events
    }

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)

    temporary = OUTPUT.with_suffix(".tmp")

    temporary.write_text(
        json.dumps(
            result,
            ensure_ascii=False,
            separators=(",", ":"),
            allow_nan=False
        ),
        encoding="utf-8"
    )

    temporary.replace(OUTPUT)

    print(f"Events: {len(events)}")
    print(f"Selections: {selection_count}")
    print(f"Categories: {dict(categories)}")
    print(f"Output: {OUTPUT}")


if __name__ == "__main__":
    main()

