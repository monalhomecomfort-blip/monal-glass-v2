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

const gallerySource = await fs.readFile(
    path.join(ROOT, "parfums-gallery.js"),
    "utf8"
);

const galleryStart = gallerySource.indexOf(
    "const parfumsGalleries = {"
);

const galleryEnd = gallerySource.indexOf(
    "/* ===================== HELPERS ===================== */"
);

if (galleryStart < 0 || galleryEnd <= galleryStart) {
    throw new Error("Не знайдено галереї у parfums-gallery.js");
}

const {
    parfums: parfumGalleries,
    diffusers: diffuserGalleries,
    refills: refillGalleries
} = vm.runInNewContext(
    gallerySource.slice(galleryStart, galleryEnd) +
    "\n({ parfums: parfumsGalleries, diffusers: aromadiffusersGalleries, refills: refillsGalleries });",
    {},
    { timeout: 2000 }
);

function staticProductImages(overrideImages, image, category, aromaSlug, volume) {
    const customImages = imagesFrom(overrideImages);

    if (customImages.length) {
        return customImages;
    }

    let gallery = [];

    if (category === "parfums" && (volume === 15 || volume === 100)) {
        const key = volume === 15 ? aromaSlug + "-15" : aromaSlug;
        gallery = parfumGalleries[key] || [];
    } else if (category === "aromadiffusers") {
        gallery = diffuserGalleries[aromaSlug] || [];
    } else if (category === "refills") {
        gallery = refillGalleries[aromaSlug] || [];
    }

    return [...new Set(
        [image, ...gallery].map(imageUrl).filter(Boolean)
    )];
}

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
        catalog_card_id: data.source === "staff"
            ? "site-product-" + Number(row.id)
            : row.category_slug === "parfum-testers"
                ? "seo-" + id
                : text(row.static_card_id) || "seo-" + id,
        catalog_section_id: row.category_slug === "parfums"
            ? "parfums-" + Number(
                data.source === "staff"
                    ? row.volume_value || 0
                    : row.capacity_ml || 0
            )
            : row.category_slug,
        catalog_volume_label: data.source === "staff"
            ? text(row.volume_label) || [
                row.volume_value, row.volume_unit
            ].filter(value => value != null && value !== "").join(" ")
            : row.category_slug === "parfum-testers"
                ? "3 ml"
                : (row.capacity_ml ? row.capacity_ml + " ml" : ""),
        aroma_slug: data.aroma_slug || "",
        source: data.source,
        title: data.title,
        cart_name: data.cart_name || data.title,
        cart_label: data.cart_label || "",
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

    if (
        category === "gift-sets" &&
        row.static_card_id === "ten-mini-card"
    ) {
        const override = overrideById.get(
            Number(row.products_catalog_id)
        ) || {};

        if (override.visibility_status === "hidden") {
            skip(row, "Приховано у Staff");
            continue;
        }

        const name = text(override.display_name) || "TEN MINI";
        const customImages = imagesFrom(override.images);

        add(row, {
            source: "static",
            cart_name: name,
            cart_label: "Подарунковий набір",
            title: titleWithVolume(
                "Набір мініатюр парфумів для дому",
                name,
                ""
            ),
            description:
                text(override.product_description) ||
                text(override.short_description) ||
                "Набір із 10 мініатюр парфумів для дому Mōnal для знайомства з колекцією ароматів.",
            images: customImages.length
                ? customImages
                : [
                    "images/gifts/ten mini_4 (1).png",
                    "images/gifts/ten mini_1 (1).png",
                    "images/gifts/ten mini_3 (1).png",
                    "images/gifts/ten mini_5 (1).png"
                ].map(imageUrl),
            notes: []
        });

        continue;
    }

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

        cart_name: text(override.display_name)
            ? text(override.display_name) + (
                volume !== 100 &&
                ["parfums", "parfum-testers"].includes(category) &&
                !text(override.display_name).toLowerCase().endsWith(volume + " ml")
                    ? " " + volume + " ml"
                    : ""
            )
            : (
                category === "parfums" || tester
                    ? variant.cartName
                    : aroma.name
            ),

        cart_label: ({
            parfums: "Парфуми для інтер’єру",
            aromadiffusers: "Аромадифузор",
            refills: "Рефіл",
            "parfum-testers": "Тестери"
        })[category],

        title: titleWithVolume(
            labels[category],
            text(override.display_name) || aroma.name,
            volume + " ml"
        ),

        description:
            text(override.product_description) ||
            text(override.short_description) ||
            text(aroma.description),

        images: staticProductImages(
            override.images,
            image,
            category,
            aromaSlug,
            volume
        ),
        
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

        cart_name: [
            text(row.display_name),
            volume &&
            row.volume_value != null &&
            !text(row.display_name).toLowerCase().endsWith(volume.toLowerCase())
                ? volume
                : ""
        ].filter(Boolean).join(" "),

        cart_label: ({
            parfums: "Парфуми для інтер’єру",
            aromadiffusers: "Аромадифузор",
            refills: "Рефіл",
            "parfum-testers": "Тестери",
            "gift-sets": "Подарунковий набір"
        })[row.category_slug] || label,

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

/* ===================== PRODUCT SEO METADATA ===================== */

const SEO_AROMA_ALIASES = {
    "FAIRYTALE": "Фейрітейл",
    "GOLDEN RUM": "Голден Ром",
    "STONE & SALT": "Стоун енд Солт",
    "DRIFT": "Дрифт",
    "FREEDOM": "Фрідом",
    "GREEN HAVEN": "Грін Гейвен",
    "NOCTURNE": "Ноктюрн",
    "CROWN OF OLIVE": "Краун оф Олів",
    "SHADOW OF FIG": "Шедоу оф Фіг",
    "VESPER": "Веспер",
    "ROSALYA": "Розалія",
    "LEATHER ABSOLUTE": "Лезер Абсолют",
    "AMBER ELITE": "Амбер Еліт",
    "BOIS NOIR": "Буа Нуар",
    "ROUGE NOIR": "Руж Нуар",
    "FUMEE D'AMBRE": "Фюме д’Амбр"
};

function getProductSeoMetadata(p) {
    let seoName = text(p.title).replace(
        /\b(\d+(?:[.,]\d+)?)\s*ml\b/gi,
        "$1 мл"
    );

    if (p.category_slug === "parfums") {
        seoName = seoName.replace(
            /^Парфуми для інтер[’'ʼ]єру(?=\s|$)/i,
            "Парфуми для дому"
        );
    } else if (p.category_slug === "parfum-testers") {
        seoName = seoName.replace(
            /^Тестер парфумів для інтер[’'ʼ]єру(?=\s|$)/i,
            "Тестер парфумів для дому"
        );
    } else if (p.category_slug === "aromadiffusers") {
        seoName = seoName.replace(
            /^Аромадифузор(?:\s+для\s+(?:дому|інтер[’'ʼ]єру))?(?=\s|$)/i,
            "Аромадифузор для дому"
        );
    }
    
    const normalized = seoName
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[’ʼ‘]/g, "'")
        .replace(/\s+/g, " ")
        .toUpperCase();

    const fragranceCategories = [
        "parfums",
        "aromadiffusers",
        "refills",
        "parfum-testers"
    ];

    if (fragranceCategories.includes(p.category_slug)) {
        const match = Object.entries(SEO_AROMA_ALIASES).find(
            ([name]) => normalized.includes(name)
        );

        if (
            match &&
            !seoName.toLowerCase().includes(match[1].toLowerCase())
        ) {
            const volumePattern = /(\s+\d+(?:[.,]\d+)?\s*мл)$/i;

            seoName = volumePattern.test(seoName)
                ? seoName.replace(volumePattern, (
                    _, volume
                ) => " (" + match[1] + ")" + volume)
                : seoName + " (" + match[1] + ")";
        }
    }

    const seoTitle = seoName + " | Monal";

    const seoFormat = ({
        parfums: p.catalog_section_id === "parfums-15"
            ? "Парфумований спрей для дому."
            : "Ароматичний спрей для дому (рум-спрей).",
        aromadiffusers: "Дифузор з паличками.",
        refills: "Наповнювач для аромадифузора.",
        "parfum-testers": "Пробник аромату для дому.",
        "gift-sets": "Набір ароматів для дому."
    })[p.category_slug] || "";

    const fullDescription = [
        seoName + " — Monal.",
        seoFormat,
        text(p.description).replace(/\s+/g, " ")
    ].filter(Boolean).join(" ");

    const seoDescription = fullDescription.length > 175
        ? fullDescription.slice(0, 174).replace(/\s+\S*$/, "") + "…"
        : fullDescription;

    return {
        title: seoTitle,
        description: seoDescription
    };
}

/* ===================== PRODUCT PAGE TEMPLATE ===================== */

function page(p) {
    const seo = getProductSeoMetadata(p);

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

            availability: "https://schema.org/" +
                (p.is_in_stock ? "InStock" : "OutOfStock")
        }
    };

    const breadcrumbs = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",

        itemListElement: [
            {
                "@type": "ListItem",
                position: 1,
                name: "Головна",
                item: SITE + "/"
            },
            {
                "@type": "ListItem",
                position: 2,
                name: "Каталог",
                item: SITE + "/catalog.html"
            },
            {
                "@type": "ListItem",
                position: 3,
                name: p.title,
                item: p.url
            }
        ]
    };

    const headingType = labels[p.category_slug] ||
        (
            p.category_slug === "gift-sets"
                ? "Подарункові набори"
                : p.cart_label
        );

    const hasHeadingType = Boolean(
        headingType &&
        p.title.toLocaleLowerCase("uk-UA").startsWith(
            headingType.toLocaleLowerCase("uk-UA") + " "
        )
    );

    const headingName = hasHeadingType
        ? p.title.slice(headingType.length).trim()
        : p.title;
    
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

    <title>${escape(seo.title)}</title>

    <meta name="description" content="${escape(seo.description)}">
    <meta name="robots" content="${process.env.MONAL_INDEX_PRODUCTS === "1" ? "index, follow, max-image-preview:large" : "noindex, nofollow"}">

    <link rel="canonical" href="${escape(p.url)}">
    <link rel="icon" type="image/png" href="${SITE}/favicon32_only_o.png">

    <meta property="og:title" content="${escape(seo.title)}">
    <meta property="og:description" content="${escape(seo.description)}">
    <meta property="og:image" content="${escape(p.images[0])}">
    <meta property="og:url" content="${escape(p.url)}">
    <meta property="og:type" content="product">

    <link rel="stylesheet" href="${SITE}/style.css">
    <link rel="stylesheet" href="${SITE}/catalog.css">
    <link rel="stylesheet" href="${SITE}/site-shell.css">

    <script id="monal-product-schema" type="application/ld+json">${json(schema)}</script>
    <script type="application/ld+json">${json(breadcrumbs)}</script>

    <style>
        body.product-detail-page {
            background: #f4f0e7;
        }

        .monal-product-main {
            width: min(1120px, calc(100% - 40px));
            margin: 0 auto;
            padding: 36px 0 60px;
        }

        .monal-product-breadcrumb {
            margin: 0 0 20px;
            font-size: 12px;
        }

        .monal-product-breadcrumb a,
        .monal-product-related a,
        .monal-product-main > p:last-child a {
            color: inherit;
        }

        body.product-detail-page .product-modal-dialog {
            width: 100%;
            max-height: none;
            overflow: visible;
            padding: 26px 0;
            box-shadow: none;
        }

        .monal-product-info h1 {
            margin: 0;
            line-height: 1.15;
        }

        .monal-product-info h1 span {
            display: block;
            margin-bottom: 8px;
            font-size: clamp(11px, 1.1vw, 14px);
            font-weight: 500;
            letter-spacing: 0.08em;
        }

        .monal-product-info h1 strong {
            display: block;
            font-size: clamp(28px, 3vw, 43px);
            font-weight: 700;
        }

        .monal-product-thumbs {
            display: flex;
            justify-content: center;
            gap: 10px;
            flex-wrap: wrap;
            margin-top: 14px;
        }

        .monal-product-thumb {
            width: 68px;
            height: 68px;
            padding: 4px;
            background: transparent;
            border: 1px solid #c9c2b7;
            cursor: pointer;
        }

        .monal-product-thumb img {
            width: 100%;
            height: 100%;
            object-fit: contain;
        }

        .monal-product-stock {
            margin: 14px 0 0;
            font-size: 13px;
        }

        .monal-product-price {
            margin: 24px 0 0;
        }

        #monal-product-buy:disabled {
            opacity: 0.55;
            cursor: not-allowed;
        }

        #monal-product-status {
            min-height: 20px;
            margin: 10px 0;
            font-size: 12px;
        }

        .monal-product-related {
            margin-top: 30px;
            border-top: 1px solid #c9c2b7;
            padding-top: 24px;
        }

        .monal-product-related .product-modal-volumes a {
            border: 1px solid #11110f;
            padding: 9px 14px;
            text-decoration: none;
            font-size: 12px;
        }

        @media (max-width: 760px) {
            body.product-detail-page .product-modal-dialog {
                grid-template-columns: minmax(0, 1fr);
                gap: 22px;
                padding: 12px 0;
            }

            body.product-detail-page .product-modal-gallery > img {
                height: 300px;
            }

            .monal-product-main {
                width: calc(100% - 32px);
                padding-top: 22px;
            }
        }
    </style>

</head>

<body class="site-page catalog-page product-detail-page">

    <main class="monal-product-main">

        <p class="monal-product-breadcrumb">
            <a href="${SITE}/">Головна</a> /
            <a href="${SITE}/catalog.html">Каталог</a> /
            ${escape(p.title)}
        </p>

        <article class="product-modal-dialog">

            <div class="product-modal-media">

                <div class="product-modal-gallery">
                    <img
                        id="monal-product-photo"
                        src="${escape(p.images[0])}"
                        alt="${escape(p.title)}"
                    >
                </div>

                ${p.images.length > 1 ? `
                    <div class="monal-product-thumbs">

                        ${p.images.map((url, i) => `
                            <button
                                type="button"
                                class="monal-product-thumb"
                                data-image="${escape(url)}"
                                aria-label="Фото ${i + 1}"
                            >
                                <img src="${escape(url)}" alt="">
                            </button>
                        `).join("")}

                    </div>
                ` : ""}

            </div>

            <div class="product-modal-info monal-product-info">

                <h1>
                    ${hasHeadingType ? `
                        <span>${escape(headingType)}</span>
                    ` : ""}
                    <strong>${escape(headingName)}</strong>
                </h1>

                ${p.notes.length ? `
                    <div class="product-modal-pyramid">

                        ${p.notes.map(([label, value]) => `
                            <p>
                                <span>${escape(label)}:</span>
                                <strong>${escape(value)}</strong>
                            </p>
                        `).join("")}

                    </div>
                ` : ""}

                <p class="product-modal-description">
                    ${escape(p.description)}
                </p>

                <p
                    id="monal-product-price"
                    class="product-modal-price monal-product-price"
                >
                    ${escape(
                        new Intl.NumberFormat("uk-UA").format(p.price)
                    )} ₴
                </p>

                <p
                    id="monal-product-stock"
                    class="monal-product-stock"
                >
                    ${p.is_in_stock
                        ? "В наявності"
                        : "Немає в наявності"}
                </p>

                <button
                    type="button"
                    id="monal-product-buy"
                    class="product-modal-buy"
                    disabled
                >
                    ДОДАТИ В КОШИК
                </button>

                <p id="monal-product-status" role="status">
                    Перевірка наявності…
                </p>

            </div>

        </article>

        ${related.length ? `
            <section class="monal-product-related">

                <h2>Інші варіанти аромату</h2>

                <div class="product-modal-volumes">

                    ${related.map(q => `
                        <a href="monal-${q.id}.html">
                            ${escape(q.title)}
                        </a>
                    `).join("")}

                </div>

            </section>
        ` : ""}

        <p>
            <a href="${SITE}/delivery.html">
                Доставка та оплата
            </a>
        </p>

    </main>

    <script id="monal-product-data" type="application/json">${json(p)}</script>

    <script src="${SITE}/site-shell.js" data-root="${SITE}/"></script>
    <script src="../product-page.js"></script>

</body>
</html>
`;
}

/* ===================== GENERATE PRODUCT PAGES ===================== */

await fs.mkdir(
    path.join(OUT, "products"),
    { recursive: true }
);

await fs.copyFile(
    path.join(ROOT, "product-page.js"),
    path.join(OUT, "product-page.js")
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
