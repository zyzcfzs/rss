import json
import tempfile
import unittest
from pathlib import Path
from xml.etree import ElementTree as ET

from scripts import fetch_news as news

BASE = "https://example.org/feed"
A = {"id": "a", "name": "Test A", "url": BASE, "language": "en", "category": "science"}
B = dict(A, id="b", name="另一个来源", language="zh", url="https://example.org/other")
CONFIG = {"feeds": [A, B]}


def article(feed, title, link, date="2026-05-17T03:00:00Z"):
    xml = f"""<rss><channel><item><title>{title}</title>
    <link>{link}</link><pubDate>{date}</pubDate></item></channel></rss>"""
    return news.parse_feed(xml.encode(), feed, BASE)[0]


class ParserTests(unittest.TestCase):
    def test_config(self):
        news.settings(json.loads(news.CONFIG.read_text(encoding="utf-8")))
        with self.assertRaises(ValueError):
            news.settings({"feeds": [A, A]})

    def test_rss(self):
        data = b"""<rss xmlns:media="http://search.yahoo.com/mrss/"><channel><item>
          <title> News &amp; Updates </title><link>https://example.org/news</link>
          <description><![CDATA[<p>Hello &amp; welcome.</p><script>bad()</script>]]></description>
          <media:thumbnail url="https://img.example.org/photo.jpg"/>
          <pubDate>Fri, 01 Jan 2021 08:10:05 +0800</pubDate>
        </item></channel></rss>"""
        first = news.parse_feed(data, A, BASE)[0]
        self.assertEqual(first["publishedAt"], "2021-01-01T00:10:05Z")
        self.assertEqual(first["summary"], "Hello & welcome.")
        self.assertEqual(first["title"], "News & Updates")
        self.assertEqual(first["image"], "https://img.example.org/photo.jpg")
        self.assertEqual(news.parse_feed(data, dict(A, keywords=["missing"]), BASE), [])

    def test_atom_relative_link(self):
        data = b"""<feed xmlns="http://www.w3.org/2005/Atom" xml:base="/posts/">
          <entry><title>New discovery</title><link rel="self" href="do-not-use"/>
            <link href="paper"/><published>2026-05-06T09:00:00+02:00</published>
            <updated>2026-05-07T08:30:12Z</updated><summary>Abstract</summary>
          </entry></feed>"""
        first = news.parse_feed(data, A, BASE)[0]
        self.assertEqual(first["url"], "https://example.org/posts/paper")
        self.assertEqual(first["publishedAt"], "2026-05-06T07:00:00Z")
        self.assertEqual(first["summary"], "Abstract")

    def test_missing_fields_unsafe_links_and_unparsed_date(self):
        data = b"""<rss><channel>
          <item><title>No URL</title></item><item><link>/no-title</link></item>
          <item><title>Unsafe</title><link>javascript:alert(1)</link></item>
          <item><title>Good</title><link>/ok</link><pubDate>late August</pubDate></item>
          <item><title>Via GUID</title><guid>https://example.com/id</guid></item>
        </channel></rss>"""
        with self.assertLogs(level="WARNING"):
            items = news.parse_feed(data, A, BASE)
        self.assertEqual(len(items), 2)
        self.assertEqual(items[0]["publishedAt"], "late August")
        self.assertEqual(items[0]["summary"], "")
        self.assertEqual(items[1]["publishedAt"], "")
        for invalid in ["https://", "http://bad:67890/", "ftp://bad.org", "not a URL", "https://a:b@test.org", "//"]:
            self.assertFalse(news.url(invalid), invalid)

    def test_invalid_documents(self):
        for doc in [b"broken", b"<rss><channel/></rss>", b"<html/>", b"<!DOCTYPE rss><rss/>"]:
            with self.assertRaises((ET.ParseError, ValueError)):
                news.parse_feed(doc, A, BASE)

    def test_tracking_title_dedup_and_time_sort(self):
        old = article(A, "Outdated", "/path?utm_source=rss", "2026-03-01T00:00:00Z")
        new = article(B, "Breaking", "/path#hash")
        duplicate = article(A, "BREAKING", "/other", "2026-02-01T00:00:00Z")
        missing = article(B, "No date", "/third", "unknown")
        self.assertEqual(news.deduplicate([missing, duplicate, old, new]), [new, missing])


class UpdateTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.file = Path(tmp.name) / "data/news.json"
        news.refresh(CONFIG, self.file, lambda f, _: [article(f, f["id"], "/" + f["id"])])

    def test_partial_failure(self):
        def fetch(feed, timeout):
            self.assertEqual(timeout, 12)
            if feed["id"] == "a":
                raise TimeoutError("Test timeout")
            return [article(feed, "New", "/fresh")]
        with self.assertLogs(level="WARNING"):
            data = news.refresh(CONFIG, self.file, fetch)
        self.assertEqual([a["title"] for a in data["articles"]], ["a", "New"])
        self.assertEqual([s["status"] for s in data["sources"]], ["cached", "ok"])

    def test_total_failure_does_not_change_file(self):
        before = self.file.read_bytes()
        with self.assertRaises(RuntimeError), self.assertLogs(level="WARNING"):
            news.refresh(CONFIG, self.file, lambda f, _: news.parse_feed(b"<rss>", f, BASE))
        self.assertEqual(before, self.file.read_bytes())

    def test_deleting_a_feed(self):
        data = news.refresh({"feeds": [A]}, self.file, lambda f, _: [article(A, "Only", "/one")])
        self.assertEqual([a["sourceId"] for a in data["articles"]], ["a"])


if __name__ == "__main__":
    unittest.main()
