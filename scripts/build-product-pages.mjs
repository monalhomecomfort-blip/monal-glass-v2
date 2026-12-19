import fs from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "product-preview");
const SITE = "https://monal.com.ua";
const API = "https://monal-mono-pay-production.up.railway.app/api/site-catalog";

const labels = {
    parfums: "Парфуми для інтер’єру",
    aromadiffusers: "Аромадифузор",
    refills: "Рефіл для аромадифузора",
    "parfum-testers": "Тестер парфумів для інтер’єру"
};

const text = value => String(value ?? "").trim();

const escape = value => text(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
}[ch]));

const json = value => JSON.stringify(value).replace(/</g, "\\u003c");

/* ===================== LOAD API DATA ===================== */

async function readApi(endpoint, field) {
    let data;

    if (process.env.MONAL_FIXTURES_DIR) {
        data = JSON.parse(await fs.readFile(
            path.join(
                process.env.MONAL_FIXTURES_DIR,
                endpoint + ".json"
            ),
            "utf8"
        ));
    } else {
        const response = await fetch(API + "/" + endpoint, {
            cache: "no-store",
            signal: AbortSignal.timeout(30000)
        });

        if (!response.ok) {
            throw new Error(endpoint + ": HTTP " + response.status);
        }

        data = await response.json();
    }

    if (data.ok !== true || !Array.isArray(data[field])) {
        throw new Error("Некоректна відповідь API: " + endpoint);
    }

    return data[field];
}

/* ===================== PRODUCT IMAGES ===================== */

function imageUrl(value) {
    if (!text(value)) return "";

    const url = new URL(text(value), SITE + "/");

    if (!["https:", "http:"].includes(url.protocol)) return "";

    return url.href;
}

function imagesFrom(images, fallback = "") {
    const urls = (Array.isArray(images) ? images : [])
        .map(image => imageUrl(image.image_url))
        .filter(Boolean);

    return [
        ...new Set(
            urls.length
                ? urls
                : [imageUrl(fallback)].filter(Boolean)
        )
    ];
}

/* ===================== PRODUCT TITLE ===================== */

function titleWithVolume(label, name, volume) {
    const base = text(name);

    if (!base) return "";

    const prefix = !label || base.toLocaleLowerCase("uk-UA").startsWith(
        text(label).toLocaleLowerCase("uk-UA")
    )
        ? base
        : label + " " + base;

    return [
        prefix,
        volume && !prefix.toLowerCase().endsWith(volume.toLowerCase())
            ? volume
            : ""
    ].filter(Boolean).join(" ");
}

/* ===================== STATIC CATALOG DATA ===================== */

const source = await fs.readFile(
    path.join(ROOT, "catalog.js"),
    "utf8"
);

const boundary = source.indexOf(
    "function mergeSiteCatalogVariants("
);

if (boundary < 0) {
    throw new Error("Не знайдено межу даних у catalog.js");
}

const { aromas, diffusers, refills } = vm.runInNewContext(
    source.slice(0, boundary) +
    "\n({ aromas: PARFUM_MODAL_PRODUCTS, diffusers: DIFFUSER_MODAL_IMAGES, refills: REFILL_MODAL_IMAGES });",
    {},
    { timeout: 2000 }
);

/* ===================== LOAD HYBRID CATALOG ===================== */

const [staticRows, overrides, published] = await Promise.all([
    readApi("static-index", "products"),
    readApi("static-overrides", "overrides"),
    readApi("published", "products")
]);

if (!staticRows.length) {
    throw new Error("Порожній static-index: збірку зупинено");
}

const overrideById = new Map(
    overrides.map(row => [
        Number(row.products_catalog_id),
        row
    ])
);

const products = [];
const skipped = [];
const invalid = [];

function skip(row, reason) {
    skipped.push({
        id: row.products_catalog_id,
        key: row.product_key,
        reason
    });
}

/* ===================== NORMALIZE PRODUCT ===================== */

function add(row, data) {
    const id = Number(row.products_catalog_id);
    const price = Number(row.price);

    if (
        !Number.isInteger(id) ||
        id <= 0 ||
        !Number.isFinite(price) ||
        price <= 0 ||
        !data.title ||
        !data.description ||
        !data.images.length
    ) {
        invalid.push({
            id,
            key: row.product_key,
            reason: "Немає ID, ціни, назви, опису або фото"
        });

        return;
    }

    if (products.some(product => product.id === id)) {
        throw new Error("Дубль products_catalog_id: " + id);
    }

    products.push({
        id,
        item_id: "monal-" + id,
        product_key: row.product_key,
        category_slug: row.category_slug,
        aroma_slug: data.aroma_slug || "",
        source: data.source,
        title: data.title,
        description: data.description,
        images: data.images,
        notes: data.notes,
        price,
        currency: "UAH",
        is_in_stock: row.is_in_stock === true,
        url: SITE + "/products/monal-" + id + ".html"
    });
}

/* ===================== STATIC PRODUCTS ===================== */

for (const row of staticRows) {
    const category = row.category_slug;

    if (!Object.hasOwn(labels, category)) {
        skip(row, "Окрема логіка товару або службова позиція");
        continue;
    }

    const override = overrideById.get(
        Number(row.products_catalog_id)
    ) || {};

    if (override.visibility_status === "hidden") {
        skip(row, "Приховано у Staff");
        continue;
    }

    const tester = category === "parfum-testers";

    const match = tester
        ? text(row.product_key).match(/^tester_(.+)_3ml$/i)
        : null;

    const aromaSlug = tester
        ? (match?.[1] || "").toLowerCase().replaceAll("_", "-")
        : text(row.aroma_slug);

    const aroma = aromas[aromaSlug];

    const volume = tester
        ? 3
        : Number(row.capacity_ml);

    const variant = aroma?.volumes?.[String(volume)];

    if (tester && !variant) {
        skip(row, "Тестер не передбачений у статичному каталозі");
        continue;
    }

    const image = category === "aromadiffusers"
        ? diffusers[aromaSlug]
        : category === "refills"
            ? refills[aromaSlug]
            : variant?.image;

    if (!aroma || !image) {
        invalid.push({
            id: row.products_catalog_id,
            key: row.product_key,
            reason: "Не знайдено статичну картку"
        });

        continue;
    }

    const pyramid = aroma.pyramid || {};

    const notes = [
        [
            "Верхні ноти",
            text(override.notes_top) || text(pyramid.top)
        ],
        [
            "Ноти серця",
            text(override.notes_heart) || text(pyramid.heart)
        ],
        [
            "Базові ноти",
            text(override.notes_base) || text(pyramid.base)
        ]
    ].filter(([, value]) => value);

    add(row, {
        source: "static",
        aroma_slug: aromaSlug,

        title: titleWithVolume(
            labels[category],
            text(override.display_name) || aroma.name,
            volume + " ml"
        ),

        description:
            text(override.product_description) ||
            text(override.short_description) ||
            text(aroma.description),

        images: imagesFrom(override.images, image),

        notes
    });
}

/* ===================== STAFF PRODUCTS ===================== */

for (const row of published) {
    if (
        ["discovery", "certificates", "gift_packaging"]
            .includes(row.category_slug)
    ) {
        skip(row, "Окрема логіка товару або службова позиція");
        continue;
    }

    const label =
        labels[row.category_slug] ||
        text(row.category_display_name);

    const volume = text(row.volume_label) ||
        (
            row.volume_value != null
                ? [row.volume_value, row.volume_unit]
                    .filter(Boolean)
                    .join(" ")
                : ""
        );

    add(row, {
        source: "staff",
        aroma_slug: row.aroma_slug,

        title: titleWithVolume(
            label,
            text(row.display_name),
            volume
        ),

        description:
            text(row.product_description) ||
            text(row.aroma_description) ||
            text(row.short_description),

        images: imagesFrom(row.images),

        notes:
            Array.isArray(row.notes) && row.notes.length
                ? [["Ноти аромату", row.notes.join(" | ")]]
                : []
    });
}

products.sort((a, b) => a.id - b.id);

/* ===================== PRODUCT PAGE TEMPLATE ===================== */

function page(p) {
    const availability = p.is_in_stock
        ? "InStock"
        : "OutOfStock";

    const schema = {
        "@context": "https://schema.org",
        "@type": "Product",
        "@id": p.url + "#product",

        name: p.title,
        description: p.description,
        image: p.images,
        sku: p.item_id,

        brand: {
            "@type": "Brand",
            name: "Monal"
        },

        offers: {
            "@type": "Offer",
            url: p.url,
            priceCurrency: "UAH",
            price: p.price.toFixed(2),
            availability: "https://schema.org/" + availability
        }
    };

    const related = products.filter(q =>
        p.aroma_slug &&
        q.aroma_slug === p.aroma_slug &&
        q.id !== p.id
    );

    return `<!DOCTYPE html>
<html lang="uk">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">

    <title>${escape(p.title)} | Monal</title>

    <meta name="description" content="${escape(p.description)}">
    <meta name="robots" content="noindex, nofollow">

    <link rel="canonical" href="${escape(p.url)}">

    <meta property="og:title" content="${escape(p.title)} | Monal">
    <meta property="og:description" content="${escape(p.description)}">
    <meta property="og:image" content="${escape(p.images[0])}">
    <meta property="og:url" content="${escape(p.url)}">

    <script type="application/ld+json">${json(schema)}</script>

    <style>
        * {
            box-sizing: border-box;
        }

        body {
            margin: 0;
            color: #241f1c;
            background: #f6f3ef;
            font: 16px/1.65 Arial, sans-serif;
        }

        a {
            color: inherit;
        }

        header,
        footer {
            padding: 24px max(5vw, 24px);
            border-bottom: 1px solid #d8d1c9;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
        }

        header a:first-child {
            font: 34px Georgia, serif;
            text-decoration: none;
        }

        main {
            max-width: 1120px;
            margin: 0 auto;
            padding: 36px 24px 60px;
        }

        article {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 48px;
            align-items: start;
        }

        h1 {
            font: 36px/1.25 Georgia, serif;
        }

        .photo {
            width: 100%;
            max-height: 580px;
            object-fit: contain;
        }

        .price {
            font-size: 30px;
        }

        .gallery {
            display: flex;
            gap: 12px;
            flex-wrap: wrap;
        }

        .gallery img {
            width: 100px;
            object-fit: contain;
        }

        .action {
            display: inline-block;
            padding: 12px 24px;
            background: #292521;
            color: white;
            text-decoration: none;
        }

        .related {
            margin-top: 40px;
        }

        @media (max-width: 700px) {
            article {
                grid-template-columns: 1fr;
                gap: 12px;
            }

            h1 {
                font-size: 28px;
            }
        }
    </style>
</head>

<body>

    <header>
        <a href="${SITE}/">Mōnal</a>
        <a href="${SITE}/catalog.html">Каталог</a>
    </header>

    <main>

        <p>
            <a href="../index.html">
                Усі товари (перегляд)
            </a>
        </p>

        <article>

            <div>
                <img
                    class="photo"
                    src="${escape(p.images[0])}"
                    alt="${escape(p.title)}"
                >

                <div class="gallery">
                    ${p.images.slice(1).map(url => `
                        <img
                            src="${escape(url)}"
                            alt="${escape(p.title)}"
                            loading="lazy"
                        >
                    `).join("")}
                </div>
            </div>

            <div>

                <h1>${escape(p.title)}</h1>

                <p class="price">
                    ${escape(
                        new Intl.NumberFormat("uk-UA").format(p.price)
                    )} ₴
                </p>

                <p>
                    ${p.is_in_stock
                        ? "В наявності"
                        : "Немає в наявності"}
                </p>

                <p>${escape(p.description)}</p>

                ${p.notes.length ? `
                    <h2>Ноти аромату</h2>

                    <dl>
                        ${p.notes.map(([label, value]) => `
                            <dt>${escape(label)}</dt>
                            <dd>${escape(value)}</dd>
                        `).join("")}
                    </dl>
                ` : ""}

                <a
                    class="action"
                    href="${SITE}/catalog.html${p.aroma_slug
                        ? "?aroma=" + encodeURIComponent(p.aroma_slug)
                        : ""}#catalog"
                >
                    Перейти до каталогу
                </a>

            </div>

        </article>

        ${related.length ? `
            <section class="related">

                <h2>Інші варіанти аромату</h2>

                <ul>
                    ${related.map(q => `
                        <li>
                            <a href="monal-${q.id}.html">
                                ${escape(q.title)}
                            </a>
                        </li>
                    `).join("")}
                </ul>

            </section>
        ` : ""}

    </main>

    <footer>
        <a href="${SITE}/delivery.html">Доставка та оплата</a>
        <a href="${SITE}/contacts.html">Контакти</a>
    </footer>

</body>
</html>
`;
}

/* ===================== GENERATE PRODUCT PAGES ===================== */

await fs.mkdir(
    path.join(OUT, "products"),
    { recursive: true }
);

for (const p of products) {
    await fs.writeFile(
        path.join(OUT, "products", p.item_id + ".html"),
        page(p)
    );
}

/* ===================== BUILD REPORT ===================== */

const summary = {
    static: products.filter(p => p.source === "static").length,
    staff: products.filter(p => p.source === "staff").length,
    total: products.length,
    skipped,
    invalid
};

await fs.writeFile(
    path.join(OUT, "products.json"),
    JSON.stringify(products, null, 2) + "\n"
);

await fs.writeFile(
    path.join(OUT, "report.json"),
    JSON.stringify(summary, null, 2) + "\n"
);

/* ===================== PREVIEW INDEX ===================== */

await fs.writeFile(
    path.join(OUT, "index.html"),
    `<!DOCTYPE html>
<html lang="uk">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width">
    <meta name="robots" content="noindex, nofollow">
    <title>Monal — тестові сторінки</title>
</head>

<body>

    <h1>Тестові товарні сторінки Monal</h1>

    <p>
        Статичні: ${summary.static} ·
        Staff: ${summary.staff} ·
        Разом: ${summary.total}
    </p>

    <p>
        Пропущено: ${skipped.length} ·
        Помилки: ${invalid.length}
        (<a href="report.json">звіт</a>)
    </p>

    <ul>
        ${products.map(p => `
            <li>
                <a href="products/${p.item_id}.html">
                    ${escape(p.title)}
                </a>
                — ${p.price} ₴ · ${p.source}
            </li>
        `).join("")}
    </ul>

</body>
</html>`
);

console.log(JSON.stringify(summary, null, 2));

if (invalid.length) {
    console.warn(
        "У звіті є товари з неповними даними. Перевірити перед публікацією."
    );
}
