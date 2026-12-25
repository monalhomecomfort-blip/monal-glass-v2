import json
import re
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

IMAGE = "http://www.google.com/schemas/sitemap-image/1.1"

ET.register_namespace("image", IMAGE)

for p in products:
    if p["url"] in existing:
        continue

    node = ET.SubElement(root, f"{{{SM}}}url")

    ET.SubElement(
        node,
        f"{{{SM}}}loc"
    ).text = p["url"]

    image_urls = list(dict.fromkeys(
        url for url in p["images"]
        if url.startswith(SITE + "/")
    ))

    for image_url in image_urls[:1000]:
        image_node = ET.SubElement(
            node,
            f"{{{IMAGE}}}image"
        )

        ET.SubElement(
            image_node,
            f"{{{IMAGE}}}loc"
        ).text = image_url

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

# ===================== LEGACY MERCHANT IDS =====================

LEGACY_MERCHANT_IDS = {
    # Аромадифузори 200 ml
    "monal-2": "monal_diffuser_shadow_of_fig",
    "monal-3": "monal_diffuser_nocturne",
    "monal-4": "monal_diffuser_crown_of_olive",
    "monal-5": "monal_diffuser_green_haven",
    "monal-6": "monal_diffuser_vesper",
    "monal-7": "monal_diffuser_rosalya",
    "monal-8": "monal_diffuser_drift",
    "monal-9": "monal_diffuser_freedom",
    "monal-10": "monal_diffuser_golden_rum",
    "monal-11": "monal_diffuser_stone_&_salt",

    # Рефіли 275 ml
    "monal-12": "monal_refill_shadow_of_fig",
    "monal-13": "monal_refill_nocturne",
    "monal-14": "monal_refill_crown_of_olive",
    "monal-15": "monal_refill_green_haven",
    "monal-16": "monal_refill_vesper",
    "monal-17": "monal_refill_rosalya",
    "monal-18": "monal_refill_drift",
    "monal-19": "monal_refill_freedom",
    "monal-20": "monal_refill_golden_rum",
    "monal-21": "monal_refill_stone_and_salt",

    # Парфуми 100 ml
    "monal-23": "monal_home_perfume_golden_rum",
    "monal-24": "monal_home_perfume_stone_&_salt",
    "monal-25": "monal_home_perfume_drift",
    "monal-26": "monal_home_perfume_freedom",
    "monal-27": "monal_home_perfume_green_haven",
    "monal-28": "monal_home_perfume_nocturne",
    "monal-29": "monal_home_perfume_crown_of_olive",
    "monal-30": "monal_home_perfume_shadow_of_fig",
    "monal-31": "monal_home_perfume_vesper",
    "monal-32": "monal_home_perfume_rosalya"
}

merchant_ids = set()

for p in products:
    merchant_id = LEGACY_MERCHANT_IDS.get(
        p["item_id"],
        p["item_id"]
    )

    if merchant_id in merchant_ids:
        raise SystemExit(
            "Дубль Merchant ID: " + merchant_id
        )

    merchant_ids.add(merchant_id)

    item = ET.SubElement(channel, "item")

    merchant_title = " ".join(p["title"].split())
    merchant_title = merchant_title.replace(" ml", " мл").replace(
        " ML", " мл"
    )

    if p["category_slug"] == "parfums":
        merchant_title = re.sub(
            r"^Парфуми для інтер[’'ʼ]єру(?=\s|$)",
            "Парфуми для дому",
            merchant_title,
            flags=re.IGNORECASE
        )

    elif p["category_slug"] == "parfum-testers":
        merchant_title = re.sub(
            r"^Тестер парфумів для інтер[’'ʼ]єру(?=\s|$)",
            "Тестер парфумів для дому",
            merchant_title,
            flags=re.IGNORECASE
        )

    elif p["category_slug"] == "aromadiffusers":
        merchant_title = re.sub(
            r"^Аромадифузор(?:\s+для\s+(?:дому|інтер[’'ʼ]єру))?(?=\s|$)",
            "Аромадифузор для дому",
            merchant_title,
            flags=re.IGNORECASE
        )
        
    if not any(
        brand in merchant_title.casefold()
        for brand in ("monal", "mōnal")
    ):
        merchant_title += " — Monal"

    merchant_format = {
        "parfums": (
            "Ароматичний спрей для дому."
            if p["catalog_section_id"] == "parfums-15"
            else "Парфумований спрей для дому (рум-спрей)."
        ),
        "aromadiffusers": "Ароматизатор для дому з паличками.",
        "refills": "Наповнювач для аромадифузора.",
        "parfum-testers": "Пробник аромату для дому.",
        "gift-sets": "Набір ароматів для дому."
    }.get(p["category_slug"], "")

    merchant_description = [
        part for part in (
            merchant_title + ".",
            merchant_format,
            " ".join(p["description"].split())
        )
        if part
    ]

    merchant_description.extend(
        str(label) + ": " + str(value)
        for label, value in p.get("notes", [])
        if value
    )

    field(item, "id", merchant_id)
    field(item, "title", merchant_title[:150])
    field(item, "description", " ".join(merchant_description)[:5000])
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

    product_type = {
        "parfums": "Аромати для дому > Парфуми для інтер’єру",
        "aromadiffusers": "Аромати для дому > Аромадифузори",
        "gift-sets": "Аромати для дому > Подарункові набори",
        "refills": "Аромати для дому > Рефіли для аромадифузорів",
        "parfum-testers": "Аромати для дому > Тестери парфумів"
    }.get(
        p["category_slug"],
        p["cart_label"] or p["category_slug"]
    )

    if p["category_slug"] in (
        "parfums",
        "aromadiffusers",
        "refills",
        "parfum-testers"
    ):
        volume = str(p.get("catalog_volume_label") or "").strip()
        volume = volume.replace(" ml", " мл").replace(" ML", " мл")

        if volume:
            product_type += " > " + volume

    field(item, "product_type", product_type)

feed = ET.ElementTree(rss)

ET.indent(feed, space="  ")

feed.write(
    SITE_DIR / "merchant-feed.xml",
    encoding="utf-8",
    xml_declaration=True
)

print("Sitemap URLs:", len(existing))
print("Merchant products:", len(products))
