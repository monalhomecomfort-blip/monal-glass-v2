import json
import re
from html import escape
from pathlib import Path

SITE = "https://monal.com.ua"
OUT = Path("_site")
template = (OUT / "catalog.html").read_text(encoding="utf-8")
products = json.loads(
    Path("product-preview/products.json").read_text(encoding="utf-8")
)

CATEGORIES = {
    "aromadiffusers": "Аромадифузори для дому",
    "parfums": "Парфуми для інтер’єру",
    "refills": "Рефіли для аромадифузорів",
    "discovery": "Discovery Set ароматів",
    "gift-sets": "Подарункові набори",
    "certificates": "Подарункові сертифікати",
    "candles": "Аромасвічки для дому",
    "car-sachets": "Аромасаше для авто",
    "wardrobe-sachets": "Аромасаше для гардеробу",
    "hand-soap": "Мило для рук",
    "hand-cream": "Крем для рук",
    "shower-gel": "Гель для душу"
}

SPECIAL = {
    "discovery": "discovery-set-card",
    "certificates": "certificate-card"
}


def replace_one(value, old, new):
    if value.count(old) != 1:
        raise ValueError(
            "Не знайдено унікальний блок: " + old[:80]
        )
    return value.replace(old, new, 1)


def replace_pattern(value, pattern, new):
    result, count = re.subn(
        pattern, lambda _: new, value, flags=re.S
    )
    if count != 1:
        raise ValueError(
            "Не знайдено унікальний шаблон: " + pattern
        )
    return result


def original_card(card_id):
    return re.search(
        r'<a\b[^>]*\bid="' + re.escape(card_id) +
        r'"[^>]*>.*?</a>',
        template, re.S
    ).group(0)


def card(p):
    card_id = p["catalog_card_id"]
    price = f'{float(p["price"]):.2f}'.rstrip("0").rstrip(".")
    available = p["is_in_stock"]

    stock_class = "" if available else " is-out-of-stock"

    stock_label = "" if available else (
        '<div class="catalog-card-stock-status">'
        'НЕМА В НАЯВНОСТІ</div>'
    )

    fallback = (
        ' data-category-staff-fallback="1"'
        if p["source"] == "staff" else ""
    )

    availability = "InStock" if available else "OutOfStock"

    type_label = " ".join([
        p["cart_label"], p["catalog_volume_label"]
    ]).strip().upper()

    notes = " | ".join(
        note[1] for note in p["notes"] if note[1]
    )

    if card_id == "ten-mini-card":
        type_label = "ПОДАРУНКОВИЙ НАБІР 10 МІНІАТЮР"
        notes = "повна колекція ароматів у форматі мініатюр"

    return f'''<a class="catalog-card{stock_class}"
                 id="{escape(card_id)}"
                 href="{escape(p["url"])}"{fallback}
                 itemprop="url" itemscope
                 itemtype="https://schema.org/Product">
        <div class="catalog-card-image">
            <img src="{escape(p["images"][0])}"
                 alt="{escape(p["title"])}"
                 loading="lazy" decoding="async"
                 itemprop="image">
        </div>
        <div class="catalog-card-copy">
            <p class="catalog-card-type">
                {escape(type_label)}
            </p>
            <h3 itemprop="name">
                {escape(p["cart_name"] or p["title"])}
            </h3>
            <div class="catalog-card-offer"
                 itemprop="offers" itemscope
                 itemtype="https://schema.org/Offer">
                <meta itemprop="priceCurrency" content="UAH">
                <meta itemprop="price" content="{price}">
                <link itemprop="availability"
                      href="https://schema.org/{availability}">
                <span>{price} ₴</span>
            </div>
            {f'<p>{escape(notes)}</p>' if notes else ""}
            <meta itemprop="description"
                  content="{escape(p["description"])}">
            <meta itemprop="brand" content="Monal">
            <meta itemprop="sku"
                  content="{escape(p["item_id"])}">
            {stock_label}
        </div>
    </a>'''


def section(section_id, heading, cards, soon=False):
    extra = " catalog-section--soon" if soon else ""

    return f'''<section class="catalog-section{extra}"
            id="{escape(section_id)}"
            aria-labelledby="{escape(section_id)}-title">
        <h2 id="{escape(section_id)}-title">
            {escape(heading.upper())}
        </h2>
        <div class="catalog-grid">
            {"".join(cards)}
        </div>
    </section>'''


def section_heading(section_id, name):
    if section_id == "parfum-testers":
        return "Тестери парфумів для інтер’єру"

    if re.fullmatch(r"parfums-[1-9][0-9]*", section_id):
        return name + " " + section_id.split("-")[-1] + " ML"

    return name


for slug, name in CATEGORIES.items():
    url = SITE + "/" + slug + ".html"
    title = name + " | Monal"

    description = (
        name + " Monal. Перегляньте асортимент, "
        "актуальні ціни та наявність."
    )

    groups = {}
    aliases = {}

    if slug in SPECIAL:
        special_id = SPECIAL[slug]
        special = original_card(special_id)

        special = re.sub(
            r'href="[^"]+"',
            f'href="catalog.html?open={special_id}"',
            special, count=1
        )

        groups[slug] = [special]

    for p in products:
        category = p["category_slug"]

        if category != slug and not (
            slug == "parfums" and category == "parfum-testers"
        ):
            continue

        section_id = p["catalog_section_id"]
        groups.setdefault(section_id, []).append(card(p))

        if p["source"] == "static":
            card_id = p["catalog_card_id"]

            if category in ("aromadiffusers", "refills"):
                aliases[p["aroma_slug"]] = card_id

            elif category == "parfums":
                if card_id.endswith("-100"):
                    aliases[p["aroma_slug"]] = card_id

                elif card_id.endswith("-15"):
                    aliases[p["aroma_slug"] + "-15"] = card_id

    if groups:
        description = {
            "parfums": (
                "Парфуми для дому Monal — ароматичні спреї (рум-спреї) "
                "у форматах 15 і 100 мл. Обирайте аромат за парфумерними "
                "нотами та характером композиції. Для знайомства з ароматами "
                "є також тестери 3 мл."
            ),
            "aromadiffusers": (
                "Аромадифузори для дому Monal — ароматизатори з паличками "
                "для постійної ароматизації простору. Обирайте дифузор "
                "за нотами аромату та бажаною атмосферою в кімнаті."
            ),
            "refills": (
                "Рефіли для аромадифузорів Monal — наповнювачі, "
                "які дозволяють оновити аромат без заміни флакона. "
                "Обирайте улюблену композицію або знайомтеся з новим ароматом."
            ),
            "gift-sets": (
                "Подарункові набори Monal — аромати для дому, "
                "які можна обрати на день народження, новосілля "
                "або іншу особливу подію. Знайомтеся з асортиментом "
                "та складом кожного набору."
            ),
            "discovery": (
                "Discovery Set Monal — набір пробників ароматів для дому. "
                "Оберіть чотири мініатюри по 3 мл, щоб познайомитися "
                "з колекцією та знайти улюблену парфумерну композицію."
            ),
            "certificates": (
                "Подарункові сертифікати Monal — можливість подарувати "
                "вибір аромату для дому. Доступні електронні та фізичні "
                "сертифікати на суму 1000, 2500, 3500 або 5000 грн."
            )
        }.get(slug, description)

        order = [
            "parfums-100",
            "parfums-15",
            "parfum-testers"
        ]

        keys = sorted(
            groups,
            key=lambda k: (
                order.index(k) if k in order else len(order)
            )
        )

        sections = "\n".join(
            section(k, section_heading(k, name), groups[k])
            for k in keys
        )

    elif f'id="{slug}" href="{slug}.html"' in template:
        sections = section(
            "soon-" + slug,
            "Незабаром",
            [original_card(slug)],
            soon=True
        )

        description = name + " Monal — незабаром у каталозі."

    else:
        sections = section(slug, name, [])

        description = (
            name + " Monal. "
            "Наразі каталог цієї категорії оновлюється."
        )

    advice_links = {
        "parfums": [
            ("advice-how-to-choose-home-fragrance.html", "Як обрати аромат для дому"),
            ("advice-how-to-choose-fragrance-notes.html", "Довідник парфумерних нот")
        ],
        "aromadiffusers": [
            ("advice-how-to-use-aroma-diffuser.html", "Як користуватися аромадифузором"),
            ("advice-how-long-aroma-diffuser-lasts.html", "На скільки вистачає аромадифузора")
        ],
        "refills": [
            ("advice-what-is-aroma-diffuser-refill.html", "Що таке рефіл"),
            ("advice-reed-diffuser-sticks.html", "Як обрати та доглядати за паличками")
        ],
        "gift-sets": [
            ("advice-home-fragrance-as-gift.html", "Як обрати аромат у подарунок"),
            ("advice-housewarming-gift-ideas.html", "Ідеї подарунків на новосілля")
        ],
        "discovery": [
            ("advice-how-to-choose-home-fragrance.html", "Як обрати аромат для дому"),
            ("advice-how-to-choose-fragrance-notes.html", "Довідник парфумерних нот")
        ],
        "certificates": [
            ("advice-home-fragrance-as-gift.html", "Як обрати аромат у подарунок")
        ]
    }

    links = advice_links.get(slug, []) if groups else []

    advice_html = ""
    if links:
        links_html = " · ".join(
            f'<a href="{escape(href)}" style="color: inherit; text-decoration: underline;">{escape(label)}</a>'
            for href, label in links
        )
        advice_html = f"<p>{links_html}</p>"

    main = f'''<main id="catalog" class="catalog-main">
        <header class="catalog-intro">
            <h1>{escape(name.upper())}</h1>
            <p>{escape(description)}</p>
            {advice_html}
        </header>
        {sections}
    </main>'''

    page = replace_pattern(
        template,
        r'<main id="catalog" class="catalog-main">.*?</main>',
        main
    )

    page = replace_one(
        page,
        '<body class="catalog-page">',
        f'<body class="catalog-page" data-catalog-category="{slug}">'
    )

    seo_metadata = {
        "parfums": (
            "Парфуми для дому 15 і 100 мл — купити | Monal",
            "Оберіть парфум для дому Monal: спрей у форматах "
            "15 і 100 мл та тестери 3 мл. Перегляньте ноти "
            "ароматів, ціни та наявність. Доставка по Україні."
        ),
        "aromadiffusers": (
            "Купити аромадифузор для дому з паличками | Monal",
            "Шукаєте ароматизатор для дому? Оберіть дифузор "
            "з паличками Monal за нотами аромату. Перегляньте "
            "ціни та наявність. Доставка по Україні."
        ),
        "gift-sets": (
            "Подарункові набори ароматів для дому | Monal",
            "Оберіть набір ароматів для дому Monal на подарунок. "
            "Перегляньте склад наборів, ціни та наявність. "
            "Доставка по Україні."
        ),
        "refills": (
            "Рефіл для аромадифузора — купити | Monal",
            "Рефіли для аромадифузорів Monal — наповнювачі "
            "для відновлення улюбленого аромату. Перегляньте "
            "ціни та наявність. Доставка по Україні."
        ),
        "discovery": (
            "Discovery Set — набір пробників ароматів для дому | Monal",
            "Парфумерний сет Monal — чотири мініатюри по 3 мл. "
            "Познайомтеся з колекцією ароматів для дому "
            "та оберіть улюблений."
        )
    }

    seo_title, seo_description = (
        seo_metadata.get(slug, (title, description))
        if groups else (title, description)
    )

    page = replace_pattern(
        page,
        r'<title>.*?</title>',
        f'<title>{escape(seo_title)}</title>'
    )

    for attr, field, content in [
        ("name", "description", seo_description),
        ("property", "og:title", seo_title),
        ("property", "og:description", seo_description),
        ("property", "og:url", url),
        ("name", "twitter:title", seo_title),
        ("name", "twitter:description", seo_description)
    ]:
        page = replace_pattern(
            page,
            rf'<meta {attr}="{field}" content="[^"]*">',
            f'<meta {attr}="{field}" content="{escape(content)}">'
        )

    for rel in [
        'rel="canonical"',
        'rel="alternate" hreflang="uk"',
        'rel="alternate" hreflang="x-default"'
    ]:
        page = replace_one(
            page,
            f'<link {rel} href="{SITE}/catalog.html">',
            f'<link {rel} href="{url}">'
        )

    page = page.replace(
        'href="?aroma=',
        'href="catalog.html?aroma='
    )

    page = replace_one(
        page,
        "'?aroma=' +",
        "'catalog.html?aroma=' +"
    )

    page = replace_one(
        page,
        '<a href="#catalog">Магазин</a>',
        '<a href="catalog.html#catalog">Магазин</a>'
    )

    graph_match = re.search(
        r'<script type="application/ld\+json">\s*(.*?)\s*</script>',
        page, re.S
    )

    schema = json.loads(graph_match.group(1))

    for obj in schema["@graph"]:
        if obj["@type"] == "CollectionPage":
            obj.update({
                "@id": url + "#page",
                "url": url,
                "name": name + " Monal",
                "description": description
            })

        elif obj["@type"] == "BreadcrumbList":
            obj["itemListElement"].append({
                "@type": "ListItem",
                "position": 3,
                "name": name,
                "item": url
            })

    schema_text = json.dumps(
        schema, ensure_ascii=False
    ).replace("<", "\\u003c")

    page = replace_pattern(
        page,
        r'<script type="application/ld\+json">.*?</script>',
        '<script type="application/ld+json">\n'
        + schema_text + '\n</script>'
    )

    alias_json = json.dumps(
        aliases, ensure_ascii=False
    ).replace("<", "\\u003c")

    page = replace_one(
        page,
        '<script src="catalog.js"></script>',
        f'''<script>
    (function () {{
        const aliases = {alias_json};
        const oldId = location.hash.slice(1);

        if (Object.hasOwn(aliases, oldId)) {{
            history.replaceState(
                null,
                "",
                location.pathname +
                location.search +
                "#" + aliases[oldId]
            );
        }}
    }})();
</script>
<script src="catalog.js"></script>'''
    )

    (OUT / (slug + ".html")).write_text(
        page,
        encoding="utf-8"
    )

    print("Category:", slug, "OK")


# ===================== CATALOG PRODUCT LINKS =====================

catalog_page = template
linked_count = 0

for p in products:
    if p["source"] != "static":
        continue

    if p["catalog_card_id"] == "ten-mini-card":
        catalog_page = replace_one(
            catalog_page,
            original_card("ten-mini-card"),
            card(p)
        )
        linked_count += 1
        continue

    if p["category_slug"] not in ("parfums", "aromadiffusers", "refills"):
        continue

    card_id = p["catalog_card_id"]

    pattern = (
        r'(<a\b(?=[^>]*\sid="' + re.escape(card_id) +
        r'")[^>]*\shref=")[^"]*(")'
    )

    catalog_page, count = re.subn(
        pattern,
        lambda match: match.group(1) + escape(p["url"]) + match.group(2),
        catalog_page
    )

    if count > 1:
        raise ValueError("Дубль картки каталогу: " + card_id)

    linked_count += count

(OUT / "catalog.html").write_text(
    catalog_page,
    encoding="utf-8"
)

print("Catalog product links:", linked_count)
