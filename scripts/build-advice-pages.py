
import json
import re
import xml.etree.ElementTree as ET
from html import escape
from pathlib import Path
from urllib.parse import quote

ROOT = Path.cwd()
SITE_DIR = ROOT / "_site"
SITE = "https://monal.com.ua"

template_file = SITE_DIR / "advice-home-perfumes.html"
template = (ROOT / template_file.name).read_text(encoding="utf-8")

articles = json.loads(
    (ROOT / "scripts" / "advice-content.json").read_text(encoding="utf-8")
)

first = {
    "slug": "home-perfumes",
    "title": "Як обрати парфуми для дому: 15 чи 100 мл?",
    "description": "Обираємо аромат для дому, його характер та зручний формат парфумів.",
    "image": "images/news/default-parfum-15.jpg"
}

all_articles = [first, *articles]


def filename(item):
    return f'advice-{item["slug"]}.html'


def replace_one(html, pattern, replacement):
    result, count = re.subn(
        pattern, lambda match: replacement, html, flags=re.S
    )
    if count != 1:
        raise SystemExit(
            "Не знайдено унікальний блок шаблону: " + pattern
        )
    return result


for item in all_articles:
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", item["slug"]):
        raise SystemExit("Некоректний slug: " + item["slug"])

    if not (SITE_DIR / item["image"]).is_file():
        raise SystemExit("Не знайдено зображення: " + item["image"])


names = [filename(item) for item in all_articles]

if len(names) != len(set(names)):
    raise SystemExit("Повторюються адреси статей")


# ===================== ADVICE STYLES =====================

extra_css = """
    <style>
        .advice-back {
            display: inline-block;
            margin-bottom: 24px;
        }

        .advice-intro .advice-cover {
            aspect-ratio: 1;
            object-fit: contain;
            background: #f4efe6;
        }

        .advice-hub {
            width: min(100% - 40px, 1160px);
        }

        .advice-grid {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 36px 28px;
            margin-top: 36px;
        }

        .advice-grid .advice-card {
            display: block;
            color: #151513;
            text-decoration: none;
        }

        .advice-card img {
            display: block;
            width: 100%;
            aspect-ratio: 4 / 3;
            object-fit: contain;
            background: #f4efe6;
        }

        .advice-card h2 {
            margin: 18px 0 9px;
            font-size: 18px;
        }

        .advice-card p {
            font-size: 14px;
            line-height: 1.65;
        }

        .advice-card:hover h2,
        .advice-card:focus-visible h2 {
            text-decoration: underline;
        }

        @media (max-width: 900px) {
            .advice-grid {
                grid-template-columns: repeat(2, minmax(0, 1fr));
            }
        }

        @media (max-width: 600px) {
            .advice-grid {
                grid-template-columns: 1fr;
            }
        }
    </style>
"""


# ===================== HTML GENERATOR =====================

def make_page(title, description, image, name, body, schema):
    url = SITE + "/" + name
    image_url = SITE + "/" + quote(image, safe="/")
    page_type = "website" if name == "advice.html" else "article"

    metadata = f'''<title>{escape(title)} | Mōnal</title>
    <meta name="description" content="{escape(description)}">
    <meta name="robots" content="index, follow">
    <link rel="canonical" href="{url}">
    <meta property="og:title" content="{escape(title)}">
    <meta property="og:description" content="{escape(description)}">
    <meta property="og:type" content="{page_type}">
    <meta property="og:url" content="{url}">
    <meta property="og:image" content="{image_url}">
    <meta property="og:site_name" content="Mōnal">'''

    html = replace_one(
        template,
        r'<title>.*?</title>.*?<meta property="og:site_name"[^>]*>',
        metadata
    )

    schema_text = json.dumps(
        schema, ensure_ascii=False, indent=4
    )

    schema_text = schema_text.replace("<", "\\u003c")

    html = replace_one(
        html,
        r'<script type="application/ld\+json">.*?</script>',
        '<script type="application/ld+json">\n'
        + schema_text + '\n</script>'
    )

    html = replace_one(
        html,
        r'<main class="advice-article">.*?</main>',
        body
    )

    html = replace_one(
        html,
        r'</head>',
        extra_css + '\n</head>'
    )

    (SITE_DIR / name).write_text(html, encoding="utf-8")


# ===================== ARTICLE PAGES =====================

back_link = '<a class="advice-back" href="advice.html">← Усі поради</a>'

for item in articles:

    if not (SITE_DIR / item["link"]).is_file():
        raise SystemExit("Не знайдено категорію: " + item["link"])

    name = filename(item)
    url = SITE + "/" + name

    sections = "\n".join(
        f'<h2>{escape(section["title"])}</h2>\n'
        f'<p>{escape(section["text"])}</p>'
        for section in item["sections"]
    )

    body = f'''<main class="advice-article">
    {back_link}

    <article>
        <h1>{escape(item["title"])}</h1>

        <div class="advice-intro">
            <img class="advice-cover"
                 src="{escape(item["image"])}"
                 alt="{escape(item["title"])}">

            <p>{escape(item["intro"])}</p>
        </div>

        {sections}

        <a class="advice-button" href="{escape(item["link"])}">
            {escape(item["link_text"])}
        </a>
    </article>
</main>'''

    schema = {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": item["title"],
        "description": item["description"],
        "image": SITE + "/" + quote(item["image"], safe="/"),
        "mainEntityOfPage": url,
        "author": {
            "@type": "Organization",
            "name": "Mōnal",
            "url": SITE + "/"
        },
        "publisher": {
            "@type": "Organization",
            "name": "Mōnal"
        },
        "inLanguage": "uk"
    }

    make_page(
        item["title"],
        item["description"],
        item["image"],
        name,
        body,
        schema
    )


# ===================== FIRST ARTICLE =====================

first_html = replace_one(
    template,
    r'<main class="advice-article">',
    '<main class="advice-article">\n    ' + back_link
)

first_html = replace_one(
    first_html,
    r'</head>',
    extra_css + '\n</head>'
)

template_file.write_text(first_html, encoding="utf-8")


# ===================== ADVICE HUB =====================

cards = "\n".join(
    f'''<a class="advice-card" href="{filename(item)}">
        <img src="{escape(item["image"])}"
             alt="{escape(item["title"])}"
             loading="lazy">

        <h2>{escape(item["title"])}</h2>

        <p>{escape(item["description"])}</p>
    </a>'''
    for item in all_articles
)

hub_body = f'''<main class="advice-article advice-hub">

    <h1>Поради</h1>

    <p>
        Як обрати аромат для дому, користуватися парфумами та
        аромадифузорами, розуміти парфумерні ноти.
    </p>

    <div class="advice-grid">
        {cards}
    </div>

</main>'''

hub_schema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": "Поради Mōnal",
    "url": SITE + "/advice.html",
    "inLanguage": "uk",
    "mainEntity": {
        "@type": "ItemList",
        "itemListElement": [
            {
                "@type": "ListItem",
                "position": i,
                "url": SITE + "/" + filename(item),
                "name": item["title"]
            }
            for i, item in enumerate(all_articles, 1)
        ]
    }
}

make_page(
    "Поради: аромати для дому",
    "Поради Mōnal щодо вибору ароматів, парфумів для дому, аромадифузорів, рефілів та парфумерних нот.",
    "images/backgrounds/home-hero.webp",
    "advice.html",
    hub_body,
    hub_schema
)


# ===================== SITEMAP =====================

SM = "http://www.sitemaps.org/schemas/sitemap/0.9"
IMAGE = "http://www.google.com/schemas/sitemap-image/1.1"

ET.register_namespace("", SM)
ET.register_namespace("image", IMAGE)

sitemap_file = SITE_DIR / "sitemap.xml"
tree = ET.parse(sitemap_file)
root = tree.getroot()

existing = {
    node.findtext(f"{{{SM}}}loc"): node
    for node in root.findall(f"{{{SM}}}url")
}

article_images = {
    filename(item): SITE + "/" + quote(item["image"], safe="/")
    for item in all_articles
}

for name in ["advice.html", *names]:

    url = SITE + "/" + name

    if url not in existing:
        node = ET.SubElement(root, f"{{{SM}}}url")
        ET.SubElement(node, f"{{{SM}}}loc").text = url
        existing[url] = node

    node = existing[url]
    image_url = article_images.get(name)

    if image_url:
        current_images = {
            img.findtext(f"{{{IMAGE}}}loc")
            for img in node.findall(f"{{{IMAGE}}}image")
        }

        if image_url not in current_images:
            image_node = ET.SubElement(
                node,
                f"{{{IMAGE}}}image"
            )

            ET.SubElement(
                image_node,
                f"{{{IMAGE}}}loc"
            ).text = image_url

ET.indent(tree, space="  ")

tree.write(
    sitemap_file,
    encoding="utf-8",
    xml_declaration=True
)

print("Підготовлено статей:", len(all_articles))
print("Сторінку advice.html створено")
print("Усі адреси порад додано до sitemap")
