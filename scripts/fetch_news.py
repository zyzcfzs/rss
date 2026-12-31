#!/usr/bin/env python3
"""Refresh the public RSS/Atom snapshot. Requires Python 3.11+, no packages."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from html import unescape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urljoin, urlsplit, urlunsplit
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET
import json
import logging
import re
import sys
import time
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / "config/feeds.json"
OUTPUT = ROOT / "site/data/news.json"
MAX_BYTES = 5 * 1024 * 1024
UTC = timezone.utc
TRACKERS = {"gclid", "fbclid", "mc_eid", "mc_cid", "at_campaign", "at_medium"}
XML_BASE = "{http://www.w3.org/XML/1998/namespace}base"


def url(value, base=""):
    """Accept only real HTTP(S) targets. Relative paths need an explicit base."""
    try:
        raw = (value or "").strip()
        if not raw or re.search(r'[\s\x00-\x1f\\<>"\x7f]', raw) or raw.startswith(("#", "?")):
            return ""
        if (urlsplit(raw).scheme or raw.startswith("//")) and not urlsplit(raw).hostname:
            return ""
        target = urlsplit(urljoin(base, raw) if base else raw)
        if (target.scheme not in ("http", "https") or not target.hostname
                or target.username is not None or target.port == 0):
            return ""
        return target.geturl()
    except (TypeError, ValueError, AttributeError, UnicodeError):
        return ""


def canonical(link):
    p = urlsplit(link)
    query = [(k, v) for k, v in parse_qsl(p.query, keep_blank_values=True)
             if not k.lower().startswith("utm_") and k.lower() not in TRACKERS]
    return urlunsplit((p.scheme, p.netloc.lower(), p.path.rstrip("/"), urlencode(sorted(query)), ""))


def iso(date):
    return date.astimezone(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def publication(raw):
    for parse in (datetime.fromisoformat, parsedate_to_datetime):
        try:
            date = parse(raw)
            return iso(date if date.tzinfo else date.replace(tzinfo=UTC))
        except (TypeError, ValueError, OverflowError, IndexError):
            continue
    return raw[:100]


def sort_key(item):
    date = item["publishedAt"]
    return date if re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ", date) else ""


class PlainText(HTMLParser):
    """Extract paragraphs and the first illustration, never store markup."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts, self.image, self.skip = [], "", 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "noscript", "iframe"):
            self.skip += 1
        if tag == "img" and not self.image and not self.skip:
            values = dict(attrs)
            self.image = values.get("data-src") or values.get("src", "")
        if tag in ("p", "br", "div", "li", "figcaption", "h2"):
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript", "iframe"):
            self.skip = max(self.skip - 1, 0)
        if tag in ("p", "div", "li", "figcaption"):
            self.parts.append("\n")

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


def plain(raw):
    parser = PlainText()
    try:
        parser.feed(raw[:64000])
        parser.close()
    except (AssertionError, ValueError):
        return "", ""
    blocks = (" ".join(s.split()) for s in "".join(parser.parts).splitlines())
    text = " ".join(s for s in blocks if s and not s.startswith(
        ("本文来自微信公众号", "#欢迎关注", "本文来自微信公号", "文｜作者：", "编者按：", "查看全文", "Read more:")))
    return unescape(text).strip(), parser.image


def tag(e):
    return e.tag.split("}")[-1].lower()


def field(item, *names):
    for name in names:
        for node in item:
            if tag(node) == name:
                value = " ".join(node.itertext()).strip()
                if value:
                    return value
    return ""


def read_entry(item, feed, base):
    base = urljoin(base, item.get(XML_BASE, ""))
    link = ""
    for node in item:
        if tag(node) == "link" and node.get("rel", "alternate") == "alternate":
            link = url(node.get("href") or node.text, urljoin(base, node.get(XML_BASE, "")))
            if link:
                break
    link = link or url(field(item, "guid", "id"))
    title = plain(field(item, "title"))[0].strip()[:400]
    if not title or not link:
        return None

    summary, inline = plain(field(item, "summary", "description"))
    if len(summary) < 35 or not inline:
        # In RSS, media:content can be a thumbnail rather than article text.
        body, body_image = plain(field(item, "encoded", "content", "description"))
        if len(summary) < 35 and len(body) > len(summary):
            summary = body
        inline = inline or body_image
    if len(summary) > 320:
        summary = summary[:320].rstrip() + "…"
    image = ""
    for node in item.iter():
        if tag(node) not in ("image", "thumbnail", "enclosure", "content"):
            continue
        mime = node.get("type", "")
        if node.get("medium", "image") != "image" or (mime and not mime.startswith("image/")):
            continue
        src = node.get("url") or (node.text if tag(node) in ("image", "thumbnail") else "")
        image = url(src, base)
        if image:
            break
    image = image or url(inline, link)
    raw_date = field(item, "pubdate", "published", "date", "updated", "issued")
    return {
        "sourceId": feed["id"], "source": feed["name"], "language": feed["language"],
        "category": feed["category"], "title": title, "summary": summary, "url": link,
        "publishedAt": publication(raw_date), "image": image if image.startswith("https://") else ""
    }


def parse_feed(data, feed, base):
    # Reject DTDs, including UTF-16/32 declarations, before invoking the XML parser.
    if re.search(br"<!\s*(?:DOCTYPE|ENTITY)\b", data.replace(b"\x00", b""), re.I):
        raise ValueError("DTD or entity declarations are not supported")
    root = ET.fromstring(data)
    if tag(root) not in ("rss", "rdf", "feed"):
        raise ValueError(f"Expected RSS/Atom, got <{tag(root)}>")
    base = urljoin(base, root.get(XML_BASE, ""))
    parent = next((n for n in root if tag(n) == "channel"), root) if tag(root) == "rss" else root
    if parent is not root:
        base = urljoin(base, parent.get(XML_BASE, ""))
    parsed, skipped = [], 0
    for node in parent:
        if tag(node) not in ("entry", "item"):
            continue
        try:
            article = read_entry(node, feed, base)
        except (ValueError, TypeError, UnicodeError) as exc:
            logging.warning("[%s] invalid entry: %s", feed["id"], exc)
            article = None
        if article:
            parsed.append(article)
        else:
            skipped += 1
    if skipped:
        logging.warning("[%s] skipped %d invalid entries", feed["id"], skipped)
    if not parsed:
        raise ValueError("No usable entries. Keeping the previous snapshot for this feed.")
    terms = feed.get("keywords", [])
    return [a for a in parsed if not terms or any(t.casefold() in a["title"].casefold() for t in terms)]


def download(feed, timeout):
    req = Request(feed["url"], headers={
        "User-Agent": "RelayReader/1.0 (RSS and Atom aggregator)",
        "Accept": "application/atom+xml, application/rss+xml, application/xml, text/xml, */*;q=0.5",
        "Accept-Encoding": "identity"
    })
    deadline = time.monotonic() + timeout
    with urlopen(req, timeout=timeout) as response:
        target = url(response.geturl())
        if not target:
            raise ValueError("Invalid redirect URL")
        data = bytearray()
        while chunk := response.read1(65536):
            data.extend(chunk)
            if len(data) > MAX_BYTES:
                raise ValueError("Feed exceeds 5 MiB")
            if time.monotonic() > deadline:
                raise TimeoutError(f"Download exceeded {timeout} seconds")
    return parse_feed(bytes(data), feed, target)


def deduplicate(articles):
    result, urls, titles = [], set(), set()
    for article in sorted(articles, key=sort_key, reverse=True):
        key = canonical(article["url"])
        title = unicodedata.normalize("NFKC", article["title"]).casefold()
        title = re.sub(r"\s+", " ", title).strip()
        if key in urls or title in titles:
            continue
        result.append(article)
        urls.add(key)
        titles.add(title)
    return result


def settings(config):
    feeds = config["feeds"]
    if not isinstance(feeds, list) or not feeds:
        raise ValueError("Configure at least one feed")
    ids = set()
    for feed in feeds:
        for key in ("name", "id", "url", "language", "category"):
            if not isinstance(feed.get(key), str) or not feed[key].strip():
                raise ValueError(f"Missing {key} for feed {feed.get('id')}")
        name = feed["id"]
        if not re.fullmatch("[a-z0-9-]+", name) or name in ids:
            raise ValueError(f"Invalid or duplicate feed ID: {name}")
        ids.add(name)
        terms = feed.get("keywords", [])
        if not isinstance(terms, list) or not all(isinstance(t, str) and t.strip() for t in terms):
            raise ValueError(f"Invalid keywords for {name}")
    timeout, limit = config.get("timeoutSeconds", 12), config.get("limitPerFeed", 24)
    if not (isinstance(timeout, int) and 1 <= timeout <= 60 and isinstance(limit, int) and 1 <= limit <= 200):
        raise ValueError("timeoutSeconds must be 1–60, limitPerFeed must be 1–200")
    return feeds, timeout, limit


def refresh(config, output=OUTPUT, fetch=download):
    feeds, timeout, limit = settings(config)
    previous = json.loads(output.read_text(encoding="utf-8")) if output.exists() else {
        "schemaVersion": 1, "articles": [], "sources": []}
    if (previous.get("schemaVersion") != 1 or not isinstance(previous.get("articles"), list)
            or not isinstance(previous.get("sources"), list)):
        raise ValueError("Cannot safely reuse existing JSON. Restore the last valid file from Git.")
    last_success = {s["id"]: s.get("lastSuccess") for s in previous["sources"]}

    def collect(feed):
        try:
            if not url(feed["url"]):
                raise ValueError("Invalid feed URL")
            records = deduplicate(fetch(feed, timeout))[:limit]
            logging.info("[%s] %d articles", feed["id"], len(records))
            return records, True
        except Exception as exc:
            cached = [a for a in previous["articles"] if a["sourceId"] == feed["id"]]
            logging.warning("[%s] %s: %s. Reusing %d articles.", feed["id"],
                            type(exc).__name__, exc, len(cached))
            return cached, False

    with ThreadPoolExecutor(max_workers=5) as pool:
        results = list(pool.map(collect, feeds))
    now = iso(datetime.now(UTC))
    sources, articles = [], []
    for feed, (records, ok) in zip(feeds, results):
        sources.append({k: feed[k] for k in ("id", "name", "category", "language")} | {
            "status": "ok" if ok else "cached" if records else "unavailable",
            "lastSuccess": now if ok else last_success.get(feed["id"])})
        articles.extend(records)
    if not any(ok for _, ok in results) or not articles:
        raise RuntimeError("All feeds failed or returned no matching news. Existing JSON was not modified.")
    snapshot = {"schemaVersion": 1, "updatedAt": now, "sources": sources, "articles": deduplicate(articles)}
    output.parent.mkdir(parents=True, exist_ok=True)
    tmp = output.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(output)
    logging.info("Wrote %d unique articles to %s (%d/%d feeds updated).",
                 len(snapshot["articles"]), output, sum(ok for _, ok in results), len(feeds))
    return snapshot


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    try:
        refresh(json.loads(CONFIG.read_text(encoding="utf-8")))
    except Exception:
        logging.exception("News update aborted")
        sys.exit(1)
