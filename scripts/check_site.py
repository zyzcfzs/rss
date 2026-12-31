"""Offline pre-deployment checks. Run from any directory with Python 3.11+."""
import json
import sys
from datetime import datetime
from fetch_news import ROOT, OUTPUT, deduplicate, url


def check():
    for file in ("index.html", "css/style.css", "js/app.js", "js/preferences.js", "js/i18n.js",
                 "js/news.js", "js/icons.js", "assets/fonts/font.css", "assets/fonts/OFL.txt",
                 "assets/relay.svg"):
        if not (ROOT / "site" / file).is_file():
            raise ValueError(f"Missing site/{file}")
    for name in ("hero", "camera", "japan", "markets", "train", "auto", "newyear", "rain", "technology", "world", "business", "sports", "design"):
        if not (ROOT / "site/assets/images" / (name + ".webp")).is_file():
            raise ValueError(f"Missing cover: {name}")
    snapshot = json.loads(OUTPUT.read_text(encoding="utf-8"))
    if snapshot["schemaVersion"] != 1:
        raise ValueError("Expected schemaVersion 1")
    datetime.fromisoformat(snapshot["updatedAt"])
    sources = {s["id"] for s in snapshot["sources"]}
    articles = snapshot["articles"]
    if not isinstance(articles, list) or not articles:
        raise ValueError("No articles in snapshot")
    for i, a in enumerate(articles):
        if a["sourceId"] not in sources or not url(a["url"]):
            raise ValueError(f"Invalid source or URL for article {i}")
        for field in ("sourceId", "source", "language", "category", "title", "url", "publishedAt", "summary", "image"):
            if not isinstance(a[field], str) or (not a[field] and field not in ("image", "summary", "publishedAt")):
                raise ValueError(f"Invalid {field} for article {i}")
    if articles != deduplicate(articles):
        raise ValueError("News must be unique and newest first")
    print(f"OK: {len(articles)} unique articles across {len(sources)} feeds. Updated {snapshot['updatedAt']}")


if __name__ == "__main__":
    try:
        check()
    except Exception as exc:
        sys.exit(f"Site validation failed: {exc}")
