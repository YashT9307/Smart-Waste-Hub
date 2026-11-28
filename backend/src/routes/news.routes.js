const express = require("express");
const { authRequired } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
router.use(authRequired);

// Live headlines from Google News RSS (no API key needed). Cached for 30 minutes so every
// citizen opening Eco Hub does not trigger a new download. If the server has no internet,
// the last good copy (or a small built-in list) is returned instead and `live` is false.
const FEEDS = {
  news: "https://news.google.com/rss/search?q=%22waste+management%22+OR+recycling+OR+%22e-waste%22+India+when:14d&hl=en-IN&gl=IN&ceid=IN:en",
  initiatives:
    "https://news.google.com/rss/search?q=%22cleanliness+drive%22+OR+%22Swachh+Bharat%22+OR+%22plastic+free%22+OR+%22community+clean-up%22+India+when:14d&hl=en-IN&gl=IN&ceid=IN:en",
};
const TTL_MS = 30 * 60 * 1000;
const cache = { at: 0, data: null };

const FALLBACK = {
  news: [
    { title: "Segregate at source: why wet and dry waste must never be mixed", source: "Smart Waste Hub", link: "", publishedAt: null },
    { title: "E-waste rules: how to hand over old phones and chargers to authorised recyclers", source: "Smart Waste Hub", link: "", publishedAt: null },
    { title: "Home composting: turning kitchen scraps into garden gold", source: "Smart Waste Hub", link: "", publishedAt: null },
  ],
  initiatives: [
    { title: "Join your ward's weekend clean-up drive - ask your municipal office for the next date", source: "Smart Waste Hub", link: "", publishedAt: null },
    { title: "Plastic-free neighbourhood challenge: carry a cloth bag for 30 days", source: "Smart Waste Hub", link: "", publishedAt: null },
  ],
};

const decode = (s) =>
  String(s || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();

function parseRss(xml, limit = 8) {
  const items = [];
  const re = /<item>([\s\S]*?)<\/item>/g;
  let m;
  while ((m = re.exec(xml)) && items.length < limit) {
    const block = m[1];
    const pick = (tag) => {
      const t = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`).exec(block);
      return t ? decode(t[1]) : "";
    };
    let title = pick("title");
    let source = pick("source");
    // Google News titles end with " - Publisher"
    const dash = title.lastIndexOf(" - ");
    if (dash > 20) {
      if (!source) source = title.slice(dash + 3);
      title = title.slice(0, dash);
    }
    const link = pick("link");
    const pub = pick("pubDate");
    const when = pub ? new Date(pub) : null;
    if (!title || !/^https?:\/\//.test(link)) continue;
    items.push({ title, source: source || "News", link, publishedAt: when && !isNaN(when) ? when.toISOString() : null });
  }
  return items;
}

async function fetchFeed(url) {
  const res = await fetch(url, { headers: { "User-Agent": "SmartWasteHub/1.0" }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`feed HTTP ${res.status}`);
  return parseRss(await res.text());
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    if (cache.data && Date.now() - cache.at < TTL_MS) return res.json(cache.data);
    try {
      const [news, initiatives] = await Promise.all([fetchFeed(FEEDS.news), fetchFeed(FEEDS.initiatives)]);
      if (!news.length && !initiatives.length) throw new Error("empty feeds");
      cache.data = {
        live: true,
        fetchedAt: new Date().toISOString(),
        news: news.length ? news : FALLBACK.news,
        initiatives: initiatives.length ? initiatives : FALLBACK.initiatives,
      };
      cache.at = Date.now();
      return res.json(cache.data);
    } catch (err) {
      console.error("[news] could not load live headlines:", err.message);
      if (cache.data) return res.json({ ...cache.data, live: false });
      return res.json({ live: false, fetchedAt: null, ...FALLBACK });
    }
  })
);

module.exports = router;
