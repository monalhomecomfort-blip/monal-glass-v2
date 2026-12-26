function formatMonalText(value) {
    const brandMarker = "\uE000";

    return String(value ?? "")
        .replace(/m[ōo]nal/giu, brandMarker)
        .toLocaleUpperCase("uk-UA")
        .replaceAll(brandMarker, "Monal");
}

const SITE_CATALOG_MODAL_PRODUCTS = {};
const SITE_CATALOG_MODAL_GROUPS = {};

const STATIC_CATALOG_OVERRIDES_BY_CARD_ID = {};

async function trackMonalCatalogView(item) {
    try {
        if (
            location.origin !== "https://monal.com.ua" ||
            typeof window.gtag !== "function" ||
            typeof trackMonalCartEvent !== "function"
        ) {
            return;
        }

        if (
            !item.product_id &&
            typeof loadCartProductsCatalog === "function"
        ) {
            await loadCartProductsCatalog();
        }

        trackMonalCartEvent("view_item", [item]);
    } catch (error) {
        console.warn("Monal catalog analytics:", error);
    }
}

const PARFUM_MODAL_PRODUCTS = {
    "fairytale": {
        name: "FAIRYTALE",
        pyramid: {
            top: "коньяк, кориця",
            heart: "амбра, ваніль",
            base: "боби тонка, сандал"
        },
        description: "Теплий і глибокий аромат із пряно-коньячним стартом. Амбра та ваніль створюють відчуття затишку, а боби тонка й сандал формують м’який деревний шлейф.",
        longevity: 5,
        intensity: 4,
        volumes: {
            "100": {
                price: 990,
                image: "images/gifts/gift_parfum_2.png",
                cartName: "FAIRYTALE"
            }
        }
    },
    "golden-rum": {
        name: "GOLDEN RUM",
        pyramid: {
            top: "ром",
            heart: "кориця | ваніль",
            base: "сандал"
        },
        description: "Глибокий і затишний аромат із пряно-ромовим стартом. Мускатний горіх і ваніль додають м’якого тепла, а кедр і сандал залишають спокійний деревний шлейф.",
        longevity: 4,
        intensity: 4,
        volumes: {
            "15": {
                price: 385,
                image: "images/perfumes/travel_golden_rum.png",
                cartName: "GOLDEN RUM 15 ml"
            },
            "100": {
                price: 990,
                image: "images/perfumes/golden_rum.png",
                cartName: "GOLDEN RUM"
            }
        }
    },
    "stone-salt": {
        name: "STONE & SALT",
        pyramid: {
            top: "морська сіль",
            heart: "шавлія | водорості",
            base: "цитрус"
        },
        description: "Свіжий морський аромат із солонуватими акордами та яскравою цитрусовою свіжістю. Шавлія додає сухої зеленості й відчуття природної рівноваги.",
        longevity: 3,
        intensity: 3,
        volumes: {
            "15": {
                price: 385,
                image: "images/perfumes/travel_stone_salt.png",
                cartName: "STONE & SALT 15 ml"
            },
            "100": {
                price: 990,
                image: "images/perfumes/stone_salt.png",
                cartName: "STONE & SALT"
            }
        }
    },
    "drift": {
        name: "DRIFT",
        pyramid: {
            top: "розмарин",
            heart: "бергамот | пачулі",
            base: "ладан"
        },
        description: "Густий, глибокий аромат із виразним ладаном у центрі звучання. Морські ноти й бергамот додають прохолодного відтінку та пом’якшують смолисту теплоту композиції.",
        longevity: 4,
        intensity: 4,
        volumes: {
            "15": {
                price: 385,
                image: "images/perfumes/travel_drift.png",
                cartName: "DRIFT 15 ml"
            },
            "100": {
                price: 990,
                image: "images/perfumes/drift.png",
                cartName: "DRIFT"
            }
        }
    },
    "freedom": {
        name: "FREEDOM",
        pyramid: {
            top: "фісташка",
            heart: "тубероза | жасмин",
            base: "боби тонка"
        },
        description: "Кремово-ніжний аромат із теплим акцентом фісташки, бергамоту та кардамону. Тубероза, жасмин і боби тонка створюють м’яке, об’ємне звучання.",
        longevity: 3,
        intensity: 3,
        volumes: {
            "15": {
                price: 385,
                image: "images/perfumes/travel_freedom.png",
                cartName: "FREEDOM 15 ml"
            },
            "100": {
                price: 990,
                image: "images/perfumes/freedom.png",
                cartName: "FREEDOM"
            }
        }
    },
    "green-haven": {
        name: "GREEN HAVEN",
        pyramid: {
            top: "мандарин",
            heart: "бергамот | імбир",
            base: "жасмин"
        },
        description: "Свіжий цитрусовий аромат із сонячним стартом мандарина й лимона. Бергамот та імбир додають глибини, а жасмин і білий чай залишають чистий, спокійний шлейф.",
        longevity: 2,
        intensity: 2,
        volumes: {
            "15": {
                price: 385,
                image: "images/perfumes/travel_green_haven.png",
                cartName: "GREEN HAVEN 15 ml"
            },
            "100": {
                price: 990,
                image: "images/perfumes/green_haven.png",
                cartName: "GREEN HAVEN"
            }
        }
    },
    "nocturne": {
        name: "NOCTURNE",
        pyramid: {
            top: "мандарин",
            heart: "шавлія | тютюн",
            base: "пачулі"
        },
        description: "Соковитий фруктовий старт переходить у пряне серце шавлії та бурбонського перцю. Деревина, тютюн і пачулі формують теплий, об’ємний та впевнений шлейф.",
        longevity: 4,
        intensity: 4,
        volumes: {
            "15": {
                price: 385,
                image: "images/perfumes/travel_nocturne.png",
                cartName: "NOCTURNE 15 ml"
            },
            "100": {
                price: 990,
                image: "images/perfumes/nocturne.png",
                cartName: "NOCTURNE"
            }
        }
    },
    "crown-of-olive": {
        name: "CROWN OF OLIVE",
        pyramid: {
            top: "жасмин",
            heart: "персик | олива",
            base: "кедр"
        },
        description: "Квітково-фруктовий аромат із м’яким персиком, жасмином і легкою пряністю. Олива, фіалка та деревні ноти створюють теплий, округлий і комфортний фінал.",
        longevity: 3,
        intensity: 4,
        volumes: {
            "15": {
                price: 385,
                image: "images/perfumes/travel_crown_of_olive.png",
                cartName: "CROWN OF OLIVE 15 ml"
            },
            "100": {
                price: 990,
                image: "images/perfumes/crown_of_olive.png",
                cartName: "CROWN OF OLIVE"
            }
        }
    },
    "shadow-of-fig": {
        name: "SHADOW OF FIG",
        pyramid: {
            top: "озон",
            heart: "інжир | пудра",
            base: "деревні ноти"
        },
        description: "Повітряний, чистий аромат з озоном і фрезією. Інжир та квіткові ноти додають ніжності, а пудрово-деревна база формує спокійний, округлий шлейф.",
        longevity: 3,
        intensity: 3,
        volumes: {
            "15": {
                price: 385,
                image: "images/perfumes/travel_shadow_of_fig.png",
                cartName: "SHADOW OF FIG 15 ml"
            },
            "100": {
                price: 990,
                image: "images/perfumes/shadow_of_fig.png",
                cartName: "SHADOW OF FIG"
            }
        }
    },
    "vesper": {
        name: "VESPER",
        pyramid: {
            top: "лаванда",
            heart: "перець | тютюн",
            base: "ветивер"
        },
        description: "Глибокий деревно-пряний аромат зі свіжим лавандово-цитрусовим стартом. Перець, кедр і тютюн переходять в оксамитовий шлейф ветиверу, сандалу та мускусу.",
        longevity: 4,
        intensity: 3,
        volumes: {
            "15": {
                price: 385,
                image: "images/perfumes/travel_vesper.png",
                cartName: "VESPER 15 ml"
            },
            "100": {
                price: 990,
                image: "images/perfumes/vesper.png",
                cartName: "VESPER"
            }
        }
    },
    "rosalya": {
        name: "ROSALYA",
        pyramid: {
            top: "троянда",
            heart: "жасмин | ваніль",
            base: "амбра"
        },
        description: "Витончений квітковий аромат із пряністю рожевого перцю та світлим бергамотом. Троянда й жасмин створюють тепле серце, а ваніль та амбра — м’який солодкий шлейф.",
        longevity: 3,
        intensity: 3,
        volumes: {
            "15": {
                price: 385,
                image: "images/perfumes/travel_rosalya.png",
                cartName: "ROSALYA 15 ml"
            },
            "100": {
                price: 990,
                image: "images/perfumes/rosalya.png",
                cartName: "ROSALYA"
            }
        }
    },
    "leather-absolute": {
        name: "LEATHER ABSOLUTE",
        pyramid: {
            top: "шафран, кардамон, рожевий перець",
            heart: "шкіра, кедр, фіалка",
            base: "пачулі, амбра, замша"
        },
        description: "Щільний, виразний аромат із теплим пряним стартом. Гладка шкіра, кедр і фіалка переходять у глибокий шлейф пачулі, амбри та м’якої замші.",
        longevity: 4,
        intensity: 4,
        volumes: {
            "15": {
                price: 385,
                image: "images/perfumes/travel_black_leather_.png",
                cartName: "LEATHER ABSOLUTE 15 ml"
            }
        }
    },
    "amber-elite": {
        name: "AMBER ELITE",
        pyramid: {
            top: "бергамот, кориця",
            heart: "бензоїн, лабданум, ваніль",
            base: "боби тонка, сандал, амбра"
        },
        description: "Теплий, густий аромат із пряною корицею та легким відблиском бергамота. Бензоїн, лабданум і ваніль створюють округле смолисте звучання з глибокою амбровою базою.",
        longevity: 4,
        intensity: 5,
        volumes: {
            "15": {
                price: 385,
                image: "images/perfumes/travel_black_amber_.png",
                cartName: "AMBER ELITE 15 ml"
            }
        }
    },
    "bois-noir": {
        name: "BOIS NOIR",
        pyramid: {
            top: "гваякове дерево, кедр",
            heart: "сандал, пачулі",
            base: "смоли, лабданум, мускус"
        },
        description: "Темний деревний аромат із сухим і глибоким стартом. Гваякове дерево, кедр та сандал створюють зібране звучання, яке завершується смолами, лабданумом і мускусом.",
        longevity: 4,
        intensity: 4,
        volumes: {
            "15": {
                price: 385,
                image: "images/perfumes/travel_black_bois_.png",
                cartName: "BOIS NOIR 15 ml"
            }
        }
    }
};

const DISCOVERY_TESTER_IMAGES = {
    "golden-rum": "images/discovery/discovery_golden_rum.png",
    "stone-salt": "images/discovery/discovery_stone_salt.png",
    "drift": "images/discovery/discovery_drift.png",
    "freedom": "images/discovery/discovery_freedom.png",
    "green-haven": "images/discovery/discovery_green_haven.png",
    "nocturne": "images/discovery/discovery_nocturne.png",
    "crown-of-olive": "images/discovery/discovery_crown_of_olive.png",
    "shadow-of-fig": "images/discovery/discovery_shadow_of_fig.png",
    "vesper": "images/discovery/discovery_vesper.png",
    "rosalya": "images/discovery/discovery_rosalya.png"
};

Object.entries(DISCOVERY_TESTER_IMAGES).forEach(function ([productKey, image]) {
    const product = PARFUM_MODAL_PRODUCTS[productKey];

    if (!product) return;

    product.volumes["3"] = {
        price: 100,
        image: image,
        buttonLabel: "ТЕСТЕР 3 ML",
        cartName: `Тестер ${product.name} 3 ml`,
        cartLabel: "Тестери"
    };
});

const DIFFUSER_MODAL_IMAGES = {
    "fairytale": "images/aromadiffusers/diffuser_12.png",
    "shadow-of-fig": "images/aromadiffusers/diffuser_shadow_of_fig.png",
    "nocturne": "images/aromadiffusers/diffuser_nocturne.png",
    "crown-of-olive": "images/aromadiffusers/diffuser_crown_of_olive.png",
    "green-haven": "images/aromadiffusers/diffuser_green_haven.png",
    "vesper": "images/aromadiffusers/diffuser_vesper.png",
    "rosalya": "images/aromadiffusers/diffuser_rosalya.png",
    "drift": "images/aromadiffusers/diffuser_drift.png",
    "freedom": "images/aromadiffusers/diffuser_freedom.png",
    "golden-rum": "images/aromadiffusers/diffuser_golden_rum.png",
    "stone-salt": "images/aromadiffusers/diffuser_stone_salt.png"
};

const REFILL_MODAL_IMAGES = {
    "shadow-of-fig": "images/refills/shadow_of_fig_.png",
    "nocturne": "images/refills/nocturne_.png",
    "crown-of-olive": "images/refills/crown_of_olive_.png",
    "green-haven": "images/refills/green_haven_.png",
    "vesper": "images/refills/vesper_.png",
    "rosalya": "images/refills/rosalya_.png",
    "drift": "images/refills/drift_.png",
    "freedom": "images/refills/freedom_.png",
    "golden-rum": "images/refills/golden_rum_.png",
    "stone-salt": "images/refills/stone_salt_.png"
};

function mergeSiteCatalogVariants(baseProduct, group) {
    if (!group) return baseProduct;
    if (!baseProduct) return group;

    return {
        ...baseProduct,
        name: group.name || baseProduct.name,
        typeLabel: group.typeLabel || baseProduct.typeLabel,
        cartLabel: group.cartLabel || baseProduct.cartLabel,
        aromaSlug: group.aromaSlug || "",
        staticType: group.staticType || "",
        hasAroma: group.hasAroma,
        isInStock: true,
        pyramid: group.pyramid?.top
            ? group.pyramid
            : baseProduct.pyramid,
        description: group.description || baseProduct.description,
        longevity: group.longevity || baseProduct.longevity,
        intensity: group.intensity || baseProduct.intensity,
        galleryImages: group.galleryImages || [],
        volumes: {
            ...baseProduct.volumes,
            ...group.volumes
        }
    };
}

function getStaticCatalogVariantOverrides(product, productType, aromaKey) {
    if (!product) return null;

    const volumes = { ...product.volumes };

    Object.keys(volumes).forEach(function (volume) {
        const cardId = productType === "parfum"
            ? `parfum-${aromaKey}-${volume}`
            : productType === "diffuser"
                ? `diffuser-${aromaKey}`
                : `refill-${aromaKey}`;

        const override = STATIC_CATALOG_OVERRIDES_BY_CARD_ID[cardId];
        if (!override) return;

        const images = Array.isArray(override.images)
            ? override.images
                .map(image => String(image.image_url || "").trim())
                .filter(Boolean)
            : [];

        const price = Number(override.price || 0);

        volumes[volume] = {
            ...volumes[volume],
            price: price > 0 ? price : volumes[volume].price,
            image: images[0] || volumes[volume].image,
            galleryImages: images.length ? images : volumes[volume].galleryImages,
            isInStock: override.is_in_stock !== false && override.visibility_status !== "hidden",
            productId: Number(override.products_catalog_id || 0) || volumes[volume].productId,
            productKey: override.product_key || volumes[volume].productKey,
            categorySlug: override.category_slug || volumes[volume].categorySlug
        };
    });

    return { ...product, volumes };
}

function getModalProduct(productType, productKey) {
    if (productType === "site") {
        const group = SITE_CATALOG_MODAL_PRODUCTS[productKey] || null;
        if (!group) return null;

        const staticProduct = group.staticType && group.aromaSlug
            ? getModalProduct(group.staticType, group.aromaSlug)
            : null;

        return mergeSiteCatalogVariants(staticProduct, group);
    }

    const aroma = PARFUM_MODAL_PRODUCTS[productKey];
    if (!aroma) return null;

    let product = null;

    if (productType === "parfum") {
        product = {
            ...aroma,
            typeLabel: "ПАРФУМИ ДЛЯ ІНТЕР’ЄРУ",
            cartLabel: "Парфуми для інтер’єру",
            volumes: aroma.volumes
        };
    } else if (productType === "diffuser" && DIFFUSER_MODAL_IMAGES[productKey]) {
        product = {
            ...aroma,
            typeLabel: "АРОМАДИФУЗОР",
            cartLabel: "Аромадифузор",
            volumes: {
                "200": {
                    price: 1590,
                    image: DIFFUSER_MODAL_IMAGES[productKey],
                    cartName: aroma.name
                }
            }
        };
    } else if (productType === "refill" && REFILL_MODAL_IMAGES[productKey]) {
        product = {
            ...aroma,
            typeLabel: "РЕФІЛ ДЛЯ АРОМАДИФУЗОРА",
            cartLabel: "Рефіл",
            volumes: {
                "275": {
                    price: 1300,
                    image: REFILL_MODAL_IMAGES[productKey],
                    cartName: aroma.name
                }
            }
        };
    }

    if (!product) return null;

    const withOverrides = getStaticCatalogVariantOverrides(
        product,
        productType,
        productKey
    );

    return mergeSiteCatalogVariants(
        withOverrides,
        SITE_CATALOG_MODAL_GROUPS[`${productKey}-${productType}`]
    );
}

function getStaticCatalogModalProduct(
    baseProduct,
    productType,
    initialVolume,
    card
) {
    if (
        !baseProduct ||
        !card?.id
    ) {
        return baseProduct;
    }

    const override =
        STATIC_CATALOG_OVERRIDES_BY_CARD_ID[
            card.id
        ];

    if (!override) {
        return baseProduct;
    }

    const volume =
        baseProduct.volumes?.[
            initialVolume
        ]
            ? initialVolume
            : Object.keys(
                baseProduct.volumes ||
                {}
            )[0];

    if (
        !volume ||
        !baseProduct.volumes?.[
            volume
        ]
    ) {
        return baseProduct;
    }

    const currentVariant =
        baseProduct.volumes[
            volume
        ];

    const overrideName =
        String(
            override.display_name ||
            ""
        ).trim();

    const overrideDescription =
        String(
            override.product_description ||
            ""
        ).trim();

    const overridePrice =
        Number(
            override.price || 0
        );

    const overrideNotesText =
        String(
            override.notes_top ||
            ""
        ).trim();

    const overrideLongevity =
        Number(
            override.longevity ||
            0
        );

    const overrideIntensity =
        Number(
            override.intensity ||
            0
        );

    const overrideImages =
        Array.isArray(
            override.images
        )
            ? override.images
                .map(image =>
                    String(
                        image.image_url ||
                        ""
                    ).trim()
                )
                .filter(Boolean)
            : [];

    let cartName =
        currentVariant.cartName;

    if (overrideName) {
        if (
            productType === "parfum" &&
            String(volume) !== "100"
        ) {
            cartName =
                `${overrideName} ${volume} ml`;
        } else {
            cartName =
                overrideName;
        }
    }

    return {
        ...baseProduct,

        name:
            overrideName ||
            baseProduct.name,

        description:
            overrideDescription ||
            baseProduct.description,

        pyramid:
            overrideNotesText
                ? {
                    top:
                        overrideNotesText,

                    heart:
                        "",

                    base:
                        ""
                }
                : baseProduct.pyramid,

        longevity:
            overrideLongevity >= 1 &&
            overrideLongevity <= 5
                ? overrideLongevity
                : baseProduct.longevity,

        intensity:
            overrideIntensity >= 1 &&
            overrideIntensity <= 5
                ? overrideIntensity
                : baseProduct.intensity,

        staticOverrideVolume:
            String(volume),

        staticOverrideImages:
            overrideImages,

        staticOverrideInStock:
            override.is_in_stock !==
            false,

        volumes: {
            ...baseProduct.volumes,

            [volume]: {
                ...currentVariant,

                price:
                    overridePrice > 0
                        ? overridePrice
                        : currentVariant.price,

                image:
                    overrideImages[0] ||
                    currentVariant.image,

                cartName
            }
        }
    };
}

(function initProductModal() {
    const modal = document.getElementById("parfum-modal");

    if (!modal) return;

    const modalDialog = modal.querySelector(".product-modal-dialog");
    const modalType = document.getElementById("product-modal-type");
    const modalImage = document.getElementById("parfum-modal-image");
    const galleryPrevButton = document.getElementById("parfum-modal-gallery-prev");
    const galleryNextButton = document.getElementById("parfum-modal-gallery-next");
    const modalName = document.getElementById("parfum-modal-name");
    const modalTopNotes = document.getElementById("parfum-modal-top-notes");
    const modalHeartNotes = document.getElementById("parfum-modal-heart-notes");
    const modalBaseNotes = document.getElementById("parfum-modal-base-notes");
    const modalDescription = document.getElementById("parfum-modal-description");
    const modalLongevity = document.getElementById("parfum-modal-longevity");
    const modalIntensity = document.getElementById("parfum-modal-intensity");
    const modalVolumes = document.getElementById("parfum-modal-volumes");
    const modalQuantity = document.getElementById("parfum-modal-quantity");
    const modalPrice = document.getElementById("parfum-modal-price");
    const minusButton = document.getElementById("parfum-modal-minus");
    const plusButton = document.getElementById("parfum-modal-plus");
    const buyButton = document.getElementById("parfum-modal-buy");
    const closeButton = modal.querySelector(".product-modal-close");

    const modalPyramid =
        modal.querySelector(
            ".product-modal-pyramid"
        );

    const modalRatings =
        modal.querySelector(
            ".product-modal-ratings"
        );    

    let currentProduct = null;
    let currentProductType = null;
    let currentProductKey = null;
    let currentVolume = null;
    let currentQuantity = 1;
    let currentGalleryImages = [];
    let currentGalleryIndex = 0;
    let touchStartX = 0;
    let lastFocusedCard = null;

    function makeRating(value) {
        return Array.from({ length: 5 }, function (_, index) {
            return index < value ? "●" : "○";
        }).join(" ");
    }

    function formatPrice(value) {
        return new Intl.NumberFormat("uk-UA").format(value) + " ₴";
    }
    
    function getCurrentGalleryImages() {
        if (
            !currentProduct ||
            !currentProductKey ||
            !currentVolume
        ) {
            return [];
        }

        if (
            currentProduct
                .staticOverrideVolume ===
                String(currentVolume) &&
            Array.isArray(
                currentProduct
                    .staticOverrideImages
            ) &&
            currentProduct
                .staticOverrideImages
                .length
        ) {
            return currentProduct
                .staticOverrideImages;
        }

        if (currentProductType === "site") {
            const variantImages = currentProduct.volumes?.[currentVolume]?.galleryImages;

            if (Array.isArray(variantImages) && variantImages.length) {
                return variantImages;
            }

            const staticType = currentProduct.staticType;
            const aromaKey = currentProduct.aromaSlug;

            if (staticType === "parfum") {
                return currentVolume === "15"
                    ? (parfumsGalleries[`${aromaKey}-15`] || [])
                    : (parfumsGalleries[aromaKey] || []);
            }

            if (staticType === "diffuser") {
                return aromadiffusersGalleries[aromaKey] || [];
            }

            if (staticType === "refill") {
                return refillsGalleries[aromaKey] || [];
            }

            return currentProduct.galleryImages || [];
        }

        if (
            currentProductType === "parfum"
        ) {
            if (
                currentVolume === "3"
            ) {
                return (
                    discoveryGalleries[
                        currentProductKey
                    ] || []
                );
            }

            if (
                currentVolume === "15"
            ) {
                return (
                    parfumsGalleries[
                        `${currentProductKey}-15`
                    ] || []
                );
            }

            return (
                parfumsGalleries[
                    currentProductKey
                ] || []
            );
        }

        if (
            currentProductType ===
            "diffuser"
        ) {
            return (
                aromadiffusersGalleries[
                    currentProductKey
                ] || []
            );
        }

        if (
            currentProductType ===
            "refill"
        ) {
            return (
                refillsGalleries[
                    currentProductKey
                ] || []
            );
        }

        return [];
    }

    function updateGallery() {
        const selectedVariant = currentProduct?.volumes?.[currentVolume];

        currentGalleryImages = getCurrentGalleryImages();

        if (!currentGalleryImages.length && selectedVariant?.image) {
            currentGalleryImages = [selectedVariant.image];
        }

        if (currentGalleryIndex >= currentGalleryImages.length) {
            currentGalleryIndex = 0;
        }

        const image = currentGalleryImages[currentGalleryIndex];

        if (image) {
            modalImage.src = image;
        }

        const hasMultipleImages = currentGalleryImages.length > 1;

        galleryPrevButton.hidden = !hasMultipleImages;
        galleryNextButton.hidden = !hasMultipleImages;
    }

    function showPreviousGalleryImage() {
        if (currentGalleryImages.length < 2) return;

        currentGalleryIndex =
            (currentGalleryIndex - 1 + currentGalleryImages.length) %
            currentGalleryImages.length;

        updateGallery();
    }

    function showNextGalleryImage() {
        if (currentGalleryImages.length < 2) return;

        currentGalleryIndex =
            (currentGalleryIndex + 1) %
            currentGalleryImages.length;

        updateGallery();
    }

    function updateOrderState() {
        if (!currentProduct || !currentVolume) return;

        const selectedVariant =
            currentProduct.volumes[
                currentVolume
            ];

        const isInStock =
            selectedVariant.isInStock !== undefined
                ? selectedVariant.isInStock !== false
                : currentProduct.staticOverrideVolume === String(currentVolume)
                    ? currentProduct.staticOverrideInStock !== false
                    : currentProduct.isInStock !== false;

        updateGallery();

        modalImage.alt =
            `${currentProduct.typeLabel} Monal ${currentProduct.name} ${currentVolume} ml`;

        modalQuantity.textContent =
            String(currentQuantity);

        modalPrice.textContent =
            formatPrice(
                selectedVariant.price *
                currentQuantity
            );

        buyButton.disabled =
            !isInStock;

        buyButton.textContent =
            isInStock
                ? "ДОДАТИ У КОШИК"
                : "НЕМА В НАЯВНОСТІ";

        modalVolumes
            .querySelectorAll("button")
            .forEach(function (button) {
                const isActive =
                    button.dataset.volume ===
                    currentVolume;

                button.classList.toggle(
                    "active",
                    isActive
                );

                button.setAttribute(
                    "aria-pressed",
                    String(isActive)
                );
            });
    }

    function trackCurrentProductView() {
        if (!currentProduct || !currentVolume) return;

        const variant = currentProduct.volumes[currentVolume];
        if (!variant) return;

        const category = variant.categorySlug || ({
            parfum: String(currentVolume) === "3"
                ? "parfum-testers"
                : "parfums",
            diffuser: "aromadiffusers",
            refill: "refills"
        })[currentProductType];

        void trackMonalCatalogView({
            name: variant.cartName || currentProduct.name,
            price: variant.price,
            label: variant.cartLabel || currentProduct.cartLabel,
            product_id: variant.productId || undefined,
            product_key: variant.productKey || undefined,
            category_slug: category
        });
    }

    function selectVolume(volume) {
        if (!currentProduct || !currentProduct.volumes[volume]) return;

        const volumeChanged = String(currentVolume) !== String(volume);

        currentVolume = volume;
        currentQuantity = 1;
        currentGalleryIndex = 0;
        updateOrderState();

        if (volumeChanged) {
            trackCurrentProductView();
        }
    }

    function renderVolumeButtons(product) {
        modalVolumes.innerHTML = "";

        modalVolumes.style.display =
            product.hideVolumeSelector
                ? "none"
                : "";

        if (product.hideVolumeSelector) {
            return;
        }

        Object.keys(product.volumes)
            .sort(function (a, b) {
                return Number(a) - Number(b);
            })
            .forEach(function (volume) {
                const button = document.createElement("button");

                button.type = "button";
                button.dataset.volume = volume;
                button.textContent =
                    product.volumes[volume].buttonLabel ||
                    volume + " ML";

                button.addEventListener("click", function () {
                    selectVolume(volume);
                });

                modalVolumes.appendChild(button);
            });
    }

    function renderModalNotes(product) {
        const notes = [
            product.pyramid.top,
            product.pyramid.heart,
            product.pyramid.base
        ]
            .flatMap(function (value) {
                return String(value || "")
                    .split(/\s*[|,;•·∙\/\n\r–—]+\s*/u)
                    .map(function (note) {
                        return note.trim();
                    })
                    .filter(Boolean);
            });

        modalTopNotes.innerHTML = "";

        notes.forEach(function (note, index) {
            if (index > 0) {
                const separator = document.createElement("span");
                separator.className = "product-modal-note-separator";
                separator.setAttribute("aria-hidden", "true");

                modalTopNotes.appendChild(separator);
            }

            const noteElement = document.createElement("span");
            noteElement.className = "product-modal-note";
            noteElement.textContent = note;

            modalTopNotes.appendChild(noteElement);
        });

        modalHeartNotes.textContent = "";
        modalBaseNotes.textContent = "";
    }

    function openModal(productType, productKey, initialVolume, card) {
        const baseProduct =
            getModalProduct(
                productType,
                productKey
            );

        const product =
            getStaticCatalogModalProduct(
                baseProduct,
                productType,
                initialVolume,
                card
            );

        if (!product) return;

        currentProduct = product;
        currentProductType = productType;
        currentProductKey = productKey;
        currentVolume = product.volumes[initialVolume]
            ? initialVolume
            : Object.keys(product.volumes)[0];
        currentQuantity = 1;
        currentGalleryIndex = 0;
        lastFocusedCard = card;

        modalType.textContent =
            formatMonalText(product.typeLabel);

        modalName.textContent =
            formatMonalText(product.name);

        const showAromaDetails =
            product.hasAroma !== false;

        if (modalPyramid) {
            modalPyramid.hidden =
                !showAromaDetails;
        }

        if (modalRatings) {
            modalRatings.hidden =
                !showAromaDetails;
        }

        if (showAromaDetails) {
            renderModalNotes(product);

            modalLongevity.textContent =
                makeRating(
                    product.longevity
                );

            modalIntensity.textContent =
                makeRating(
                    product.intensity
                );
        } else {
            modalTopNotes.textContent = "";
            modalHeartNotes.textContent = "";
            modalBaseNotes.textContent = "";
        }

        modalDescription.textContent =
            formatMonalText(
                product.description
            );

        renderVolumeButtons(product);
        updateOrderState();

        modal.hidden = false;
        document.body.classList.add("catalog-modal-open");
        modalDialog.scrollTop = 0;
        closeButton.focus();

        trackCurrentProductView();
    }

    function closeModal() {
        modal.hidden = true;
        document.body.classList.remove("catalog-modal-open");

        if (lastFocusedCard) {
            lastFocusedCard.focus();
        }
    }

    document.querySelectorAll(
        '.catalog-card[id^="parfum-"], .catalog-card[id^="diffuser-"], .catalog-card[id^="refill-"]'
    ).forEach(function (card) {
        card.setAttribute(
            "aria-haspopup",
            "dialog"
        );
    });


    const catalogRoot =
        document.getElementById(
            "catalog"
        );


    catalogRoot?.addEventListener(
        "click",
        function (event) {
            const card =
                event.target.closest(
                    ".catalog-card"
                );

            if (
                !card ||
                !catalogRoot.contains(card)
            ) {
                return;
            }

            let productType = "";
            let productKey = "";
            let initialVolume = "";

            if (
                card.dataset
                    .siteCatalogProduct === "1"
            ) {
                productType = "site";

                productKey =
                    card.dataset
                        .siteProductKey ||
                    "";

                initialVolume =
                    card.dataset
                        .siteVolume ||
                    "";

            } else {
                const parfumMatch =
                    card.id.match(
                        /^parfum-(.+)-(15|100)$/
                    );

                const diffuserMatch =
                    card.id.match(
                        /^diffuser-(.+)$/
                    );

                const refillMatch =
                    card.id.match(
                        /^refill-(.+)$/
                    );

                if (parfumMatch) {
                    productType =
                        "parfum";

                    productKey =
                        parfumMatch[1];

                    initialVolume =
                        parfumMatch[2];

                } else if (
                    diffuserMatch
                ) {
                    productType =
                        "diffuser";

                    productKey =
                        diffuserMatch[1];

                    initialVolume =
                        "200";

                } else if (
                    refillMatch
                ) {
                    productType =
                        "refill";

                    productKey =
                        refillMatch[1];

                    initialVolume =
                        "275";
                }
            }

            if (
                !productType ||
                !productKey ||
                !getModalProduct(
                    productType,
                    productKey
                )
            ) {
                return;
            }

            event.preventDefault();

            openModal(
                productType,
                productKey,
                initialVolume,
                card
            );
        }
    );

    modal.querySelectorAll("[data-close-parfum-modal]").forEach(function (element) {
        element.addEventListener("click", closeModal);
    });

    minusButton.addEventListener("click", function () {
        currentQuantity = Math.max(1, currentQuantity - 1);
        updateOrderState();
    });

    plusButton.addEventListener("click", function () {
        currentQuantity = Math.min(99, currentQuantity + 1);
        updateOrderState();
    });

    buyButton.addEventListener("click", function () {
        if (
            !currentProduct ||
            !currentVolume ||
            buyButton.disabled ||
            typeof window.addToCart !== "function"
        ) {
            return;
        }

        const selectedVariant =
            currentProduct.volumes[
                currentVolume
            ];

        for (let index = 0; index < currentQuantity; index += 1) {
            window.addToCart(
                selectedVariant.cartName,
                selectedVariant.price,
                selectedVariant.cartLabel || currentProduct.cartLabel,
                null,
                {
                    image:
                        currentGalleryImages[0] ||
                        selectedVariant.image ||
                        "",
                    product_id: selectedVariant.productId || undefined,
                    product_key: selectedVariant.productKey || undefined,
                    category_slug: selectedVariant.categorySlug || undefined
                }
            );
        }

        closeModal();
    });
    
    galleryPrevButton.addEventListener("click", showPreviousGalleryImage);
    galleryNextButton.addEventListener("click", showNextGalleryImage);

    modalImage.addEventListener("touchstart", function (event) {
        touchStartX = event.touches[0].clientX;
    }, { passive: true });

    modalImage.addEventListener("touchend", function (event) {
        const touchEndX = event.changedTouches[0].clientX;
        const difference = touchStartX - touchEndX;

        if (Math.abs(difference) < 40) return;

        if (difference > 0) {
            showNextGalleryImage();
        } else {
            showPreviousGalleryImage();
        }
    }, { passive: true });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !modal.hidden) {
            closeModal();
        }
    });
})();

const DISCOVERY_MODAL_ORDER = [
    "vesper",
    "nocturne",
    "rosalya",
    "drift",
    "stone-salt",
    "freedom",
    "crown-of-olive",
    "shadow-of-fig",
    "golden-rum",
    "green-haven"
];

const DISCOVERY_MODAL_SUBTITLES = {
    "vesper": "Вечірня зоря",
    "nocturne": "Полотно ночі",
    "rosalya": "Розалія",
    "drift": "Дрифтинг",
    "stone-salt": "Камінь і сіль",
    "freedom": "Свобода",
    "crown-of-olive": "Крона оливи",
    "shadow-of-fig": "Тінь смоковниці",
    "golden-rum": "Золотий ром",
    "green-haven": "Зелена гавань"
};

(function initDiscoverySetModal() {
    const modal = document.getElementById("discovery-modal");
    const modalCard = document.getElementById("discovery-set-card");
    const modalDialog = modal?.querySelector(".discovery-modal-dialog");
    const productsContainer = document.getElementById("discovery-modal-products");
    const closeButton = modal?.querySelector(".discovery-modal-close");

    if (!modal || !modalCard || !modalDialog || !productsContainer || !closeButton) return;

    let discoverySet = [];
    let lastFocusedCard = null;

    function makeRating(value) {
        return Array.from({ length: 5 }, function (_, index) {
            return index < value ? "●" : "○";
        }).join(" ");
    }

    function createProductRow(productKey) {
        const product = PARFUM_MODAL_PRODUCTS[productKey];
        const images = discoveryGalleries[productKey] || [];

        if (!product || !images.length) return "";

        return `
            <article class="product-row discovery-row" data-discovery-product="${productKey}">
                <div class="product-media">
                    <div class="discovery-gallery" data-gallery="${productKey}">
                        <button class="gallery-prev" type="button" aria-label="Попереднє фото">‹</button>
                        <img
                            src="${images[0]}"
                            alt="Мініатюра парфумів для дому Monal ${product.name}"
                            class="product-diffuser"
                        >
                        <button class="gallery-next" type="button" aria-label="Наступне фото">›</button>
                    </div>

                    <div class="product-modal-ratings" aria-label="Властивості аромату">
                        <div class="product-modal-rating-row">
                            <span>Стійкість</span>
                            <span>${makeRating(product.longevity)}</span>
                        </div>
                        <div class="product-modal-rating-row">
                            <span>Інтенсивність</span>
                            <span>${makeRating(product.intensity)}</span>
                        </div>
                    </div>
                </div>

                <div class="product-text">
                    <div class="discovery-modal-product-type">ПАРФУМИ ДЛЯ ІНТЕР’ЄРУ · 3 ML</div>
                    <h3 class="product-title">${product.name}</h3>
                    <div class="product-subtitle">${formatMonalText(DISCOVERY_MODAL_SUBTITLES[productKey])}</div>

                    <div class="product-modal-pyramid" aria-label="Піраміда аромату">
                        <p><span>ВЕРХНІ НОТИ:</span> <strong>${formatMonalText(product.pyramid.top)}</strong></p>
                        <p><span>СЕРЦЕ:</span> <strong>${formatMonalText(product.pyramid.heart)}</strong></p>
                        <p><span>БАЗА:</span> <strong>${formatMonalText(product.pyramid.base)}</strong></p>
                    </div>

                    <p class="product-modal-description">${formatMonalText(product.description)}</p>

                    <button class="add-to-set" type="button">Додати в сет</button>
                </div>
            </article>
        `;
    }

    function renderProducts() {
        productsContainer.innerHTML = DISCOVERY_MODAL_ORDER
            .map(createProductRow)
            .join("");
    }

    function renderDiscoverySet() {
        const selectedCount = discoverySet.length;
        const remainingCount = Math.max(0, 4 - selectedCount);

        const remainingText =
            remainingCount === 1
                ? "1 аромат"
                : `${remainingCount} аромати`;

        modal.querySelectorAll(".discovery-box").forEach(function (box) {
            const title = box.querySelector(".discovery-title");
            const list = box.querySelector(".discovery-items");
            const hint = box.querySelector(".discovery-hint");
            const buyButton = box.querySelector(".buy-discovery-btn");

            title.innerHTML = `
                <span>ВАШ DISCOVERY SET</span>
                <strong>${selectedCount} / 4</strong>
            `;

            list.innerHTML = "";

            discoverySet.forEach(function (name, index) {
                const item = document.createElement("li");
                const number = document.createElement("span");
                const itemName = document.createElement("span");
                const removeButton = document.createElement("button");

                item.className =
                    "discovery-item discovery-slot";

                number.className =
                    "discovery-slot-number";

                itemName.className =
                    "discovery-slot-name";

                number.textContent =
                    `${index + 1}.`;

                itemName.textContent =
                    name;

                removeButton.className =
                    "remove-item";

                removeButton.type =
                    "button";

                removeButton.dataset.index =
                    String(index);

                removeButton.setAttribute(
                    "aria-label",
                    `Видалити ${name} із сету`
                );

                removeButton.textContent =
                    "✕";

                item.append(
                    number,
                    itemName,
                    removeButton
                );

                list.appendChild(item);
            });

            for (
                let index = selectedCount;
                index < 4;
                index += 1
            ) {
                const item =
                    document.createElement("li");

                const number =
                    document.createElement("span");

                const placeholder =
                    document.createElement("span");

                item.className =
                    "discovery-slot discovery-slot-empty";

                number.className =
                    "discovery-slot-number";

                placeholder.className =
                    "discovery-slot-placeholder";

                number.textContent =
                    `${index + 1}.`;

                placeholder.textContent =
                    "ОБЕРІТЬ АРОМАТ";

                item.append(
                    number,
                    placeholder
                );

                list.appendChild(item);
            }

            if (selectedCount < 4) {
                hint.textContent =
                    `Оберіть ще ${remainingText}`;

                buyButton.textContent =
                    `Оберіть ще ${remainingText}`;

                buyButton.disabled = true;
            } else {
                hint.textContent =
                    "✓ НАБІР ГОТОВИЙ";

                buyButton.textContent =
                    "Додати Discovery Set у кошик";

                buyButton.disabled = false;
            }
        });

        modal
            .querySelectorAll(".add-to-set")
            .forEach(function (button) {
                const isFull =
                    selectedCount >= 4;

                button.disabled =
                    isFull;

                button.textContent =
                    isFull
                        ? "Сет уже заповнений"
                        : "Додати в сет";
            });
    }

    function openModal(event) {
        event.preventDefault();
        lastFocusedCard = modalCard;
        modal.hidden = false;
        document.body.classList.add("catalog-modal-open");
        productsContainer.scrollTop = 0;
        closeButton.focus();

        void trackMonalCatalogView({
            name: "Discovery set (4 × 3 ml)",
            price: 395,
            product_id: 33,
            category_slug: "discovery"
        });
    }

    function closeModal() {
        modal.hidden = true;
        document.body.classList.remove("catalog-modal-open");

        if (lastFocusedCard) {
            lastFocusedCard.focus();
        }
    }

    renderProducts();

    if (typeof initGalleries === "function") {
        initGalleries(".discovery-modal .discovery-gallery", discoveryGalleries);
    }

    if (typeof initSwipe === "function") {
        initSwipe(".discovery-modal .discovery-gallery", discoveryGalleries);
    }

    renderDiscoverySet();

    modalCard.setAttribute("aria-haspopup", "dialog");
    modalCard.setAttribute("aria-controls", "discovery-modal");
    modalCard.addEventListener("click", openModal);

    modal.querySelectorAll("[data-close-discovery-modal]").forEach(function (element) {
        element.addEventListener("click", closeModal);
    });

    modal.addEventListener("click", function (event) {
        const addButton = event.target.closest(".add-to-set");
        const removeButton = event.target.closest(".remove-item");
        const buyButton = event.target.closest(".buy-discovery-btn");

        if (addButton) {
            const productRow = addButton.closest(".discovery-row");
            const productKey = productRow?.dataset.discoveryProduct;
            const product = PARFUM_MODAL_PRODUCTS[productKey];

            if (!product) return;

            if (discoverySet.length >= 4) {
                return;
            }

            discoverySet.push(product.name);
            renderDiscoverySet();
            return;
        }

        if (removeButton) {
            const index = Number(removeButton.dataset.index);

            if (Number.isNaN(index)) return;

            discoverySet.splice(index, 1);
            renderDiscoverySet();
            return;
        }

        if (buyButton && !buyButton.disabled) {
            const setsCount = discoverySet.length / 4;

            if (setsCount <= 0 || typeof window.addToCart !== "function") return;

            for (let index = 0; index < setsCount; index += 1) {
                window.addToCart("Discovery set (4 × 3 ml)", 395);
            }

            localStorage.setItem("discoverySetItems", JSON.stringify(discoverySet));
            discoverySet = [];
            renderDiscoverySet();
        }
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !modal.hidden) {
            closeModal();
        }
    });
})();

(function initCertificateModal() {
    const modal = document.getElementById("certificate-modal");
    const modalCard = document.getElementById("certificate-card");
    const modalDialog = modal?.querySelector(".product-modal-dialog");
    const closeButton = modal?.querySelector(".product-modal-close");

    const recipientModal = document.getElementById("certificate-recipient-modal");
    const recipientDialog = recipientModal?.querySelector(".certificate-recipient-dialog");
    const recipientCloseButton = recipientModal?.querySelector(".certificate-recipient-close");

    const typeButtons = modal?.querySelectorAll("[data-certificate-type]");
    const nominalButtons = modal?.querySelectorAll("[data-certificate-nominal]");

    const priceElement = document.getElementById("certificate-modal-price");
    const buyButton = document.getElementById("certificate-modal-buy");

    const recipientStep = document.getElementById("certificate-recipient-step");
    const recipientSelfButton = document.getElementById("certificate-recipient-self");
    const recipientGiftButton = document.getElementById("certificate-recipient-gift");

    const giftForm = document.getElementById("certificate-gift-form");
    const giftBackButton = document.getElementById("certificate-gift-back");
    const giftSubmitButton = document.getElementById("certificate-gift-submit");

    const recipientNameInput = document.getElementById("certificate-recipient-name");
    const recipientPhoneInput = document.getElementById("certificate-recipient-phone");
    const recipientTelegramInput = document.getElementById("certificate-recipient-telegram");
    const recipientEmailInput = document.getElementById("certificate-recipient-email");
    const greetingTextInput = document.getElementById("certificate-greeting-text");
    const greetingDateInput = document.getElementById("certificate-greeting-date");

    const phoneField = document.getElementById("certificate-phone-field");
    const telegramField = document.getElementById("certificate-telegram-field");
    const dateField = document.getElementById("certificate-date-field");

    if (
        !modal ||
        !modalCard ||
        !modalDialog ||
        !closeButton ||
        !recipientModal ||
        !recipientDialog ||
        !recipientCloseButton ||
        !typeButtons?.length ||
        !nominalButtons?.length ||
        !priceElement ||
        !buyButton ||
        !recipientStep ||
        !recipientSelfButton ||
        !recipientGiftButton ||
        !giftForm ||
        !giftBackButton ||
        !giftSubmitButton ||
        !recipientNameInput ||
        !recipientPhoneInput ||
        !recipientTelegramInput ||
        !recipientEmailInput ||
        !greetingTextInput ||
        !greetingDateInput ||
        !phoneField ||
        !telegramField ||
        !dateField
    ) return;

    let selectedCertificateType = null;
    let selectedNominal = null;

    /* ===================== CERTIFICATE GALLERY ===================== */

    const certificateGallery = modal.querySelector(".certificate-modal-gallery");
    const certificateImage = certificateGallery?.querySelector("img");
    const certificatePrev = certificateGallery?.querySelector(".product-modal-gallery-prev");
    const certificateNext = certificateGallery?.querySelector(".product-modal-gallery-next");

    const certificateImages = [
        "images/3500.webp",
        "images/2500.webp",
        "images/5000.webp",
        "images/1000.webp",
        "images/короб.webp",
        "images/короб2.webp"
    ];

    const certificateNominalImages = {
        1000: "images/1000.webp",
        2500: "images/2500.webp",
        3500: "images/3500.webp",
        5000: "images/5000.webp"
    };

    let certificateImageIndex = 0;
    let certificateTouchStartX = 0;

    function showCertificateImage(index) {
        if (!certificateImage) return;

        certificateImageIndex =
            (index + certificateImages.length) % certificateImages.length;

        certificateImage.src = certificateImages[certificateImageIndex];
    }

    certificatePrev?.addEventListener("click", function () {
        showCertificateImage(certificateImageIndex - 1);
    });

    certificateNext?.addEventListener("click", function () {
        showCertificateImage(certificateImageIndex + 1);
    });

    certificateGallery?.addEventListener("touchstart", function (event) {
        certificateTouchStartX = event.touches[0].clientX;
    }, { passive: true });

    certificateGallery?.addEventListener("touchend", function (event) {
        const touchEndX = event.changedTouches[0].clientX;
        const difference = certificateTouchStartX - touchEndX;

        if (Math.abs(difference) < 40) return;

        if (difference > 0) {
            showCertificateImage(certificateImageIndex + 1);
        } else {
            showCertificateImage(certificateImageIndex - 1);
        }
    }, { passive: true });

    function formatPrice(value) {
        return new Intl.NumberFormat("uk-UA").format(value) + " ₴";
    }

    function clearGiftFields() {
        recipientNameInput.value = "";
        recipientPhoneInput.value = "";
        recipientTelegramInput.value = "";
        recipientEmailInput.value = "";
        greetingTextInput.value = "";
        greetingDateInput.value = "";
    }

    function updateGiftFieldsByType() {
        const isPhysical = selectedCertificateType === "фізичний";

        recipientPhoneInput.disabled = isPhysical;
        recipientTelegramInput.disabled = isPhysical;
        greetingDateInput.disabled = isPhysical;

        phoneField.classList.toggle(
            "certificate-field-disabled",
            isPhysical
        );

        telegramField.classList.toggle(
            "certificate-field-disabled",
            isPhysical
        );

        dateField.classList.toggle(
            "certificate-field-disabled",
            isPhysical
        );

        if (isPhysical) {
            recipientPhoneInput.value = "";
            recipientTelegramInput.value = "";
            greetingDateInput.value = "";
        }
    }

    function resetRecipientModal() {
        recipientStep.hidden = false;
        giftForm.hidden = true;

        recipientSelfButton.classList.remove("active");
        recipientGiftButton.classList.remove("active");

        recipientSelfButton.setAttribute("aria-pressed", "false");
        recipientGiftButton.setAttribute("aria-pressed", "false");

        clearGiftFields();
        updateGiftFieldsByType();
    }

    function updateCertificateState() {
        priceElement.textContent = selectedNominal
            ? formatPrice(selectedNominal)
            : "—";

        buyButton.disabled = !(
            selectedCertificateType &&
            selectedNominal
        );
    }

    function resetCertificateState() {
        selectedCertificateType = null;
        selectedNominal = null;

        typeButtons.forEach(function (button) {
            button.classList.remove("active");
            button.setAttribute("aria-pressed", "false");
        });

        nominalButtons.forEach(function (button) {
            button.classList.remove("active");
            button.setAttribute("aria-pressed", "false");
        });

        resetRecipientModal();
        updateCertificateState();
    }

    function openRecipientModal() {
        if (
            !selectedCertificateType ||
            !selectedNominal
        ) {
            return;
        }

        resetRecipientModal();

        recipientModal.hidden = false;

        recipientDialog.scrollTop = 0;

        requestAnimationFrame(function () {
            recipientSelfButton.focus();
        });
    }

    function closeRecipientModal() {
        recipientModal.hidden = true;

        recipientStep.hidden = false;
        giftForm.hidden = true;

        if (!modal.hidden) {
            buyButton.focus();
        }
    }

    function addCertificateToCart(extraData = {}) {
        if (
            !selectedCertificateType ||
            !selectedNominal ||
            typeof window.addToCart !== "function"
        ) {
            return;
        }

        window.addToCart(
            "Подарунковий сертифікат Monal",
            selectedNominal,
            "Сертифікат",
            `Номінал: ${selectedNominal} грн`,
            {
                certificateType: selectedCertificateType,
                ...extraData
            }
        );

        recipientModal.hidden = true;
        closeModal();
    }

    function openModal() {
        resetCertificateState();
        showCertificateImage(0);

        recipientModal.hidden = true;
        modal.hidden = false;

        document.body.classList.add("catalog-modal-open");

        modalDialog.scrollTop = 0;
        closeButton.focus();
    }

    function closeModal() {
        recipientModal.hidden = true;
        modal.hidden = true;

        document.body.classList.remove("catalog-modal-open");

        resetRecipientModal();
        modalCard.focus();
    }

    modalCard.setAttribute("aria-haspopup", "dialog");
    modalCard.setAttribute("aria-controls", "certificate-modal");

    modalCard.addEventListener("click", function (event) {
        event.preventDefault();
        openModal();
    });

    typeButtons.forEach(function (button) {
        button.setAttribute("aria-pressed", "false");

        button.addEventListener("click", function () {
            selectedCertificateType =
                button.dataset.certificateType;

            typeButtons.forEach(function (item) {
                const isActive = item === button;

                item.classList.toggle(
                    "active",
                    isActive
                );

                item.setAttribute(
                    "aria-pressed",
                    String(isActive)
                );
            });

            updateCertificateState();
        });
    });

    nominalButtons.forEach(function (button) {
        button.setAttribute("aria-pressed", "false");

        button.addEventListener("click", function () {
            selectedNominal = Number(
                button.dataset.certificateNominal
            );

            const nominalImage =
                certificateNominalImages[
                    selectedNominal
                ];

            const nominalImageIndex =
                certificateImages.indexOf(
                    nominalImage
                );

            if (
                nominalImageIndex >= 0
            ) {
                showCertificateImage(
                    nominalImageIndex
                );
            }

            nominalButtons.forEach(function (item) {
                const isActive = item === button;

                item.classList.toggle(
                    "active",
                    isActive
                );

                item.setAttribute(
                    "aria-pressed",
                    String(isActive)
                );
            });

            updateCertificateState();
        });
    });

    function handleCertificateBuy(event) {
        event.preventDefault();
        event.stopPropagation();

        openRecipientModal();
    }

    buyButton.addEventListener(
        "click",
        handleCertificateBuy
    );

    buyButton.addEventListener(
        "touchend",
        handleCertificateBuy,
        { passive: false }
    );

    recipientSelfButton.setAttribute(
        "aria-pressed",
        "false"
    );

    recipientGiftButton.setAttribute(
        "aria-pressed",
        "false"
    );

    recipientSelfButton.addEventListener(
        "click",
        function () {
            addCertificateToCart({
                giftMode: "self"
            });
        }
    );

    recipientGiftButton.addEventListener(
        "click",
        function () {
            recipientGiftButton.classList.add("active");

            recipientGiftButton.setAttribute(
                "aria-pressed",
                "true"
            );

            recipientStep.hidden = true;
            giftForm.hidden = false;

            updateGiftFieldsByType();

            recipientDialog.scrollTop = 0;

            requestAnimationFrame(function () {
                recipientNameInput.focus();
            });
        }
    );

    giftBackButton.addEventListener(
        "click",
        function () {
            giftForm.hidden = true;
            recipientStep.hidden = false;

            recipientGiftButton.classList.remove("active");

            recipientGiftButton.setAttribute(
                "aria-pressed",
                "false"
            );

            recipientGiftButton.focus();
        }
    );

    giftSubmitButton.addEventListener(
        "click",
        function () {
            addCertificateToCart({
                giftMode: "gift",

                recipientName:
                    recipientNameInput.value.trim(),

                recipientPhone:
                    recipientPhoneInput.disabled
                        ? ""
                        : recipientPhoneInput.value.trim(),

                recipientTelegram:
                    recipientTelegramInput.disabled
                        ? ""
                        : recipientTelegramInput.value.trim(),

                recipientEmail:
                    recipientEmailInput.value.trim(),

                greetingText:
                    greetingTextInput.value.trim(),

                greetingDate:
                    greetingDateInput.disabled
                        ? ""
                        : greetingDateInput.value
            });
        }
    );

    modal.querySelectorAll(
        "[data-close-certificate-modal]"
    ).forEach(function (element) {
        element.addEventListener(
            "click",
            closeModal
        );
    });

    recipientModal.querySelectorAll(
        "[data-close-certificate-recipient-modal]"
    ).forEach(function (element) {
        element.addEventListener(
            "click",
            closeRecipientModal
        );
    });

    document.addEventListener(
        "keydown",
        function (event) {
            if (event.key !== "Escape") {
                return;
            }

            if (!recipientModal.hidden) {
                closeRecipientModal();
                return;
            }

            if (!modal.hidden) {
                closeModal();
            }
        }
    );
})();

(function initTenMiniModal() {
    const modal = document.getElementById("ten-mini-modal");
    const modalCard = document.getElementById("ten-mini-card");

    if (!modal || !modalCard) return;

    const modalDialog = modal.querySelector(".product-modal-dialog");
    const closeButton = modal.querySelector(".product-modal-close");
    const modalImage = document.getElementById("ten-mini-modal-image");
    const previousButton = document.getElementById("ten-mini-gallery-prev");
    const nextButton = document.getElementById("ten-mini-gallery-next");
    const minusButton = document.getElementById("ten-mini-minus");
    const plusButton = document.getElementById("ten-mini-plus");
    const quantityElement = document.getElementById("ten-mini-quantity");
    const priceElement = document.getElementById("ten-mini-price");
    const buyButton = document.getElementById("ten-mini-buy");

    let unitPrice = 750;

    const defaultImages =
        typeof giftsGalleries !== "undefined" &&
        giftsGalleries["ten-mini"]
            ? giftsGalleries["ten-mini"]
            : ["images/gifts/ten mini_4 (1).png"];

    let images = [...defaultImages];

    const titleElement =
        modal.querySelector("#ten-mini-modal-title strong");

    const descriptionElement =
        modal.querySelector(".ten-mini-modal-copy");

    const originalDescriptionHtml =
        descriptionElement?.innerHTML || "";

    let currentImageIndex = 0;
    let currentQuantity = 1;
    let touchStartX = 0;

    function formatPrice(value) {
        return new Intl.NumberFormat("uk-UA").format(value) + " ₴";
    }

    function updateGallery() {
        modalImage.src = images[currentImageIndex];
        previousButton.hidden = images.length < 2;
        nextButton.hidden = images.length < 2;
    }

    function showPreviousImage() {
        currentImageIndex = (currentImageIndex - 1 + images.length) % images.length;
        updateGallery();
    }

    function showNextImage() {
        currentImageIndex = (currentImageIndex + 1) % images.length;
        updateGallery();
    }

    function updateOrderState() {
        quantityElement.textContent = String(currentQuantity);
        priceElement.textContent = formatPrice(unitPrice * currentQuantity);
    }

    function openModal() {
        const override =
            STATIC_CATALOG_OVERRIDES_BY_CARD_ID["ten-mini-card"];

        unitPrice =
            Number(override?.price || 0) > 0
                ? Number(override.price)
                : 750;

        const overrideImages =
            Array.isArray(override?.images)
                ? override.images
                    .map(image => image.image_url)
                    .filter(Boolean)
                : [];

        images = overrideImages.length
            ? overrideImages
            : [...defaultImages];

        if (titleElement) {
            titleElement.textContent =
                override?.display_name || "TEN MINI";
        }

        if (descriptionElement) {
            const description =
                String(
                    override?.product_description || ""
                ).trim();

            descriptionElement.textContent = description;

            if (!description) {
                descriptionElement.innerHTML =
                    originalDescriptionHtml;
            }
        }

        currentImageIndex = 0;
        currentQuantity = 1;
        updateGallery();
        updateOrderState();
        modal.hidden = false;
        document.body.classList.add("catalog-modal-open");
        modalDialog.scrollTop = 0;
        closeButton.focus();

        void trackMonalCatalogView({
            name: titleElement?.textContent || "TEN MINI",
            price: unitPrice,
            label: "Подарунковий набір",
            product_id: Number(override?.products_catalog_id || 34),
            category_slug: "gift-sets"
        });
    }

    function closeModal() {
        modal.hidden = true;
        document.body.classList.remove("catalog-modal-open");
        modalCard.focus();
    }

    modalCard.setAttribute("aria-haspopup", "dialog");
    modalCard.setAttribute("aria-controls", "ten-mini-modal");

    modalCard.addEventListener("click", function (event) {
        event.preventDefault();
        openModal();
    });

    modal.querySelectorAll("[data-close-ten-mini-modal]").forEach(function (element) {
        element.addEventListener("click", closeModal);
    });

    previousButton.addEventListener("click", showPreviousImage);
    nextButton.addEventListener("click", showNextImage);

    minusButton.addEventListener("click", function () {
        currentQuantity = Math.max(1, currentQuantity - 1);
        updateOrderState();
    });

    plusButton.addEventListener("click", function () {
        currentQuantity = Math.min(99, currentQuantity + 1);
        updateOrderState();
    });

    buyButton.addEventListener("click", function () {
        if (typeof window.addToCart !== "function") return;

        for (let index = 0; index < currentQuantity; index += 1) {
            window.addToCart(
                titleElement?.textContent || "TEN MINI",
                unitPrice,
                "Подарунковий набір",
                null,
                {
                    image:
                        modalCard.querySelector(
                            ".catalog-card-image img"
                        )?.getAttribute("src") || ""
                }
            );
        }

        closeModal();
    });

    modalImage.addEventListener("touchstart", function (event) {
        touchStartX = event.touches[0].clientX;
    }, { passive: true });

    modalImage.addEventListener("touchend", function (event) {
        const difference = touchStartX - event.changedTouches[0].clientX;

        if (Math.abs(difference) < 40) return;

        if (difference > 0) {
            showNextImage();
        } else {
            showPreviousImage();
        }
    }, { passive: true });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !modal.hidden) {
            closeModal();
        }
    });
})();

const SOON_MODAL_PRODUCTS = {
    "candles": {
        name: "АРОМАСВІЧКИ",
        intro: "Колекція ароматичних свічок Monal перебуває на етапі підготовки.",
        copy: [
            "Ми працюємо над запуском колекції, продумуючи кожну деталь — від композицій і звучання до відчуття, яке свічки створюють у просторі.",
            "Детальна інформація про аромати, формати та склад буде додана після старту продажів."
        ]
    },
    "car-sachets": {
        name: "АРОМАСАШЕ ДЛЯ АВТО",
        intro: "Аромати супроводжують не лише дім, а й шлях. Колекція Monal для авто вже у розробці.",
        copy: [
            "Ми працюємо над ароматами, які м’яко наповнюватимуть простір автомобіля, не перевантажуючи й не відволікаючи.",
            "Детальна інформація про аромати, формати та склад буде додана після старту продажів."
        ]
    },
    "wardrobe-sachets": {
        name: "АРОМАСАШЕ ДЛЯ ГАРДЕРОБУ",
        intro: "Колекція аромасаше для гардеробу Monal зараз у підготовці.",
        copy: [
            "Ми працюємо над ароматами, які делікатно супроводжуватимуть ваші речі, створюючи відчуття чистоти, спокою й доглянутості.",
            "Детальна інформація про аромати, формати та склад буде додана після старту продажів."
        ]
    },
    "hand-soap": {
        name: "МИЛО ДЛЯ РУК",
        intro: "Лінійка мила для рук Monal перебуває у розробці.",
        copy: [
            "Ми працюємо над формулами та ароматами, щоб миття рук стало приємною частиною щоденного догляду.",
            "Мило для рук Monal поєднуватиме м’якість, чистоту й стримане ароматичне звучання."
        ]
    },
    "hand-cream": {
        name: "КРЕМ ДЛЯ РУК",
        intro: "Крем для рук Monal зараз у розробці.",
        copy: [
            "Ми працюємо над кремом, який даруватиме відчуття доглянутості, м’якості та спокою.",
            "Аромат і текстура створюються так, щоб доповнювати щоденні ритуали, не перевантажуючи відчуття."
        ]
    },
    "shower-gel": {
        name: "ГЕЛЬ ДЛЯ ДУШУ",
        intro: "Колекція гелів для душу Monal перебуває у розробці.",
        copy: [
            "Ми працюємо над ароматами й текстурами, щоб гель був комфортним у щоденному використанні.",
            "М’яке очищення, аромат і відчуття доглянутості лежать в основі майбутньої колекції."
        ]
    }
};

(function initSoonModal() {
    const modal = document.getElementById("soon-modal");

    if (!modal) return;

    const modalDialog = modal.querySelector(".product-modal-dialog");
    const closeButton = modal.querySelector(".product-modal-close");
    const modalName = document.getElementById("soon-modal-name");
    const modalIntro = document.getElementById("soon-modal-intro");
    const modalCopy = document.getElementById("soon-modal-copy");
    const modalImage = document.getElementById("soon-modal-image");

    let lastFocusedCard = null;

    function openModal(productKey, card) {
        const product = SOON_MODAL_PRODUCTS[productKey];

        if (!product) return;

        lastFocusedCard = card;
        modalName.textContent = product.name;
        modalIntro.textContent = product.intro;
        modalCopy.innerHTML = product.copy.map(function (paragraph) {
            return `<p>${paragraph}</p>`;
        }).join("");
        modalImage.alt = `${product.name} Monal — незабаром`;

        modal.hidden = false;
        document.body.classList.add("catalog-modal-open");
        modalDialog.scrollTop = 0;
        closeButton.focus();
    }

    function closeModal() {
        modal.hidden = true;
        document.body.classList.remove("catalog-modal-open");

        if (lastFocusedCard) {
            lastFocusedCard.focus();
        }
    }

    document.querySelectorAll(".catalog-card--soon[id]").forEach(function (card) {
        if (!SOON_MODAL_PRODUCTS[card.id]) return;

        card.setAttribute("aria-haspopup", "dialog");
        card.setAttribute("aria-controls", "soon-modal");

        card.addEventListener("click", function (event) {
            event.preventDefault();
            openModal(card.id, card);
        });
    });

    modal.querySelectorAll("[data-close-soon-modal]").forEach(function (element) {
        element.addEventListener("click", closeModal);
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !modal.hidden) {
            closeModal();
        }
    });
})();

window.initCatalogQuickBuy =
function initCatalogQuickBuy() {
    const PRODUCT_LIKES_API_URL =
        "https://monal-mono-pay-production.up.railway.app/api/product-likes";

    const cards = document.querySelectorAll(
        "#catalog.catalog-main .catalog-card:not(.catalog-card--soon)"
    );

    if (!cards.length) return;

    const likeButtonsByProductKey = new Map();

    function getProductLikeVisitorId() {
        const storageKey =
            "monal_product_like_visitor_id";

        const visitorIdPattern =
            /^[a-zA-Z0-9_-]{16,64}$/;

        try {
            const savedVisitorId =
                localStorage.getItem(storageKey);

            if (
                savedVisitorId &&
                visitorIdPattern.test(savedVisitorId)
            ) {
                return savedVisitorId;
            }

            const newVisitorId =
                window.crypto?.randomUUID?.() ||
                [
                    Date.now().toString(36),
                    Math.random().toString(36).slice(2),
                    Math.random().toString(36).slice(2)
                ].join("-");

            localStorage.setItem(
                storageKey,
                newVisitorId
            );

            return newVisitorId;

        } catch (error) {
            return [
                Date.now().toString(36),
                Math.random().toString(36).slice(2),
                Math.random().toString(36).slice(2)
            ].join("-");
        }
    }

    function getProductLikeData(card) {
        const categorySlug =
            card.closest(".catalog-section")?.id || "";

        const productName =
            card.querySelector("h3")?.textContent.trim() ||
            card.id;

        return {
            productKey: card.id,
            productName,
            categorySlug
        };
    }

    function setLikeButtonState(
        button,
        liked
    ) {
        button.classList.toggle(
            "is-liked",
            liked
        );

        button.setAttribute(
            "aria-pressed",
            String(liked)
        );

        button.setAttribute(
            "aria-label",
            liked
                ? `Прибрати вподобання: ${button.dataset.productName}`
                : `Подобається: ${button.dataset.productName}`
        );
    }

    async function loadLikedProducts(
        visitorId
    ) {
        try {
            const response = await fetch(
                `${PRODUCT_LIKES_API_URL}?visitorId=${encodeURIComponent(visitorId)}`
            );

            const data = await response.json();

            if (!response.ok || !data.ok) {
                throw new Error(
                    data.error || "Не вдалося отримати лайки"
                );
            }

            const likedProductKeys =
                new Set(data.likedProductKeys || []);

            likeButtonsByProductKey.forEach(
                function (button, productKey) {
                    setLikeButtonState(
                        button,
                        likedProductKeys.has(productKey)
                    );
                }
            );

        } catch (error) {
            console.error(
                "LOAD PRODUCT LIKES ERROR:",
                error
            );
        }
    }

    function getDirectCartItem(card) {
        let productType = "";
        let productKey = "";
        let volume = "";

        if (
            card.dataset
                .siteCatalogProduct === "1"
        ) {
            productType = "site";

            productKey =
                card.dataset
                    .siteProductKey ||
                "";

            volume =
                card.dataset
                    .siteVolume ||
                "";

        } else {
            const parfumMatch =
                card.id.match(
                    /^parfum-(.+)-(15|100)$/
                );

            const diffuserMatch =
                card.id.match(
                    /^diffuser-(.+)$/
                );

            const refillMatch =
                card.id.match(
                    /^refill-(.+)$/
                );

            if (parfumMatch) {
                productType =
                    "parfum";

                productKey =
                    parfumMatch[1];

                volume =
                    parfumMatch[2];

            } else if (
                diffuserMatch
            ) {
                productType =
                    "diffuser";

                productKey =
                    diffuserMatch[1];

                volume =
                    "200";

            } else if (
                refillMatch
            ) {
                productType =
                    "refill";

                productKey =
                    refillMatch[1];

                volume =
                    "275";

            } else if (
                card.id ===
                "ten-mini-card"
            ) {
                const tenMiniOverride =
                    STATIC_CATALOG_OVERRIDES_BY_CARD_ID[
                        "ten-mini-card"
                    ];

                return {
                    name:
                        tenMiniOverride?.display_name ||
                        "TEN MINI",

                    price:
                        Number(
                            tenMiniOverride?.price || 0
                        ) || 750,

                    label:
                        "Подарунковий набір"
                };

            } else {
                return null;
            }
        }

        const product =
            getModalProduct(
                productType,
                productKey
            );

        const variant =
            product?.volumes?.[
                volume
            ];

        if (
            !product ||
            !variant
        ) {
            return null;
        }

        const staticOverride =
            STATIC_CATALOG_OVERRIDES_BY_CARD_ID[
                card.id
            ] || null;

        const overrideName =
            String(
                staticOverride
                    ?.display_name ||
                ""
            ).trim();

        const overridePrice =
            Number(
                staticOverride?.price ||
                0
            );

        let cartName =
            variant.cartName;

        if (overrideName) {
            if (
                productType === "parfum" &&
                String(volume) !== "100"
            ) {
                cartName =
                    `${overrideName} ${volume} ml`;
            } else {
                cartName =
                    overrideName;
            }
        }

        return {
            name:
                cartName,

            price:
                overridePrice > 0
                    ? overridePrice
                    : variant.price,

            label:
                variant.cartLabel ||
                product.cartLabel,

            product_id:
                Number(variant.productId || 0) || undefined,

            product_key:
                variant.productKey || undefined,

            category_slug:
                variant.categorySlug || undefined
        };
    }

    const visitorId =
        getProductLikeVisitorId();

    cards.forEach(function (card) {
        if (
            card.dataset
                .catalogHidden === "1" ||
            card.closest(
                ".catalog-card-wrap"
            )
        ) {
            return;
        }

        const directCartItem =
            getDirectCartItem(card);

        const requiresSelection =
            card.id === "discovery-set-card" ||
            card.id === "certificate-card";

        if (!directCartItem && !requiresSelection) {
            return;
        }

        const likeData =
            getProductLikeData(card);

        const wrapper =
            document.createElement("div");

        const likeButton =
            document.createElement("button");

        const buyButton =
            document.createElement("button");

        wrapper.className =
            "catalog-card-wrap";

        likeButton.className =
            "catalog-like-button";

        likeButton.type = "button";
        likeButton.dataset.productKey =
            likeData.productKey;
        likeButton.dataset.productName =
            likeData.productName;
        likeButton.dataset.categorySlug =
            likeData.categorySlug;

        setLikeButtonState(
            likeButton,
            false
        );

        buyButton.className =
            "catalog-quick-buy";

        buyButton.type = "button";
        buyButton.textContent = "КУПИТИ";

        const isOutOfStock =
            card.dataset
                .inStock === "0";

        if (isOutOfStock) {
            buyButton.disabled = true;

            buyButton.setAttribute(
                "aria-label",
                "Нема в наявності"
            );

            buyButton.title =
                "Нема в наявності";
        }

        card.parentNode.insertBefore(
            wrapper,
            card
        );

        wrapper.appendChild(card);
        wrapper.appendChild(likeButton);
        wrapper.appendChild(buyButton);

        likeButtonsByProductKey.set(
            likeData.productKey,
            likeButton
        );

        likeButton.addEventListener(
            "click",
            async function (event) {
                event.preventDefault();
                event.stopPropagation();

                if (likeButton.disabled) {
                    return;
                }

                likeButton.disabled = true;

                try {
                    const response = await fetch(
                        `${PRODUCT_LIKES_API_URL}/toggle`,
                        {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify({
                                visitorId,
                                productKey:
                                    likeData.productKey,
                                productName:
                                    likeData.productName,
                                categorySlug:
                                    likeData.categorySlug
                            })
                        }
                    );

                    const data =
                        await response.json();

                    if (!response.ok || !data.ok) {
                        throw new Error(
                            data.error ||
                            "Не вдалося змінити лайк"
                        );
                    }

                    setLikeButtonState(
                        likeButton,
                        data.liked
                    );

                } catch (error) {
                    console.error(
                        "TOGGLE PRODUCT LIKE ERROR:",
                        error
                    );

                } finally {
                    likeButton.disabled = false;
                }
            }
        );

        if (isOutOfStock) {
            return;
        }
        
        if (requiresSelection) {
            buyButton.addEventListener(
                "click",
                function (event) {
                    event.preventDefault();
                    event.stopPropagation();
                    card.click();
                }
            );

            return;
        }

        const productImage =
            card.querySelector(
                ".catalog-card-image img"
            )?.getAttribute("src") || "";

        buyButton.setAttribute(
            "onclick",
            `event.preventDefault(); event.stopPropagation(); addToCart(${JSON.stringify(directCartItem.name)}, ${directCartItem.price}, ${JSON.stringify(directCartItem.label)}, null, ${JSON.stringify({
                image: productImage,
                product_id: directCartItem.product_id,
                product_key: directCartItem.product_key,
                category_slug: directCartItem.category_slug
            })});`
        );
    });

    loadLikedProducts(visitorId);
};

/* Quick Buy запускається після завантаження каталогу та static overrides. */

(function initCatalogScrollControls() {
    const controls = document.querySelector(
        ".catalog-scroll-controls"
    );

    const topButton = document.querySelector(
        ".catalog-scroll-button--top"
    );

    const bottomButton = document.querySelector(
        ".catalog-scroll-button--bottom"
    );

    if (!controls || !topButton || !bottomButton) {
        return;
    }

    let hideTimer = null;

    function scheduleControlsHide() {
        window.clearTimeout(hideTimer);

        hideTimer = window.setTimeout(function () {
            controls.hidden = true;
        }, 3000);
    }

    function updateScrollControls() {
        const scrollTop =
            window.scrollY ||
            document.documentElement.scrollTop;

        const pageHeight =
            document.documentElement.scrollHeight;

        const windowHeight =
            window.innerHeight;

        controls.hidden = false;

        topButton.hidden = scrollTop <= 8;

        bottomButton.hidden =
            scrollTop + windowHeight >= pageHeight - 8;

        scheduleControlsHide();
    }

    topButton.addEventListener("click", function () {
        window.scrollTo({
            top: 0,
            left: 0,
            behavior: "auto"
        });
    });

    bottomButton.addEventListener("click", function () {
        window.scrollTo({
            top: document.documentElement.scrollHeight,
            left: 0,
            behavior: "auto"
        });
    });

    window.addEventListener(
        "scroll",
        updateScrollControls,
        { passive: true }
    );

    window.addEventListener("resize", function () {
        if (!controls.hidden) {
            updateScrollControls();
        }
    });
})();

function escapeCatalogHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function watchSiteCatalogImage(image) {
    if (!image || image.dataset.imageRetryReady === "1") {
        return;
    }

    image.dataset.imageRetryReady = "1";

    const originalUrl = image.getAttribute("src");

    if (!originalUrl) {
        return;
    }

    let attempts = 0;
    const maxAttempts = 12;

    image.addEventListener("load", function () {
        image.style.visibility = "";
    });

    image.addEventListener("error", function () {
        image.style.visibility = "hidden";

        if (attempts >= maxAttempts) {
            console.warn(
                "SITE CATALOG IMAGE UNAVAILABLE:",
                originalUrl
            );
            return;
        }

        attempts += 1;

        window.setTimeout(function () {
            const separator =
                originalUrl.includes("?") ? "&" : "?";

            image.src =
                originalUrl +
                separator +
                "retry=" +
                Date.now();
        }, 5000);
    });

    if (image.complete && image.naturalWidth === 0) {
        image.dispatchEvent(new Event("error"));
    }
}

function getSiteCatalogTypeLabel(
    product
) {
    const labels = {
        parfums:
            "ПАРФУМИ ДЛЯ ІНТЕР’ЄРУ",

        aromadiffusers:
            "АРОМАДИФУЗОР",

        refills:
            "РЕФІЛ",

        discovery:
            "DISCOVERY SET",

        candles:
            "АРОМАСВІЧКА",

        "gift-sets":
            "ПОДАРУНКОВИЙ НАБІР",

        certificates:
            "ПОДАРУНКОВИЙ СЕРТИФІКАТ",

        "car-sachets":
            "АРОМАСАШЕ ДЛЯ АВТО",

        "wardrobe-sachets":
            "АРОМАСАШЕ ДЛЯ ГАРДЕРОБУ",

        "hand-soap":
            "МИЛО ДЛЯ РУК",

        "hand-cream":
            "КРЕМ ДЛЯ РУК",

        "shower-gel":
            "ГЕЛЬ ДЛЯ ДУШУ"
    };

    return (
        labels[
            product.category_slug
        ] ||
        product.category_display_name ||
        "ТОВАР"
    );
}


function getSiteCatalogSectionId(
    product
) {
    if (
        product.category_slug ===
        "parfums"
    ) {
        return (
            `parfums-${Number(
                product.volume_value || 0
            )}`
        );
    }

    return product.category_slug;
}


function ensureSiteCatalogSection(
    product
) {
    const sectionId =
        getSiteCatalogSectionId(
            product
        );

    const existingElement =
        document.getElementById(
            sectionId
        );

    if (
        existingElement?.classList
            .contains(
                "catalog-section"
            )
    ) {
        return existingElement;
    }

    const soonCard =
        existingElement?.classList
            .contains(
                "catalog-card--soon"
            )
            ? existingElement
            : document.getElementById(
                product.category_slug
            );

    const soonSection =
        soonCard?.closest(
            ".catalog-section--soon"
        );

    if (!soonSection) {
        console.warn(
            "SITE CATALOG SECTION NOT FOUND:",
            sectionId
        );

        return null;
    }

    const section =
        document.createElement(
            "section"
        );

    section.className =
        "catalog-section";

    section.id =
        sectionId;

    const titleId =
        `${sectionId}-title`;

    section.setAttribute(
        "aria-labelledby",
        titleId
    );

    section.innerHTML = `
        <h2 id="${escapeCatalogHtml(titleId)}">
            ${escapeCatalogHtml(
                String(
                    product.category_display_name ||
                    product.category_slug
                ).toLocaleUpperCase("uk-UA")
            )}
        </h2>

        <div class="catalog-grid"></div>
    `;

    soonSection.parentNode
        .insertBefore(
            section,
            soonSection
        );

    soonCard.remove();

    if (
        !soonSection.querySelector(
            ".catalog-card--soon"
        )
    ) {
        soonSection.hidden = true;
    }

    return section;
}

function createSiteCatalogModalProduct(product) {
    const typeLabel = getSiteCatalogTypeLabel(product);

    const images = Array.isArray(product.images)
        ? product.images
            .map(image => String(image.image_url || "").trim())
            .filter(Boolean)
        : [];

    const volumeKey = product.volume_value !== null &&
        product.volume_value !== undefined
            ? String(Number(product.volume_value))
            : "1";

    const isGiftSet = product.category_slug === "gift-sets";

    const buttonLabel = product.volume_label || (
        product.volume_unit
            ? `${volumeKey} ${String(product.volume_unit).toLocaleUpperCase("uk-UA")}`
            : isGiftSet ? "" : "1 ШТ"
    );

    const groupKey = String(
        product.product_group_key || product.product_key || ""
    ).trim();

    const notes =
        Array.isArray(product.notes) &&
        product.notes.length
            ? product.notes
            : String(
                product.short_description ||
                ""
            )
                .split(
                    /\s*[|,;•·∙\/\n\r–—]+\s*/u
                )
                .map(note =>
                    note.trim()
                )
                .filter(Boolean);

    let group = SITE_CATALOG_MODAL_GROUPS[groupKey];

    if (!group) {
        const staticTypeByCategory = {
            parfums: "parfum",
            aromadiffusers: "diffuser",
            refills: "refill"
        };

        group = {
            name: product.aroma_display_name || product.display_name,
            typeLabel,
            cartLabel: typeLabel,
            hideVolumeSelector: isGiftSet,
            isInStock: true,
            hasAroma: Boolean(product.aroma_id),
            aromaSlug: product.aroma_slug || "",
            staticType: staticTypeByCategory[product.category_slug] || "",
            pyramid: {
                top: notes.join(" | "),
                heart: "",
                base: ""
            },
            description: product.product_description ||
                product.aroma_description || "",
            longevity: Number(product.longevity || 0),
            intensity: Number(product.intensity || 0),
            galleryImages: images,
            volumes: {}
        };

        SITE_CATALOG_MODAL_GROUPS[groupKey] = group;
    }

    if (!group.pyramid.top && notes.length) {
        group.pyramid.top = notes.join(" | ");
    }

    if (!group.description) {
        group.description = product.product_description ||
            product.aroma_description || "";
    }

    group.volumes[volumeKey] = {
        price: Number(product.price || 0),
        image: images[0] || "",
        galleryImages: images,
        isInStock: product.is_in_stock !== false,
        cartName: buttonLabel && product.volume_value !== null
            ? `${product.display_name} ${buttonLabel}`
            : product.display_name,
        cartLabel: typeLabel,
        buttonLabel,
        productId: Number(product.products_catalog_id || 0),
        productKey: product.product_key,
        categorySlug: product.category_slug
    };

    SITE_CATALOG_MODAL_PRODUCTS[product.product_key] = group;

    return volumeKey;
}

function createSiteCatalogCard(
    product
) {
    const categoryScope = document.body.dataset.catalogCategory;

    if (
        categoryScope &&
        product.category_slug !== categoryScope &&
        !(categoryScope === "parfums" &&
            product.category_slug === "parfum-testers")
    ) {
        return;
    }

    const section =
        ensureSiteCatalogSection(
            product
        );

    if (!section) {
        return;
    }

    const grid =
        section.querySelector(
            ".catalog-grid"
        );

    if (!grid) {
        return;
    }

    if (
        document.querySelector(
            `[data-site-product-id="${Number(
                product.id
            )}"]`
        )
    ) {
        return;
    }

    const volumeKey =
        createSiteCatalogModalProduct(
            product
        );

    const typeLabel =
        getSiteCatalogTypeLabel(
            product
        );

    const mainImage =
        Array.isArray(product.images)
            ? (
                product.images.find(
                    image =>
                        Number(
                            image.is_main || 0
                        ) === 1
                ) ||
                product.images[0]
            )
            : null;

    if (
        !mainImage?.image_url
    ) {
        return;
    }

    const cardTypeText =
        product.badge
            ? [
                product.badge,
                typeLabel,
                product.volume_label
            ]
                .filter(Boolean)
                .join(" · ")
            : [
                typeLabel,
                product.volume_label
            ]
                .filter(Boolean)
                .join(" ");

    const isInStock =
        product.is_in_stock !== false;

    const card =
        document.createElement("a");

    card.className =
        "catalog-card";

    if (!isInStock) {
        card.classList.add(
            "is-out-of-stock"
        );
    }

    card.id =
        `site-product-${Number(
            product.id
        )}`;

    const catalogId = Number(product.products_catalog_id || 0);
    card.href =
        categoryScope &&
        Number.isInteger(catalogId) &&
        catalogId > 0 &&
        !["discovery", "certificates", "gift_packaging"].includes(
            product.category_slug
        )
            ? `products/monal-${catalogId}.html`
            : `catalog.html#site-product-${Number(product.id)}`;

    card.dataset.siteCatalogProduct =
        "1";

    card.dataset.siteProductId =
        String(
            Number(product.id)
        );

    card.dataset.siteProductKey =
        product.product_key;

    card.dataset.siteVolume =
        volumeKey;

    card.dataset.inStock =
        isInStock
            ? "1"
            : "0";

    card.dataset.aromaKey =
        product.aroma_slug || "";

    card.setAttribute(
        "aria-haspopup",
        "dialog"
    );

    card.setAttribute(
        "itemprop",
        "url"
    );

    card.setAttribute(
        "itemscope",
        ""
    );

    card.setAttribute(
        "itemtype",
        "https://schema.org/Product"
    );

    card.innerHTML = `
        <div class="catalog-card-image">
            <img
                src="${escapeCatalogHtml(
                    mainImage.image_url
                )}"
                alt="${escapeCatalogHtml(
                    mainImage.alt_text ||
                    `${typeLabel} Monal ${product.display_name}`
                )}"
                loading="lazy"
                decoding="async"
                itemprop="image"
            >
        </div>

        <div class="catalog-card-copy">
            <p class="catalog-card-type">
                ${escapeCatalogHtml(
                    cardTypeText
                )}
            </p>

            <h3 itemprop="name">
                ${escapeCatalogHtml(
                    product.display_name
                )}
            </h3>

            <div
                class="catalog-card-offer"
                itemprop="offers"
                itemscope
                itemtype="https://schema.org/Offer"
            >
                <meta
                    itemprop="priceCurrency"
                    content="UAH"
                >

                <meta
                    itemprop="price"
                    content="${Number(
                        product.price || 0
                    )}"
                >

                <link
                    itemprop="availability"
                    href="${
                        isInStock
                            ? "https://schema.org/InStock"
                            : "https://schema.org/OutOfStock"
                    }"
                >

                <span>
                    ${new Intl.NumberFormat(
                        "uk-UA"
                    ).format(
                        Number(
                            product.price || 0
                        )
                    )} ₴
                </span>
            </div>

            <meta
                itemprop="description"
                content="${escapeCatalogHtml(
                    product.product_description ||
                    product.aroma_description ||
                    ""
                )}"
            >

            ${
                isInStock
                    ? ""
                    : `
                        <div class="catalog-card-stock-status">
                            НЕМА В НАЯВНОСТІ
                        </div>
                    `
            }

            <meta
                itemprop="brand"
                content="Monal"
            >

            <meta
                itemprop="sku"
                content="${escapeCatalogHtml(
                    product.product_key
                )}"
            >
        </div>
    `;

    grid.appendChild(card);

    watchSiteCatalogImage(
        card.querySelector(".catalog-card-image img")
    );
}

function applyStaticCatalogOverrideToCard(
    override
) {
    const cardId =
        String(
            override?.static_card_id ||
            ""
        ).trim();

    if (!cardId) {
        return;
    }

    STATIC_CATALOG_OVERRIDES_BY_CARD_ID[
        cardId
    ] = override;

    const card =
        document.getElementById(
            cardId
        );

    if (!card) {
        return;
    }

    const visibilityStatus =
        String(
            override.visibility_status ||
            "inherit"
        )
            .trim()
            .toLowerCase();

    const isHidden =
        visibilityStatus === "hidden";

    card.dataset.catalogHidden =
        isHidden
            ? "1"
            : "0";

    card.hidden =
        isHidden;

    if (isHidden) {
        return;
    }

    const isInStock =
        override.is_in_stock !== false;

    card.dataset.inStock =
        isInStock
            ? "1"
            : "0";

    card.classList.toggle(
        "is-out-of-stock",
        !isInStock
    );


    const title =
        card.querySelector(
            "h3"
        );

    const overrideName =
        String(
            override.display_name ||
            ""
        ).trim();

    if (
        title &&
        overrideName
    ) {
        title.textContent =
            overrideName;
    }


    const description =
        card.querySelector(
            '[itemprop="description"]'
        );

    const overrideDescription =
        String(
            override.short_description ||
            ""
        ).trim();

    if (
        description &&
        overrideDescription
    ) {
        description.textContent =
            overrideDescription;
    }


    const price =
        Number(
            override.price || 0
        );

    if (
        Number.isFinite(price) &&
        price > 0
    ) {
        const priceMeta =
            card.querySelector(
                '[itemprop="price"]'
            );

        const priceText =
            card.querySelector(
                ".catalog-card-offer span"
            );

        if (priceMeta) {
            priceMeta.setAttribute(
                "content",
                String(price)
            );
        }

        if (priceText) {
            priceText.textContent =
                `${new Intl.NumberFormat(
                    "uk-UA"
                ).format(price)} ₴`;
        }
    }


    const availability =
        card.querySelector(
            '[itemprop="availability"]'
        );

    if (availability) {
        availability.setAttribute(
            "href",
            isInStock
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock"
        );
    }


    let stockStatus =
        card.querySelector(
            ".catalog-card-stock-status"
        );

    if (!isInStock) {
        if (!stockStatus) {
            stockStatus =
                document.createElement(
                    "div"
                );

            stockStatus.className =
                "catalog-card-stock-status";

            stockStatus.textContent =
                "НЕМА В НАЯВНОСТІ";

            card
                .querySelector(
                    ".catalog-card-copy"
                )
                ?.appendChild(
                    stockStatus
                );
        }
    } else if (stockStatus) {
        stockStatus.remove();
    }


    const typeElement =
        card.querySelector(
            ".catalog-card-type"
        );

    if (typeElement) {
        if (
            !typeElement.dataset
                .staticBaseType
        ) {
            typeElement.dataset
                .staticBaseType =
                typeElement.textContent
                    .trim();
        }

        const badge =
            String(
                override.badge ||
                ""
            ).trim();

        typeElement.textContent =
            badge
                ? `${badge} · ${typeElement.dataset.staticBaseType}`
                : typeElement.dataset
                    .staticBaseType;
    }


    const images =
        Array.isArray(
            override.images
        )
            ? override.images
            : [];

    const mainImage =
        images.find(
            image =>
                Number(
                    image.is_main ||
                    0
                ) === 1
        ) ||
        images[0] ||
        null;

    if (
        mainImage?.image_url
    ) {
        const image =
            card.querySelector(
                ".catalog-card-image img"
            );

        if (image) {
            image.src =
                mainImage.image_url;

            if (
                mainImage.alt_text
            ) {
                image.alt =
                    mainImage.alt_text;
            }
        }
    }
}

async function loadStaticCatalogIndex() {
    try {
        const response = await fetch(
            "https://monal-mono-pay-production.up.railway.app/api/site-catalog/static-index",
            { cache: "no-store" }
        );

        const data = await response.json();

        if (!response.ok || !data.ok || !Array.isArray(data.products)) {
            throw new Error("Не вдалося завантажити static index");
        }

        window.SITE_CATALOG_STATIC_INDEX = data.products;

        const standardCategories = ["parfums", "aromadiffusers", "refills"];

        data.products.forEach(function (product) {
            let cardId = "";

            if (standardCategories.includes(product.category_slug)) {
                cardId = String(product.static_card_id || "").trim();
            } else if (product.category_slug === "parfum-testers") {
                const match = String(product.product_key || "")
                    .match(/^tester_(.+)_3ml$/i);

                if (match) {
                    const aromaKey = match[1].toLowerCase().replace(/_/g, "-");

                    if (PARFUM_MODAL_PRODUCTS[aromaKey]?.volumes?.["3"]) {
                        cardId = `parfum-${aromaKey}-3`;
                    }
                }
            }

            if (!cardId) return;

            applyStaticCatalogOverrideToCard({
                static_card_id: cardId,
                products_catalog_id: product.products_catalog_id,
                product_key: product.product_key,
                category_slug: product.category_slug,
                price: product.price,
                is_in_stock: product.is_in_stock,
                visibility_status: "inherit"
            });
        });

    } catch (error) {
        console.error("LOAD STATIC CATALOG INDEX ERROR:", error);
    }
}

async function loadStaticCatalogOverrides() {
    try {
        const response =
            await fetch(
                "https://monal-mono-pay-production.up.railway.app/api/site-catalog/static-overrides",
                {
                    cache:
                        "no-store"
                }
            );

        const data =
            await response.json();

        if (
            !response.ok ||
            !data.ok
        ) {
            throw new Error(
                data.error ||
                "Не вдалося завантажити static overrides"
            );
        }

        const overrides =
            Array.isArray(
                data.overrides
            )
                ? data.overrides
                : [];

        overrides.forEach(
            applyStaticCatalogOverrideToCard
        );

    } catch (error) {
        console.error(
            "LOAD STATIC CATALOG OVERRIDES ERROR:",
            error
        );
    }
}

window.SITE_CATALOG_READY =
    (async function loadPublishedSiteCatalogProducts() {
        await loadStaticCatalogIndex();
        await loadStaticCatalogOverrides();
        
        try {
            const response =
                await fetch(
                    "https://monal-mono-pay-production.up.railway.app/api/site-catalog/published",
                    {
                        cache:
                            "no-store"
                    }
                );

            const data =
                await response.json();

            if (
                !response.ok ||
                !data.ok
            ) {
                throw new Error(
                    data.error ||
                    "Не вдалося завантажити каталог"
                );
            }

            const products =
                Array.isArray(
                    data.products
                )
                    ? data.products
                    : [];

            if (document.body.dataset.catalogCategory) {
                document.querySelectorAll(
                    "[data-category-staff-fallback]"
                ).forEach(card => card.remove());
            }

            products.forEach(
                createSiteCatalogCard
            );

        } catch (error) {
            console.error(
                "LOAD SITE CATALOG PRODUCTS ERROR:",
                error
            );
        }

        if (
            typeof window
                .initCatalogQuickBuy ===
            "function"
        ) {
            window
                .initCatalogQuickBuy();
        }
    })();


(function restoreCatalogHashAfterDynamicLoad() {
    const hash =
        window.location.hash;

    if (
        !hash ||
        hash === "#catalog"
    ) {
        return;
    }

    const targetId =
        decodeURIComponent(
            hash.slice(1)
        );

    (async function () {
        await (
            window.SITE_CATALOG_READY ||
            Promise.resolve()
        );

        await new Promise(resolve => {
            requestAnimationFrame(() => {
                requestAnimationFrame(resolve);
            });
        });

        const target =
            document.getElementById(
                targetId
            );

        if (!target) {
            return;
        }

        target.scrollIntoView({
            behavior: "auto",
            block: "start"
        });
    })();
})();


(async function initAromaCatalogFilter() {
    await (
        window.SITE_CATALOG_READY ||
        Promise.resolve()
    );

    const params =
        new URLSearchParams(
            window.location.search
        );

    const aromaKey = String(params.get("aroma") || "")
        .trim()
        .toLowerCase();

    if (!aromaKey) return;

    const allowedAromas = new Set([
        "fairytale",
        "golden-rum",
        "stone-salt",
        "drift",
        "freedom",
        "green-haven",
        "nocturne",
        "crown-of-olive",
        "shadow-of-fig",
        "vesper",
        "rosalya",
        "leather-absolute",
        "amber-elite",
        "bois-noir"
    ]);

    Object.values(
        SITE_CATALOG_MODAL_PRODUCTS
    ).forEach(function (product) {
        const dynamicAromaKey =
            String(
                product.aromaSlug || ""
            )
                .trim()
                .toLowerCase();

        if (dynamicAromaKey) {
            allowedAromas.add(
                dynamicAromaKey
            );
        }
    });

    if (
        !allowedAromas.has(
            aromaKey
        )
    ) {
        return;
    }

    const catalog = document.getElementById("catalog");
    const catalogIntro = catalog?.querySelector(".catalog-intro");
    const sections = Array.from(
        catalog?.querySelectorAll(".catalog-section") || []
    );

    if (!catalog || !catalogIntro || !sections.length) return;

    function getCardAromaKey(card) {
        const dynamicAromaKey =
            String(
                card.dataset.aromaKey ||
                ""
            )
                .trim()
                .toLowerCase();

        if (dynamicAromaKey) {
            return dynamicAromaKey;
        }

        const id =
            String(
                card.id || ""
            ).toLowerCase();

        const parfumMatch = id.match(
            /^parfum-(.+)-(15|100)$/
        );

        const diffuserMatch = id.match(
            /^diffuser-(.+)$/
        );

        const refillMatch = id.match(
            /^refill-(.+)$/
        );

        if (parfumMatch) {
            return parfumMatch[1];
        }

        if (diffuserMatch) {
            return diffuserMatch[1];
        }

        if (refillMatch) {
            return refillMatch[1];
        }

        return "";
    }

    const matchedItems = [];

    sections.forEach(function (section) {
        section.querySelectorAll(".catalog-card[id]").forEach(function (card) {
            if (getCardAromaKey(card) !== aromaKey) return;

            const wrapper = card.closest(".catalog-card-wrap");

            matchedItems.push(wrapper || card);
        });
    });

    sections.forEach(function (section) {
        section.style.display = "none";
    });

    const aromaSection = document.createElement("section");
    aromaSection.className = "catalog-section catalog-aroma-section";

    const aromaTitle = document.createElement("h2");
    aromaTitle.textContent = "ТОВАРИ ЛІНІЙКИ";

    const aromaGrid = document.createElement("div");
    aromaGrid.className = "catalog-grid";

    matchedItems.forEach(function (item) {
        aromaGrid.appendChild(item);
    });

    aromaSection.appendChild(aromaTitle);
    aromaSection.appendChild(aromaGrid);

    catalogIntro.insertAdjacentElement(
        "afterend",
        aromaSection
    );

    const staticAroma =
        typeof PARFUM_MODAL_PRODUCTS !==
        "undefined"
            ? PARFUM_MODAL_PRODUCTS[
                aromaKey
            ]
            : null;

    const dynamicAroma =
        Object.values(
            SITE_CATALOG_MODAL_PRODUCTS
        ).find(function (product) {
            return (
                String(
                    product.aromaSlug ||
                    ""
                )
                    .trim()
                    .toLowerCase() ===
                aromaKey
            );
        }) || null;

    const aromaName =
        staticAroma?.name ||
        dynamicAroma?.name ||
        "";

    if (aromaName) {
        const title =
            catalogIntro.querySelector(
                "h1"
            );

        const description =
            catalogIntro.querySelector(
                "p"
            );

        if (title) {
            title.textContent =
                aromaName;
        }

        if (description) {
            description.textContent =
                "Всі товари цієї ароматичної лінійки Monal.";
        }
    }
})();
