import json
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path.cwd()
SITE_DIR = ROOT / "_site"
PREVIEW = ROOT / "product-preview"
SITE = "https://monal.com.ua"

products = json.loads(
    (PREVIEW / "products.json").read_text(encoding="utf-8")
)

report = json.loads(
    (PREVIEW / "report.json").read_text(encoding="utf-8")
)

if (
    report["invalid"] or
    not products or
    len(products) != report["total"]
):
    raise SystemExit("Некоректні дані каталогу.")

# ===================== VALIDATE PRODUCT PAGES =====================

for p in products:
    expected = SITE + "/products/" + p["item_id"] + ".html"

    page_file = (
        SITE_DIR / "products" / (p["item_id"] + ".html")
    )

    if p["url"] != expected or not page_file.is_file():
        raise SystemExit(
            "Некоректна адреса товару: " + p["item_id"]
        )

    html = page_file.read_text(encoding="utf-8")

    if 'content="index, follow, max-image-preview:large"' not in html:
        raise SystemExit(
            "Сторінку закрито для індексації: " + p["item_id"]
        )

    if f'rel="canonical" href="{expected}"' not in html:
        raise SystemExit(
            "Некоректний canonical: " + p["item_id"]
        )

# ===================== SITEMAP =====================

SM = "http://www.sitemaps.org/schemas/sitemap/0.9"

ET.register_namespace("", SM)

sitemap_file = SITE_DIR / "sitemap.xml"

tree = ET.parse(sitemap_file)
root = tree.getroot()

if root.tag != f"{{{SM}}}urlset":
    raise SystemExit("Некоректний формат sitemap.xml")

# Прибираємо старі товарні URL перед додаванням актуальних.

for node in list(root):
    loc = node.find(f"{{{SM}}}loc")

    if (
        loc is not None and
        (loc.text or "").startswith(SITE + "/products/")
    ):
        root.remove(node)

existing = {
    node.text
    for node in root.findall(f"{{{SM}}}url/{{{SM}}}loc")
}

for p in products:
    if p["url"] in existing:
        continue

    node = ET.SubElement(root, f"{{{SM}}}url")

    ET.SubElement(
        node,
        f"{{{SM}}}loc"
    ).text = p["url"]

    existing.add(p["url"])

ET.indent(tree, space="  ")

tree.write(
    sitemap_file,
    encoding="utf-8",
    xml_declaration=True
)

# ===================== GOOGLE MERCHANT FEED =====================

G = "http://base.google.com/ns/1.0"

ET.register_namespace("g", G)

rss = ET.Element("rss", {"version": "2.0"})

channel = ET.SubElement(rss, "channel")

ET.SubElement(channel, "title").text = "Monal"
ET.SubElement(channel, "link").text = SITE + "/"
ET.SubElement(channel, "description").text = "Каталог товарів Monal"

def field(item, name, value):
    ET.SubElement(
        item,
        f"{{{G}}}{name}"
    ).text = str(value)

for p in products:
    item = ET.SubElement(channel, "item")

    field(item, "id", p["item_id"])
    field(item, "title", p["title"][:150])
    field(item, "description", p["description"][:5000])
    field(item, "link", p["url"])
    field(item, "image_link", p["images"][0])

    for image in p["images"][1:11]:
        field(item, "additional_image_link", image)

    field(
        item,
        "price",
        f'{p["price"]:.2f} UAH'
    )

    field(
        item,
        "availability",
        "in_stock" if p["is_in_stock"] else "out_of_stock"
    )

    field(item, "condition", "new")
    field(item, "brand", "Monal")

    field(
        item,
        "product_type",
        p["cart_label"] or p["category_slug"]
    )

feed = ET.ElementTree(rss)

ET.indent(feed, space="  ")

feed.write(
    SITE_DIR / "merchant-feed.xml",
    encoding="utf-8",
    xml_declaration=True
)

print("Sitemap URLs:", len(existing))
print("Merchant products:", len(products))
