"""Render real Liquid head + snippets with Shopify-shaped fixtures, not a live Shopify runtime.
Run: python -m pip install python-liquid==3.0.0 lxml
     python tests/seo_liquid_regression.py --root .
"""
import argparse
import json
from pathlib import Path
import unittest
from liquid import Environment, DictLoader
from lxml import html

parser = argparse.ArgumentParser()
parser.add_argument("--root", type=Path, default=Path("."))
args, remaining = parser.parse_known_args()
ROOT = args.root
ARTICLE_SLUGS = (
    "indoor-pflanzenwelt-planen-checkliste-licht-gefaess-substrat",
    "pflanzenlampe-dunkler-raum-zimmerpflanzen",
    "interieur-solution-pflanzenraum",
    "interieur-begruenung-led-gefaess-substrat-pflanzen",
    "pflanzenlampe-watt-ppf-ppfd-abstand-flaeche",
    "pflanzenlicht-im-winter-led-abstand-dauer",
    "trauermuecken-zimmerpflanzen-winter-loswerden",
)
PAGE_SLUGS = ("anthurium-substrat", "venso-pflanzenlampen-kaufberatung")
PRODUCT = "venso-sunlite-xl-25w-led-pflanzenlampe"
LOCALES = ("de", "en")
HOME = {
    "de": ("LED-Pflanzenlampen für Zimmerpflanzen | LEAFerservice",
           "LED-Pflanzenlampen für dunkle Räume, große Monstera und Pflanzenregale. VENSO, SANSI und weitere Marken vergleichen, passende Substrate entdecken."),
    "en": ("LED Grow Lights for Houseplants | LEAFerservice",
           "Find LED grow lights for dark rooms, large Monstera and plant shelves. Compare VENSO, SANSI and other brands, and choose suitable potting mixes."),
}
DOMAIN = "https://leaferservice.com"
TOKEN = "fixture-verification-token"

def make_env():
    snippets = {p.stem: p.read_text() for p in (ROOT / "snippets").glob("*.liquid")}
    env = Environment(loader=DictLoader(snippets))
    # Shopify-only filters replaced with deterministic fixtures. Core control
    # flow, interpolation, includes, render scopes and escaping use Liquid.
    env.filters.update({
        "json": lambda _ctx, x: json.dumps(x, ensure_ascii=False, default=str),
        "money": lambda _ctx, x: "€0.00",
        "money_without_currency": lambda _ctx, x: "0.00",
        "asset_url": lambda _ctx, x: "/assets/" + str(x),
        "stylesheet_tag": lambda _ctx, x: '<link rel="stylesheet" href="' + str(x) + '">',
        "image_url": lambda _ctx, x, **kw: "//cdn.example.test/logo.png",
        "img_url": lambda _ctx, x, *a: "//cdn.example.test/image.png",
        "t": lambda _ctx, x, **kw: {"nature_explorer.seo.title": "Nature Explorer | LEAFerservice",
                              "nature_explorer.seo.description": "Nature Explorer fixture"}.get(x, x),
    })
    return env

def render(kind, locale, slug="", suffix="", *, optimized=True, fallback=True, schemas=True,
           verification=TOKEN, tapita=False, prefix=True, logo=True, page_title=None,
           same_as=None, article_title_tag="", extra_header=""):
    path = {"index": "/", "article": "/blogs/leafers-nice2know-blog/" + slug,
            "page": "/pages/" + slug, "product": "/products/" + slug}[kind]
    native = ("Geprüfter Titel & Licht" if locale == "de" else "Reviewed title & light",
              'Geprüfte Beschreibung "DE"' if locale == "de" else 'Reviewed description "EN"')
    cfg = {
        "index_title": "Old Booster home" if optimized else "",
        "index_desc": "Old Booster description" if optimized else "",
        "auto_meta_title_active": optimized,
        "auto_meta_desc_active": optimized,
        "auto_meta_title_rules": "custom",
        "auto_meta_desc_rules": "custom",
        "disable_native_meta_fallback": not fallback,
        "google_verification_meta_tag": verification,
        "google_snippets_enabled": schemas,
        "company_logo_url": "https://cdn.example.test/booster.png",
        "same_as": ["https://example.test/social"] if same_as is None else same_as,
    }
    for k in ("blogs", "pages", "products"):
        cfg["auto_meta_title_" + k + "_template"] = "Booster title [title]"
        cfg["auto_meta_desc_" + k + "_template"] = "Booster description [title]"
    shop = {"name": "LEAFerservice", "domain": "leaferservice.com", "secure_url": DOMAIN,
            "description": "Shop description", "locale": locale,
            "currency": "EUR", "money_format": "amount", "phone": "+49 fixture",
            "address": {"street": 'Fixture "street"', "city": "Arnsberg", "province": "NRW",
                        "zip": "59755", "country_code": "DE"},
            "brand": {"logo": "fixture" if logo else "", "square_logo": ""},
            "published_locales": [{"primary": True, "iso_code": "de"},
                                  {"primary": False, "iso_code": "en"}],
            "metafields": {"booster_apps_seo": {"config": {"value": cfg}}}}
    if tapita:
        shop["metafields"]["tapita-seo-schema"] = {"tapita-ai-meta-object-1": {
            "value": [{"language": locale, "handle": path, "title": "Stale Tapita title",
                       "description": "Stale Tapita description"}]}}
    variant = {"id": 4242, "sku": "SKU-FIXTURE", "price": 1999, "available": True, "url": path + "?variant=4242"}
    resource = {"handle": slug, "title": "Fixture item", "description": "<p>Fixture body</p>",
                "content": "Fixture body", "excerpt": "Fixture excerpt", "author": "Fixture author",
                "published_at": "2026-12-20", "created_at": "2026-12-20", "updated_at": "2026-12-20",
                "url": path, "vendor": "LEAFerservice", "featured_image": "fixture",
                "metafields": {"custom": {"seo_title": {"value": "Stale custom title"},
                "seo_description": {"value": "Stale custom description"}}, "booster_apps_seo": {"config": {"value": {}}},
                "global": {"title_tag": {"value": article_title_tag} if article_title_tag else {}}},
                "variants": [variant], "selected_or_first_available_variant": variant, "collections": []}
    if kind == "article" and prefix:
        resource["handle"] = "leafers-nice2know-blog/" + slug
    # Shopify content_for_header is unavailable locally; synthetic hreflang only
    # establishes that the layout retains the fixture (not real Shopify output).
    header = ''.join(f'<link rel="alternate" hreflang="{l}" href="{DOMAIN}{"/en" if l=="en" else ""}{path}">' for l in LOCALES)
    header += extra_header
    ctx = dict(shop=shop, template={"name": kind, "suffix": suffix},
               request={"page_type": kind, "locale": {"iso_code": locale, "root_url": "/en" if locale=="en" else "/"}, "path": ("/en" if locale=="en" else "") + path},
               page_title=page_title or native[0], page_description=native[1], current_page=1,
               canonical_url=DOMAIN + ("/en" if locale=="en" else "") + path,
               settings={}, content_for_header=header,
               cart={"currency": {"iso_code": "EUR"}},
               blog={"handle": "leafers-nice2know-blog"})
    ctx[kind] = resource
    source = (ROOT / "layout/theme.liquid").read_text().split("</head>", 1)[0] + "</head></html>"
    output = make_env().parse(source).render(ctx)
    return html.fromstring(output), output, native, ctx["canonical_url"]

class SeoTests(unittest.TestCase):
    def assert_metadata(self, doc, expected):
        self.assertEqual(len(doc.xpath("//head/title")), 1)
        self.assertEqual(doc.xpath("//head/title/text()"), [expected[0]])
        self.assertEqual(doc.xpath('//head/meta[@name="description"]/@content'), [expected[1]])
    def schema(self, doc, kind):
        return [v for node in doc.xpath('//head/script[@type="application/ld+json"]/text()')
                for v in [json.loads(node)] if v.get("@type") == kind]
    def test_home_matrix(self):
        for locale in LOCALES:
            for optimized in (True, False):
                for fallback in (True, False):
                    for schemas in (True, False):
                        with self.subTest(locale=locale, optimized=optimized, fallback=fallback, schemas=schemas):
                            doc, raw, _, canonical = render("index", locale, optimized=optimized,
                                                          fallback=fallback, schemas=schemas, tapita=True)
                            self.assert_metadata(doc, HOME[locale])
                            self.assertEqual(doc.xpath('//meta[@name="google-site-verification"]/@content'), [TOKEN])
                            self.assertEqual(len(self.schema(doc, "WebSite")), int(schemas))
                            org, = self.schema(doc, "Organization")
                            self.assertEqual(org["@id"], DOMAIN + "#organization")
                            self.assertEqual(org["sameAs"], ["https://example.test/social"])
                            self.assertEqual(org["address"]["@type"], "PostalAddress")
                            self.assertEqual(org["address"]["streetAddress"], "Franz-Stock-Straße 14")
                            self.assertEqual(org["address"]["postalCode"], "59755")
                            self.assertEqual(org["address"]["addressLocality"], "Arnsberg")
                            self.assertEqual(org["address"]["addressCountry"], "DE")
                            self.assertEqual(org["geo"]["@type"], "GeoCoordinates")
                            self.assertAlmostEqual(org["geo"]["latitude"], 51.453999)
                            self.assertAlmostEqual(org["geo"]["longitude"], 7.969349)
                            self.assertEqual([area["name"] for area in org["areaServed"]],
                                             ["Arnsberg-Neheim", "Sauerland", "Deutschland"])
                            self.assertNotIn("openingHours", org)
                            self.assertNotIn("openingHoursSpecification", org)
                            self.assertEqual(doc.xpath('//link[@rel="canonical"]/@href'), [canonical])
                            self.assertEqual(doc.xpath('//link[@rel="alternate"]/@hreflang'), list(LOCALES))
                            self.assertNotIn("Stale Tapita", raw)
    def test_verification_formats_and_logo_fallback(self):
        for locale in LOCALES:
            for verification in ("", '<meta name="google-site-verification" content="fixture-html">'):
                with self.subTest(locale=locale, verification=verification):
                    doc, _, _, _ = render("index", locale, verification=verification, logo=False)
                    self.assertEqual(doc.xpath('//meta[@name="google-site-verification"]/@content'),
                                     ["fixture-html"] if verification else [])
                    org, = self.schema(doc, "Organization")
                    self.assertEqual(org.get("logo", {}).get("url"), "https://cdn.example.test/booster.png")
    def test_reviewed_articles(self):
        for locale in LOCALES:
            for slug in ARTICLE_SLUGS:
                for prefix in (True, False):
                    for tapita in (True, False):
                        with self.subTest(locale=locale, slug=slug, prefix=prefix, tapita=tapita):
                            doc, raw, native, _ = render("article", locale, slug, prefix=prefix,
                                                        fallback=False, tapita=tapita)
                            self.assert_metadata(doc, native)
                            self.assertTrue(self.schema(doc, "Article"))
                            self.assertEqual(len(self.schema(doc, "WebSite")), 1)
                            self.assertNotIn("Stale Tapita", raw)
    def test_reviewed_pages_product(self):
        for locale in LOCALES:
            for kind, slug in [("page", s) for s in PAGE_SLUGS] + [("product", PRODUCT)]:
                with self.subTest(locale=locale, kind=kind, slug=slug):
                    doc, raw, native, _ = render(kind, locale, slug, fallback=False, tapita=True)
                    self.assert_metadata(doc, native)
                    self.assertEqual(doc.xpath('//meta[@property="og:title"]/@content'), [native[0]])
                    self.assertEqual(doc.xpath('//meta[@property="og:description"]/@content'), [native[1]])
                    if kind == "product":
                        products = self.schema(doc, "Product")
                        self.assertEqual(len(products), 1)
                        product = products[0]
                        self.assertEqual(product["name"], "Fixture item")
                        self.assertEqual(product["sku"], "SKU-FIXTURE")
                        self.assertEqual(product["brand"]["name"], "LEAFerservice")
                        self.assertIsInstance(product["offers"], list)
                        offer, = product["offers"]
                        self.assertEqual(offer["priceCurrency"], "EUR")
                        self.assertEqual(offer["availability"], "InStock")
                        self.assertEqual(offer["itemCondition"], "https://schema.org/NewCondition")
                    self.assertNotIn("Stale Tapita", raw)
    def test_unreviewed_routes_and_type_collision(self):
        for locale in LOCALES:
            for kind, slug in (("article", ARTICLE_SLUGS[0]+"-other"), ("page", ARTICLE_SLUGS[0]),
                               ("article", PAGE_SLUGS[0]), ("product", "other-product")):
                with self.subTest(locale=locale, kind=kind, slug=slug):
                    doc, _, native, _ = render(kind, locale, slug, fallback=False)
                    if kind == "article":
                        self.assert_metadata(doc, (native[0], "Booster description Fixture item"))
                    else:
                        self.assert_metadata(doc, ("Booster title Fixture item", "Booster description Fixture item"))
                    doc, _, native, _ = render(kind, locale, slug, fallback=True)
                    if kind == "article":
                        self.assert_metadata(doc, (native[0], native[1] if locale=="en" else
                                                   "Booster description Fixture item"))
                    else:
                        self.assert_metadata(doc, native if locale=="en" else
                                             ("Booster title Fixture item", "Booster description Fixture item"))
                    if kind == "product":
                        self.assertEqual(len(self.schema(doc, "Product")), 1)
    def test_article_title_falls_back_without_custom_seo_title(self):
        for locale in LOCALES:
            with self.subTest(locale=locale):
                doc, _, native, _ = render("article", locale, "hoya-pflegen-giessen-substrat-wachsblume")
                self.assertEqual(doc.xpath("//head/title/text()"), [native[0]])
                doc, _, _, _ = render("article", locale, "hoya-pflegen-giessen-substrat-wachsblume",
                                     page_title="Fixture item")
                self.assertEqual(doc.xpath("//head/title/text()"), ["Fixture item | LEAFerservice"])
    def test_article_seo_title_tag(self):
        seo_title = "Hoya pflegen: Gießen & Substrat für die Wachsblume | LEAFerservice"
        for locale in LOCALES:
            with self.subTest(locale=locale):
                doc, _, native, _ = render("article", locale, "hoya-pflegen-giessen-substrat-wachsblume",
                                          fallback=False, article_title_tag=seo_title)
                self.assert_metadata(doc, (seo_title, "Booster description Fixture item"))
                self.assertEqual(doc.xpath('//meta[@property="og:title"]/@content'), [seo_title])
                doc, _, native, _ = render("article", locale, ARTICLE_SLUGS[0], fallback=False,
                                          article_title_tag=seo_title)
                self.assertEqual(doc.xpath("//head/title/text()"), [seo_title])
                self.assertEqual(doc.xpath('//head/meta[@name="description"]/@content'), [native[1]])
    def test_protocol_less_same_as_is_normalized(self):
        header = ('<script type="application/ld+json">'
                  '{"@type":"OnlineStore","sameAs":["facebook.de/mildavi","instagram.com/leafer-service"]}'
                  '</script>')
        doc, raw, _, _ = render("index", "de", same_as=["facebook.de/mildavi", "instagram.com/leafer-service"],
                               extra_header=header)
        org, = self.schema(doc, "Organization")
        self.assertEqual(org["sameAs"], ["https://facebook.de/mildavi", "https://instagram.com/leafer-service"])
        self.assertIn('"https://facebook.de/mildavi"', raw)
        self.assertIn('"https://instagram.com/leafer-service"', raw)
        self.assertNotIn('"facebook.de/mildavi"', raw)
        self.assertNotIn('"instagram.com/leafer-service"', raw)
        doc, _, _, _ = render("index", "de", same_as=[])
        org, = self.schema(doc, "Organization")
        self.assertEqual(org["sameAs"], ["https://facebook.de/mildavi", "https://instagram.com/leafer-service"])
    def test_product_schema_without_booster_snippets(self):
        for locale in LOCALES:
            with self.subTest(locale=locale):
                doc, _, _, canonical = render("product", locale, "leafer-tropical-mix", schemas=False)
                products = self.schema(doc, "Product")
                self.assertEqual(len(products), 1)
                product = products[0]
                self.assertEqual(product["@type"], "Product")
                self.assertEqual(product["description"], "Fixture body")
                self.assertEqual(product["url"], canonical)
                self.assertTrue(product.get("image"))
                self.assertIsInstance(product["offers"], list)
                offer, = product["offers"]
                self.assertEqual(offer["@type"], "Offer")
                self.assertEqual(offer["price"], 19.99)
                self.assertEqual(offer["url"], canonical + "?variant=4242")
    def test_robots_allows_ai_crawlers_and_llms_files(self):
        robots = (ROOT / "templates/robots.txt.liquid").read_text(encoding="utf-8")
        for bot in ("GPTBot", "PerplexityBot", "Google-Extended", "Anthropic-AI", "ClaudeBot",
                    "DeepSeekBot", "CCBot", "OAI-SearchBot"):
            self.assertNotIn("User-agent: " + bot, robots)
        self.assertNotRegex(robots, r"(?im)^Disallow:\s*/llms")
        self.assertNotRegex(robots, r"(?im)^Disallow:\s*/agents\.md")
        self.assertIn("Allow: /llms.txt", robots)
        self.assertIn("Allow: /llms-full.txt", robots)
        self.assertIn("Allow: /agents.md", robots)
        self.assertIn("https://leaferservice.com/llms.txt", robots)
        self.assertNotIn("/apps/seo-optimizer/seo/llms.txt", robots)
        for rule in ("Disallow: /checkout", "Disallow: /cart/", "Disallow: /orders",
                     "Disallow: /account", "Disallow: /*?*preview_theme_id=*"):
            self.assertIn(rule, robots)
    def test_unreviewed_tapita_still_runs(self):
        for locale in LOCALES:
            with self.subTest(locale=locale):
                _, raw, _, _ = render("article", locale, "unreviewed", tapita=True)
                self.assertIn("Stale Tapita title", raw)
    def test_special_pages(self):
        for locale in LOCALES:
            for suffix in ("grow-calendar", "nature-explorer"):
                with self.subTest(locale=locale, suffix=suffix):
                    doc, _, _, _ = render("page", locale, suffix, suffix=suffix)
                    self.assertEqual(len(doc.xpath("//head/title")), 1)
                    self.assertEqual(len(doc.xpath('//head/meta[@name="description"]')), 1)
                    self.assertEqual(len(doc.xpath('//meta[@name="google-site-verification"]')), 0)

if __name__ == "__main__":
    unittest.main(argv=[__file__, *remaining], verbosity=2)
