let PAYMENT_CONTEXT = null;
let PAY_NOW_AMOUNT = 0;
let CERT_APPLIED_AMOUNT = 0;
let CERT_CODE_USED = null;

let PUBLIC_PROMO_CAMPAIGNS = [];

let CART_PRODUCTS_CATALOG = [];
let CART_PRODUCTS_CATALOG_LOADED = false;

async function loadPublicPromoCampaigns() {
    try {
        await refreshStoredUserAfterOrder();

        if (typeof isVipCustomerForCart === "function" && isVipCustomerForCart()) {
            PUBLIC_PROMO_CAMPAIGNS = [];
            return;
        }

        const res = await fetch(
            "https://monal-mono-pay-production.up.railway.app/api/public-promo-campaigns",
            { cache: "no-store" }
        );

        const data = await res.json();

        PUBLIC_PROMO_CAMPAIGNS =
            data && data.ok && Array.isArray(data.campaigns)
                ? data.campaigns
                : [];
    } catch (err) {
        console.error("LOAD PUBLIC PROMO CAMPAIGNS ERROR:", err);
        PUBLIC_PROMO_CAMPAIGNS = [];
    }
}

function getSelectedOffer() {
    try {
        const user = JSON.parse(localStorage.getItem("monal_user") || "null");
        if (!user || !user.id) return null;
        return JSON.parse(localStorage.getItem("monal_selected_offer_" + user.id)) || null;
    } catch (e) {
        return null;
    }
}

function escapeCartHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function shouldSkipCartPublicPromoForSelectedOffer() {
    const offer = getSelectedOffer();

    if (!offer) {
        return false;
    }

    const type = String(offer.offer_type || "").trim().toLowerCase();

    if (type === "delivery") {
        return false;
    }

    return ["promo", "discount", "gift", "welcome"].includes(type);
}

function isCartPersonalPromoCodeApplied(code) {
    const normalizedCode = String(code || PROMO_CODE || "").trim().toUpperCase();

    if (!normalizedCode) {
        return false;
    }

    return Boolean(getStoredPersonalPromoCodeData(normalizedCode));
}

function shouldSkipCartPublicPromo() {
    return (
        shouldSkipCartPublicPromoForSelectedOffer() ||
        isCartPersonalPromoCodeApplied()
    );
}

function getSelectedPersonalPercentOfferNote(discountAmount) {
    const offer = getSelectedOffer();

    if (
        !offer ||
        String(offer.offer_type || "").trim().toLowerCase() !== "discount" ||
        Number(discountAmount || 0) <= 0
    ) {
        return "";
    }

    const title = String(offer.title || "Персональна пропозиція").trim();
    const percent = Number(offer.discount_percent || 0);

    return percent > 0
        ? `Персональна пропозиція ${title} ${percent}%: −${discountAmount} грн`
        : `Персональна пропозиція ${title}: −${discountAmount} грн`;
}

async function loadCartProductsCatalog() {
    if (CART_PRODUCTS_CATALOG_LOADED) {
        return;
    }

    try {
        const response = await fetch(
            "https://monal-mono-pay-production.up.railway.app/api/products-catalog-public",
            { cache: "no-store" }
        );

        const data = await response.json();

        CART_PRODUCTS_CATALOG =
            data && data.ok && Array.isArray(data.products)
                ? data.products
                : [];

    } catch (err) {
        console.error("LOAD CART PRODUCTS CATALOG ERROR:", err);
        CART_PRODUCTS_CATALOG = [];

    } finally {
        CART_PRODUCTS_CATALOG_LOADED = true;
    }
}

function getCartItemDirectProductId(item) {
    return Number(
        item?.product_id ||
        item?.productId ||
        item?.id ||
        0
    );
}

function getCartCatalogProductCategoryKeys(product) {
    const values = [
        product?.category_slug,
        product?.product_label,
        product?.display_name,
        product?.product_key
    ];

    return [
        ...new Set(
            values.flatMap(value => getCartCategoryAliases(value))
        )
    ];
}

function hasCartProductCategoryMatch(item, product) {
    const itemCategoryKeys = getCartItemCategoryKeys(item)
        .filter(key => key && key !== "all" && key !== "certificates");

    const productCategoryKeys = getCartCatalogProductCategoryKeys(product)
        .filter(key => key && key !== "all" && key !== "certificates");

    if (!itemCategoryKeys.length || !productCategoryKeys.length) {
        return false;
    }

    return itemCategoryKeys.some(key =>
        productCategoryKeys.includes(key)
    );
}

function getCartProductMatchTexts(value) {
    return [
        ...new Set(
            [
                value,
                normalizeCartPersonalOfferText(value)
            ]
                .map(item => normalizeCartPersonalOfferText(item))
                .filter(Boolean)
        )
    ];
}

function isCartProductNameStrongMatch(item, product) {
    const itemTexts = [
        item?.name,
        item?.product_name,
        item?.display_name,
        item?.title,
        item?.product_key,
        item?.productKey,
        item?.key,
        `${item?.label || ""} ${item?.name || ""}`,
        `${item?.name || ""} ${item?.label || ""}`,
        `${item?.category_slug || ""} ${item?.label || ""} ${item?.name || ""}`
    ]
        .flatMap(value => getCartProductMatchTexts(value))
        .filter(Boolean);

    const productTexts = [
        product?.display_name,
        product?.product_key,
        `${product?.product_label || ""} ${product?.display_name || ""}`,
        `${product?.category_slug || ""} ${product?.display_name || ""}`
    ]
        .flatMap(value => getCartProductMatchTexts(value))
        .filter(Boolean);

    if (!itemTexts.length || !productTexts.length) {
        return false;
    }

    return itemTexts.some(itemText =>
        productTexts.some(productText => {
            if (itemText === productText) {
                return true;
            }

            if (itemText.length >= 5 && productText.includes(itemText)) {
                return true;
            }

            if (productText.length >= 5 && itemText.includes(productText)) {
                return true;
            }

            return false;
        })
    );
}

function findCartCatalogProductForItem(item) {
    const directProductId = getCartItemDirectProductId(item);

    if (directProductId > 0) {
        const directProduct = CART_PRODUCTS_CATALOG.find(product =>
            Number(product.id || 0) === directProductId
        );

        if (directProduct) {
            return directProduct;
        }
    }

    if (!Array.isArray(CART_PRODUCTS_CATALOG) || !CART_PRODUCTS_CATALOG.length) {
        return null;
    }

    const itemPrice = Number(item?.price || 0);

    const candidates = CART_PRODUCTS_CATALOG.filter(product => {
        if (!hasCartProductCategoryMatch(item, product)) {
            return false;
        }

        if (!isCartProductNameStrongMatch(item, product)) {
            return false;
        }

        const productPrice = Number(product.price || 0);

        if (itemPrice > 0 && productPrice > 0 && productPrice !== itemPrice) {
            return false;
        }

        return true;
    });

    if (candidates.length === 1) {
        return candidates[0];
    }

    if (candidates.length > 1 && itemPrice > 0) {
        const exactPriceCandidates = candidates.filter(product =>
            Number(product.price || 0) === itemPrice
        );

        if (exactPriceCandidates.length === 1) {
            return exactPriceCandidates[0];
        }
    }

    return null;
}

function getCartItemProductId(item) {
    const directProductId = getCartItemDirectProductId(item);

    if (directProductId > 0) {
        return directProductId;
    }

    const catalogProduct = findCartCatalogProductForItem(item);

    return Number(catalogProduct?.id || 0);
}

function isGiftPackagingItem(item) {
    return (
        String(item?.type || "").trim().toLowerCase() === "gift_packaging" ||
        String(item?.category_slug || "").trim().toLowerCase() === "gift_packaging"
    );
}

function isCartItemEligibleForSelectedGiftOffer(item, offer) {
    if (!offer || String(offer.offer_type || "").toLowerCase() !== "gift") {
        return false;
    }

    if (isCartCertificateItem(item) || isGiftPackagingItem(item)) {
        return false;
    }

    const requiredTarget = String(offer.required_category_slug || "").trim();

    if (!requiredTarget || requiredTarget.toLowerCase() === "all") {
        return true;
    }

    if (requiredTarget.toLowerCase().startsWith("products:")) {
        const requiredProductIds = requiredTarget
            .replace(/^products:/i, "")
            .split(",")
            .map(value => Number(value || 0))
            .filter(id => Number.isInteger(id) && id > 0);

        if (!requiredProductIds.length) {
            return false;
        }

        const itemProductId = getCartItemProductId(item);

        return itemProductId > 0 && requiredProductIds.includes(itemProductId);
    }

    const requiredCategoryKeys = [
        ...new Set(
            requiredTarget
                .split(",")
                .flatMap(value => getCartCategoryAliases(value))
                .filter(key => key && key !== "all" && key !== "certificates")
        )
    ];

    if (!requiredCategoryKeys.length) {
        return false;
    }

    const itemCategoryKeys = getCartItemCategoryKeys(item);

    return requiredCategoryKeys.some(categoryKey =>
        itemCategoryKeys.includes(categoryKey)
    );
}

function isSelectedGiftOfferAvailableInCart(offer, cart) {
    if (!offer || String(offer.offer_type || "").toLowerCase() !== "gift") {
        return false;
    }

    return cart.some(item =>
        isCartItemEligibleForSelectedGiftOffer(item, offer)
    );
}

function getOrderNoteFromSelectedOffer() {
    const offer = getSelectedOffer();
    const cart = JSON.parse(localStorage.getItem("cart") || "[]");

    const publicGiftPromo = getCartPublicGiftPromo(cart);
    const publicGiftNote = publicGiftPromo ? publicGiftPromo.note : "";

    if (!offer || offer.offer_type === "promo") {
        return publicGiftNote;
    }

    const eligibleSum = cart
        .filter(item =>
            !isCartCertificateItem(item) &&
            !isGiftPackagingItem(item)
        )
        .reduce((sum, item) => sum + (Number(item.price) || 0), 0);

    const minOrderAmount = Number(offer.min_order_amount || 0);

    if (minOrderAmount > 0 && eligibleSum < minOrderAmount) {
        return "";
    }

    if (offer.offer_type === "gift" && !isSelectedGiftOfferAvailableInCart(offer, cart)) {
        return "";
    }

    if (
        offer.offer_type !== "gift" &&
        offer.required_category_slug
    ) {
        const offerCategories = getSelectedOfferCategoryKeys(offer);

        if (offerCategories.length) {
            const hasCategoryMatch = cart.some(item => {
                if (isCartCertificateItem(item) || isGiftPackagingItem(item)) {
                    return false;
                }

                const itemCategoryKeys = getCartItemCategoryKeys(item);

                return offerCategories.some(category =>
                    itemCategoryKeys.includes(category)
                );
            });

            if (!hasCategoryMatch) {
                return "";
            }
        }
    }

    if (offer.offer_type === "delivery") {
        return "Безкоштовна доставка";
    }

    if (offer.offer_type === "discount") {
        return "";
    }

    if (offer.offer_type === "gift") {
        const offerText = String(offer.offer_text || "").trim();

        const giftMatch = offerText.match(
            /Подарунок\s*:\s*([\s\S]*?)(?:\.?\s*Умова\s*:|$)/i
        );

        const giftName = giftMatch
            ? String(giftMatch[1] || "").trim()
            : "";

        return giftName
            ? `Подарунок: ${giftName}`
            : offerText || offer.title || "Подарунок до замовлення";
    }

    return offer.title || "Персональна пропозиція";
}

// ===================== PROMO ENGINE =====================

const PROMO = window.PROMO_CONFIG || null;
let PROMO_CODE = (localStorage.getItem("promo_code") || "").trim().toUpperCase();

const PERSONAL_PROMO_CODE_STORAGE_KEY = "monal_personal_promo_code";

function getStoredPersonalPromoCodeData(code = PROMO_CODE) {
    try {
        const data = JSON.parse(
            localStorage.getItem(PERSONAL_PROMO_CODE_STORAGE_KEY) || "null"
        );

        if (!data || !data.promoCode) return null;

        const normalizedCode = String(code || "").trim().toUpperCase();
        const storedCode = String(data.promoCode || "").trim().toUpperCase();

        if (!normalizedCode || normalizedCode !== storedCode) {
            return null;
        }

        const user = JSON.parse(localStorage.getItem("monal_user") || "null");

        if (!user || !user.id) {
            return null;
        }

        if (Number(data.userId || 0) !== Number(user.id || 0)) {
            return null;
        }

        return data;

    } catch (err) {
        return null;
    }
}

function setStoredPersonalPromoCodeData(data) {
    localStorage.setItem(
        PERSONAL_PROMO_CODE_STORAGE_KEY,
        JSON.stringify(data)
    );
}

function clearStoredPersonalPromoCodeData() {
    localStorage.removeItem(PERSONAL_PROMO_CODE_STORAGE_KEY);
}

if (PROMO && Array.isArray(PROMO.promoDetails)) {
    const oldCodes = Array.isArray(PROMO.codes) ? PROMO.codes : [];
    const newCodes = PROMO.promoDetails
        .map(p => String(p.code || "").trim().toUpperCase())
        .filter(Boolean);

    PROMO.codes = [...new Set([...oldCodes, ...newCodes])];
}

function getPromoByCode(code) {
    if (!PROMO || !Array.isArray(PROMO.promoDetails)) return null;

    const normalizedCode = String(code || "").trim().toUpperCase();

    return PROMO.promoDetails.find(p =>
        String(p.code || "").trim().toUpperCase() === normalizedCode
    ) || null;
}

function isPromoWindowActive(promo) {
    if (!PROMO || !PROMO.active) return false;
    if (!promo) return false;

    if (!promo.start || !promo.end) return true;

    const now = new Date();
    const start = new Date(promo.start);
    const end = new Date(promo.end);

    return now >= start && now <= end;
}

function isPromoActive(code = PROMO_CODE) {
    if (!PROMO || !PROMO.active) return false;

    const promoDetailsItem = getPromoByCode(code);
    if (promoDetailsItem) {
        return isPromoWindowActive(promoDetailsItem);
    }

    if (!PROMO.start || !PROMO.end) return true;

    const now = new Date();
    const start = new Date(PROMO.start);
    const end = new Date(PROMO.end);

    return now >= start && now <= end;
}

function isExcludedItem(item, exclusions = null) {
    const name = String(item?.name || "").toLowerCase();
    const label = String(item?.label || "").toLowerCase();
    const rules = exclusions || PROMO?.exclusions || {};

    if (isGiftPackagingItem(item)) {
        return true;
    }

    if (
        rules.certificates &&
        (name.includes("сертиф") || label.includes("сертиф"))
    ) {
        return true;
    }

    if (
        rules.discovery &&
        (name.includes("discovery") || name.includes("діскавер"))
    ) {
        return true;
    }

    if (
        rules.tenMini &&
        (name.includes("ten mini") || name.includes("10х3"))
    ) {
        return true;
    }

    if (isFocusProductItem(item)) {
        return true;
    }

    return false;
}

function getEligiblePromoSum(cart, code = PROMO_CODE) {
    const promoDetailsItem = getPromoByCode(code);
    const exclusions = promoDetailsItem?.exclusions || PROMO?.exclusions || {};

    let eligibleSum = 0;
    let hasNonExcluded = false;

    cart.forEach(item => {
        if (!isExcludedItem(item, exclusions)) {
            hasNonExcluded = true;
            eligibleSum += Number(item.price) || 0;
        }
    });

    return {
        eligibleSum,
        hasNonExcluded,
        promoDetailsItem
    };
}

function calcPromoDiscount(cart, code = PROMO_CODE) {
    const normalizedCode = String(code || "").trim().toUpperCase();

    if (!normalizedCode) return 0;

    const storedPersonalPromo = getStoredPersonalPromoCodeData(normalizedCode);

    if (storedPersonalPromo) {
        const storedDiscount = Number(storedPersonalPromo.discountAmount || 0);

        if (storedDiscount <= 0) return 0;

        const cartTotalWithoutCertificates = cart
            .filter(item => {
                const name = String(item?.name || "").toLowerCase();
                const label = String(item?.label || "").toLowerCase();

                return (
                    !name.includes("сертиф") &&
                    !label.includes("сертиф")
                );
            })
            .reduce((sum, item) => sum + Number(item.price || 0), 0);

        if (cartTotalWithoutCertificates <= 0) return 0;

        return Math.min(storedDiscount, cartTotalWithoutCertificates);
    }

    if (shouldSkipCartPublicPromoForSelectedOffer()) {
        return 0;
    }

    if (typeof isVipCustomerForCart === "function" && isVipCustomerForCart()) {
        return 0;
    }

    if (!PROMO || !PROMO.codes || !PROMO.codes.includes(normalizedCode)) return 0;
    if (!isPromoActive(normalizedCode)) return 0;

    const { eligibleSum, hasNonExcluded, promoDetailsItem } = getEligiblePromoSum(cart, normalizedCode);

    if (!hasNonExcluded) return 0;

    if (promoDetailsItem) {
        const minOrderAmount = Number(promoDetailsItem.minOrderAmount || 0);
        if (eligibleSum < minOrderAmount) return 0;

        const promoType = String(promoDetailsItem.type || "fixed").toLowerCase();

        if (promoType === "percent") {
            const percentValue = Number(promoDetailsItem.value || 0);
            if (percentValue <= 0) return 0;

            const discount = Math.round(eligibleSum * (percentValue / 100));
            return Math.min(discount, eligibleSum);
        }

        const fixedValue = Number(promoDetailsItem.value || 0);
        if (fixedValue <= 0) return 0;

        return Math.min(fixedValue, eligibleSum);
    }

    return Math.min(Number(PROMO.discount || 0), eligibleSum);
}

/* ===================== GA4 ECOMMERCE ===================== */

const MONAL_ANALYTICS_LEGACY_IDS = {
    2: "monal_diffuser_shadow_of_fig",
    3: "monal_diffuser_nocturne",
    4: "monal_diffuser_crown_of_olive",
    5: "monal_diffuser_green_haven",
    6: "monal_diffuser_vesper",
    7: "monal_diffuser_rosalya",
    8: "monal_diffuser_drift",
    9: "monal_diffuser_freedom",
    10: "monal_diffuser_golden_rum",
    11: "monal_diffuser_stone_&_salt",

    12: "monal_refill_shadow_of_fig",
    13: "monal_refill_nocturne",
    14: "monal_refill_crown_of_olive",
    15: "monal_refill_green_haven",
    16: "monal_refill_vesper",
    17: "monal_refill_rosalya",
    18: "monal_refill_drift",
    19: "monal_refill_freedom",
    20: "monal_refill_golden_rum",
    21: "monal_refill_stone_and_salt",

    23: "monal_home_perfume_golden_rum",
    24: "monal_home_perfume_stone_&_salt",
    25: "monal_home_perfume_drift",
    26: "monal_home_perfume_freedom",
    27: "monal_home_perfume_green_haven",
    28: "monal_home_perfume_nocturne",
    29: "monal_home_perfume_crown_of_olive",
    30: "monal_home_perfume_shadow_of_fig",
    31: "monal_home_perfume_vesper",
    32: "monal_home_perfume_rosalya",

    33: "monal_discovery_set"
};

function getMonalAnalyticsItemId(productId) {
    const id = Number(productId);

    if (!Number.isInteger(id) || id <= 0) return "";

    return MONAL_ANALYTICS_LEGACY_IDS[id] || "monal-" + id;
}

function getMonalAnalyticsItem(item) {
    if (!item) return null;

    const name = String(item.name || "").trim();
    const label = String(item.label || "").trim();
    const price = Number(item.price);

    if (!name || !Number.isFinite(price) || price < 0) {
        return null;
    }

    const productId = getCartItemProductId(item);
    const isDiscovery = /^discovery set/i.test(name);

    const itemId = isDiscovery
        ? "monal_discovery_set"
        : getMonalAnalyticsItemId(productId);

    const itemName = label &&
        !name.toLowerCase().startsWith(label.toLowerCase())
        ? label + " " + name
        : name;

    return {
        ...(itemId ? { item_id: itemId } : {}),
        item_name: itemName,
        item_brand: "Monal",
        item_category: isDiscovery
            ? "discovery"
            : String(item.category_slug || label || "other"),
        price: price,
        quantity: 1
    };
}

function trackMonalCartEvent(eventName, cartItems) {
    try {
        if (
            location.origin !== "https://monal.com.ua" ||
            typeof window.gtag !== "function"
        ) {
            return;
        }

        const items = cartItems
            .map(getMonalAnalyticsItem)
            .filter(Boolean);

        if (!items.length) return;

        const value = Math.round(
            items.reduce(
                (sum, item) => sum + item.price * item.quantity,
                0
            ) * 100
        ) / 100;

        window.gtag("event", eventName, {
            send_to: "G-87PVMWLBDF",
            currency: "UAH",
            value: value,
            items: items
        });
    } catch (error) {
        console.warn("Monal analytics:", error);
    }
}

/* ===================== КОШИК ===================== */

function updateCartCount() {
    const cart = JSON.parse(localStorage.getItem("cart")) || [];
    const text = cart.length > 0 ? `(${cart.length})` : "";

    // лічильник у десктоп-меню
    const navCount = document.getElementById("cart-count");
    if (navCount) navCount.textContent = text;

    // лічильник у мобільній іконці
    const mobileCount = document.querySelector(".mobile-cart-count");
    if (mobileCount) mobileCount.textContent = text;
}

function showCartAddedToast() {
    let toast = document.getElementById("monal-cart-toast");

    if (!toast) {
        toast = document.createElement("div");
        toast.id = "monal-cart-toast";
        toast.className = "monal-cart-toast";
        toast.setAttribute("role", "status");
        toast.setAttribute("aria-live", "polite");

        toast.innerHTML = `
            <span class="monal-cart-toast-icon">✓</span>
            <span>Додано в кошик</span>
        `;

        document.body.appendChild(toast);
    }

    clearTimeout(window.monalCartToastTimer);

    toast.classList.remove("show");

    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            toast.classList.add("show");
        });
    });

    window.monalCartToastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 1200);
}

async function addToCart(
    name,
    price,
    label = "",
    items = null,
    extra = null
) {
    await loadCartProductsCatalog();

    const item = {
        name,
        price,
        label
    };

    if (items) {
        item.items = items;
    }

    if (extra && typeof extra === "object") {
        Object.assign(item, extra);
    }

    const catalogProduct = findCartCatalogProductForItem(item);

    if (
        catalogProduct &&
        Number(catalogProduct.is_in_stock) === 0
    ) {
        return;
    }

    if (catalogProduct) {
        item.product_id = Number(catalogProduct.id || 0);
        item.product_key = catalogProduct.product_key || "";
        item.category_slug = catalogProduct.category_slug || "";
    }

    const cart = JSON.parse(
        localStorage.getItem("cart") || "[]"
    );

    cart.push(item);

    localStorage.setItem(
        "cart",
        JSON.stringify(cart)
    );

    trackMonalCartEvent("add_to_cart", [item]);

    clearStoredPersonalPromoCodeData();
    localStorage.removeItem("promo_code");
    PROMO_CODE = "";

    updateCartCount();
    showCartAddedToast();
}

function getProductButtonCartItem(button) {
    const onclickText = String(
        button?.getAttribute("onclick") || ""
    ).trim();

    if (!onclickText.includes("addToCart(")) {
        return null;
    }

    const match = onclickText.match(
        /addToCart\(\s*(['"])(.*?)\1\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(['"])(.*?)\4/
    );

    if (!match) {
        return null;
    }

    return {
        name: String(match[2] || "").trim(),
        price: Number(match[3] || 0),
        label: String(match[5] || "").trim()
    };
}

function setProductAvailabilityState(
    button,
    catalogProduct
) {
    if (!button || !catalogProduct) {
        return;
    }

    const productRow = button.closest(".product-row");
    const buttonContainer = button.parentElement;

    const existingStatus = buttonContainer
        ? buttonContainer.querySelector(".product-stock-status")
        : null;

    const isInStock =
        Number(catalogProduct.is_in_stock) === 1;

    if (isInStock) {
        button.disabled = false;
        button.removeAttribute("aria-disabled");
        button.classList.remove("product-buy-btn-unavailable");

        productRow?.classList.remove("is-out-of-stock");

        if (existingStatus) {
            existingStatus.remove();
        }

        return;
    }

    button.disabled = true;
    button.setAttribute("aria-disabled", "true");
    button.classList.add("product-buy-btn-unavailable");

    productRow?.classList.add("is-out-of-stock");

    if (!existingStatus && buttonContainer) {
        const status = document.createElement("div");

        status.className = "product-stock-status";
        status.textContent = "Нема в наявності";

        button.insertAdjacentElement(
            "afterend",
            status
        );
    }
}

async function applyProductAvailabilityToPage() {
    const productButtons = Array.from(
        document.querySelectorAll(
            'button[onclick*="addToCart("]'
        )
    );

    if (!productButtons.length) {
        return;
    }

    await loadCartProductsCatalog();

    productButtons.forEach(button => {
        const cartItem = getProductButtonCartItem(button);

        if (!cartItem) {
            return;
        }

        const catalogProduct =
            findCartCatalogProductForItem(cartItem);

        if (!catalogProduct) {
            return;
        }

        setProductAvailabilityState(
            button,
            catalogProduct
        );
    });
}

function normalizeFocusPromoText(value) {
    return String(value || "")
        .trim()
        .toLowerCase()
        .replace(/ё/g, "е")
        .replace(/[’ʼ']/g, "")
        .replace(/[·•|/\\–—-]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function uniqueFocusPromoTexts(values) {
    return [
        ...new Set(
            values
                .map(value => normalizeFocusPromoText(value))
                .filter(Boolean)
        )
    ];
}

function getFocusProductCampaign() {
    return PUBLIC_PROMO_CAMPAIGNS.find(c =>
        c.promo_type === "focus_product" &&
        (
            c.focus_product_id ||
            c.product_key ||
            c.product_name ||
            c.display_name
        )
    ) || null;
}

function isFocusProductItem(item) {
    const campaign = getFocusProductCampaign();

    if (!campaign || !item) return false;

    const campaignId = Number(campaign.focus_product_id || 0);
    const itemId = Number(item.product_id || item.productId || item.id || 0);

    if (campaignId && itemId && campaignId === itemId) {
        return true;
    }

    const campaignKey = normalizeFocusPromoText(campaign.product_key);
    const itemKey = normalizeFocusPromoText(item.product_key || item.productKey || item.key);

    if (campaignKey && itemKey && campaignKey === itemKey) {
        return true;
    }

    const itemName = item.name || item.product_name || item.display_name || item.title || "";
    const itemLabel = item.label || item.product_label || "";

    const campaignName = campaign.product_name || "";
    const campaignLabel = campaign.product_label || "";
    const campaignDisplayName = campaign.display_name || "";

    const itemTexts = uniqueFocusPromoTexts([
        itemName,
        itemLabel && itemName ? `${itemLabel} ${itemName}` : "",
        itemName && itemLabel ? `${itemName} ${itemLabel}` : ""
    ]);

    const campaignTexts = uniqueFocusPromoTexts([
        campaignDisplayName,
        campaignName,
        campaignLabel && campaignName ? `${campaignLabel} ${campaignName}` : "",
        campaignLabel && campaignDisplayName ? `${campaignLabel} ${campaignDisplayName}` : ""
    ]);

    return itemTexts.some(itemText =>
        campaignTexts.some(campaignText => {
            if (itemText === campaignText) return true;

            if (campaignText.length >= 8 && itemText.includes(campaignText)) {
                return true;
            }

            if (itemText.length >= 8 && campaignText.includes(itemText)) {
                return true;
            }

            return false;
        })
    );
}

function isVipCustomerForCart(user = null) {
    const cartUser = user || JSON.parse(localStorage.getItem("monal_user") || "null");
    const status = String(cartUser?.customer_status || "general").toLowerCase();

    return status === "friends" || status === "partners";
}

function calcFocusProductDiscount(cart) {
    if (isVipCustomerForCart()) {
        return 0;
    }

    if (shouldSkipCartPublicPromo()) {
        return 0;
    }

    const campaign = getFocusProductCampaign();

    if (!campaign) return 0;

    const discountPercent = Number(campaign.discount_percent || 0);

    if (discountPercent <= 0) return 0;

    const eligibleTotal = cart
        .filter(item => isFocusProductItem(item))
        .reduce((sum, item) => sum + (Number(item.price) || 0), 0);

    if (eligibleTotal <= 0) return 0;

    return Math.round(eligibleTotal * (discountPercent / 100));
}

function getCartPublicGiftName(campaign) {
    return String(
        campaign?.display_name ||
        campaign?.product_name ||
        campaign?.product_key ||
        "подарунок"
    ).trim();
}

function getCartPublicGiftConditionItem(cart, campaign) {
    const targetSelection = String(campaign?.target_selection || "").trim();
    const availableItems = cart.filter(item => !isCartCertificateItem(item));

    if (!availableItems.length) {
        return null;
    }

    if (!targetSelection || targetSelection.toLowerCase() === "all") {
        return availableItems[0];
    }

    if (targetSelection.toLowerCase().startsWith("products:")) {
        const productIds = targetSelection
            .replace(/^products:/i, "")
            .split(",")
            .map(value => Number(value || 0))
            .filter(id => Number.isInteger(id) && id > 0);

        if (!productIds.length) {
            return null;
        }

        return availableItems.find(item => {
            const itemProductId = getCartItemProductId(item);

            return itemProductId > 0 && productIds.includes(itemProductId);
        }) || null;
    }

    if (targetSelection.toLowerCase().startsWith("categories:")) {
        const categoryKeys = [
            ...new Set(
                targetSelection
                    .replace(/^categories:/i, "")
                    .split(",")
                    .flatMap(value => getCartCategoryAliases(value))
                    .filter(key => key && key !== "all" && key !== "certificates")
            )
        ];

        if (!categoryKeys.length) {
            return null;
        }

        return availableItems.find(item => {
            const itemCategoryKeys = getCartItemCategoryKeys(item);

            return categoryKeys.some(categoryKey =>
                itemCategoryKeys.includes(categoryKey)
            );
        }) || null;
    }

    return null;
}

function getCartPublicGiftPromo(cart) {
    if (!Array.isArray(cart) || !cart.length) {
        return null;
    }

    if (isVipCustomerForCart()) {
        return null;
    }

    if (shouldSkipCartPublicPromo()) {
        return null;
    }

    if (calcFocusProductDiscount(cart) > 0) {
        return null;
    }

    const promoDiscount = typeof calcPromoDiscount === "function"
        ? calcPromoDiscount(cart)
        : 0;

    if (promoDiscount > 0) {
        return null;
    }

    const giftCampaigns = PUBLIC_PROMO_CAMPAIGNS
        .filter(campaign =>
            String(campaign?.promo_type || "").trim() === "public_gift"
        )
        .sort((a, b) =>
            Number(a.priority || 999) - Number(b.priority || 999)
        );

    for (const campaign of giftCampaigns) {
        const conditionItem = getCartPublicGiftConditionItem(cart, campaign);

        if (!conditionItem) {
            continue;
        }

        const giftName = getCartPublicGiftName(campaign);
        const conditionProductName = String(
            conditionItem.name ||
            conditionItem.display_name ||
            conditionItem.product_name ||
            "товару"
        ).trim();

        return {
            campaign,
            giftName,
            conditionProductName,
            note: conditionProductName
                ? `Діє акція: у подарунок ${giftName} за купівлю ${conditionProductName}.`
                : `Діє акція: у подарунок ${giftName}.`
        };
    }

    return null;
}

function normalizeCartPersonalOfferText(value) {
    return String(value || "")
        .trim()
        .toLowerCase()
        .replace(/ё/g, "е")
        .replace(/[’ʼ']/g, "")
        .replace(/[_/\\|–—-]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function isCartCertificateItem(item) {
    const name = normalizeCartPersonalOfferText(item?.name);
    const label = normalizeCartPersonalOfferText(item?.label);
    const categorySlug = normalizeCartPersonalOfferText(item?.category_slug);

    return (
        name.includes("сертиф") ||
        label.includes("сертиф") ||
        categorySlug.includes("certificate")
    );
}

function getCartCategoryAliases(value) {
    const text = normalizeCartPersonalOfferText(value);
    const aliases = new Set();

    if (!text) {
        return [];
    }

    aliases.add(text);

    if (
        text.includes("аромадифузор") ||
        text.includes("diffuser") ||
        text.includes("aromadiffuser")
    ) {
        aliases.add("aromadiffusers");
        aliases.add("аромадифузори");
    }

    if (
        text.includes("рефіл") ||
        text.includes("refill")
    ) {
        aliases.add("refills");
        aliases.add("рефіли");
    }

    if (
        text.includes("парфум") ||
        text.includes("perfume") ||
        text.includes("parfum") ||
        text.includes("home perfume")
    ) {
        aliases.add("parfums");
        aliases.add("парфуми");
        aliases.add("парфуми для дому");
    }

    if (
        text.includes("discovery") ||
        text.includes("діскавер")
    ) {
        aliases.add("discovery");
        aliases.add("discovery set");
    }

    if (
        text.includes("подарунковий") ||
        text.includes("gift")
    ) {
        aliases.add("gift-sets");
        aliases.add("подарункові набори");
    }

    if (
        text.includes("тестер") ||
        text.includes("tester")
    ) {
        aliases.add("testers");
        aliases.add("тестери");
    }

    return Array.from(aliases)
        .map(item => normalizeCartPersonalOfferText(item))
        .filter(Boolean);
}

function getCartItemCategoryKeys(item) {
    const values = [
        item?.category_slug,
        item?.product_label,
        item?.label,
        item?.name,
        item?.product_name,
        item?.display_name,
        item?.title,
        `${item?.label || ""} ${item?.name || ""}`,
        `${item?.category_slug || ""} ${item?.label || ""} ${item?.name || ""}`
    ];

    return [
        ...new Set(
            values.flatMap(value => getCartCategoryAliases(value))
        )
    ];
}

function getSelectedOfferCategoryKeys(offer) {
    const categoriesRaw = String(offer?.required_category_slug || "").trim();

    if (!categoriesRaw || categoriesRaw.toLowerCase() === "all") {
        return [];
    }

    return [
        ...new Set(
            categoriesRaw
                .split(",")
                .flatMap(value => getCartCategoryAliases(value))
                .filter(Boolean)
        )
    ];
}

function isCartItemEligibleForSelectedPercentOffer(item, offer) {
    if (!offer || String(offer.offer_type || "").toLowerCase() !== "discount") {
        return false;
    }

    if (isCartCertificateItem(item) || isGiftPackagingItem(item)) {
        return false;
    }

    if (
        !shouldSkipCartPublicPromoForSelectedOffer() &&
        isFocusProductItem(item)
    ) {
        return false;
    }

    const offerCategories = getSelectedOfferCategoryKeys(offer);
    
    if (!offerCategories.length) {
        return true;
    }

    const itemCategoryKeys = getCartItemCategoryKeys(item);

    return offerCategories.some(category =>
        itemCategoryKeys.includes(category)
    );
}
function calcSelectedPersonalPercentOfferDiscount(cart) {
    const selectedOffer = getSelectedOffer();

    if (
        !selectedOffer ||
        String(selectedOffer.offer_type || "").toLowerCase() !== "discount"
    ) {
        return 0;
    }

    const percent = Number(selectedOffer.discount_percent || 0);

    if (percent <= 0) {
        return 0;
    }

    const eligibleTotal = cart
        .filter(item => isCartItemEligibleForSelectedPercentOffer(item, selectedOffer))
        .reduce((sum, item) => sum + (Number(item.price) || 0), 0);

    if (eligibleTotal <= 0) {
        return 0;
    }

    return Math.min(
        eligibleTotal,
        Math.round(eligibleTotal * (percent / 100))
    );
}

function calcUserCartDiscount(cart, user) {
    if (!user) return 0;

    const customerStatus = String(user.customer_status || "general").toLowerCase();
    const welcomeDiscountUsed = Boolean(user.welcome_discount_used);

    const canUseWelcomeDiscount =
        customerStatus === "general" &&
        !welcomeDiscountUsed;

    const eligibleTotal = cart
        .filter(item =>
            !isCartCertificateItem(item) &&
            !isGiftPackagingItem(item) &&
            (
                !canUseWelcomeDiscount ||
                shouldSkipCartPublicPromo() ||
                !isFocusProductItem(item)
            )
        )
        .reduce((sum, item) => sum + (Number(item.price) || 0), 0);

    if (eligibleTotal <= 0) return 0;

    if (canUseWelcomeDiscount) {
        return Math.min(
            eligibleTotal,
            Math.round(eligibleTotal * 0.10)
        );
    }

    const personalPercent = Number(user.discount || 0);

    if (personalPercent <= 0) {
        return 0;
    }

    return Math.min(
        eligibleTotal,
        Math.round(eligibleTotal * (personalPercent / 100))
    );
}

const CART_TYPE_IMAGES = {
    aromadiffuser: "images/cart/default-aromadiffuser.jpg",
    certificate: "images/cart/default-certificate.jpg",
    discovery: "images/cart/default-discovery.jpg",
    parfum100: "images/cart/default-parfum-100.jpg",
    parfum15: "images/cart/default-parfum-15.jpg",
    parfumBlack15: "images/cart/default-parfum-black-15.jpg",
    refill: "images/cart/default-refill.jpg",
    testers: "images/cart/default-testers.jpg",
    giftPackaging: "images/gifts/gift_packaging_1.png"
};

function getCartItemImage(item) {
    const savedImage =
        String(item?.image || "").trim();

    const isValidImage =
        /^(?:\/?images\/|https:\/\/monal\.com\.ua\/images\/)/i
            .test(savedImage);

    if (savedImage && isValidImage) {
        return savedImage;
    }    
    const name = normalizeCartPersonalOfferText(item?.name);
    const label = normalizeCartPersonalOfferText(item?.label);
    const categorySlug = normalizeCartPersonalOfferText(item?.category_slug);
    const productLabel = normalizeCartPersonalOfferText(item?.product_label);
    const productName = normalizeCartPersonalOfferText(item?.product_name);
    const displayName = normalizeCartPersonalOfferText(item?.display_name);
    const productKey = normalizeCartPersonalOfferText(item?.product_key);
    const price = Number(item?.price || 0);

    const searchText = [
        name,
        label,
        categorySlug,
        productLabel,
        productName,
        displayName,
        productKey
    ].join(" ");

    if (isGiftPackagingItem(item)) {
        return CART_TYPE_IMAGES.giftPackaging;
    }

    if (isCartCertificateItem(item)) {
        return CART_TYPE_IMAGES.certificate;
    }

    if (
        searchText.includes("leather absolute") ||
        searchText.includes("amber elite") ||
        searchText.includes("bois noir")
    ) {
        return CART_TYPE_IMAGES.parfumBlack15;
    }

    if (
        searchText.includes("ten mini") ||
        searchText.includes("тестер") ||
        searchText.includes("tester")
    ) {
        return CART_TYPE_IMAGES.testers;
    }

    if (
        searchText.includes("discovery") ||
        searchText.includes("діскавер")
    ) {
        return CART_TYPE_IMAGES.discovery;
    }

    if (
        searchText.includes("рефіл") ||
        searchText.includes("refill")
    ) {
        return CART_TYPE_IMAGES.refill;
    }

    if (
        searchText.includes("аромадифузор") ||
        searchText.includes("diffuser") ||
        searchText.includes("aromadiffuser")
    ) {
        return CART_TYPE_IMAGES.aromadiffuser;
    }

    if (
        searchText.includes("парфум") ||
        searchText.includes("perfume") ||
        searchText.includes("parfum")
    ) {
        if (
            name.includes("15 ml") ||
            name.includes("15мл") ||
            name.includes("15 мл") ||
            price === 385
        ) {
            return CART_TYPE_IMAGES.parfum15;
        }

        return CART_TYPE_IMAGES.parfum100;
    }

    return "";
}

function renderCart() {

    const cart = JSON.parse(localStorage.getItem("cart")) || [];
    const user = JSON.parse(localStorage.getItem("monal_user") || "null");

    const list = document.getElementById("cart-list");
    const totalEl = document.getElementById("cart-total");

    if (!list || !totalEl) return;

    if (cart.length === 0) {
        list.innerHTML = "<p>Кошик порожній</p>";
        totalEl.textContent = "0 грн";
        return;
    }

    list.innerHTML = cart.map((item, index) => {
        const certificateTypeText =
            item.label === "Сертифікат" && item.certificateType
                ? ` (${item.certificateType})`
                : "";

        const itemImage = getCartItemImage(item);
        const imageHtml = itemImage
            ? `
                <img
                    src="${escapeCartHtml(itemImage)}"
                    alt=""
                    class="cart-item-image"
                    loading="lazy"
                >
            `
            : "";

        return `
            <div class="cart-item">
                ${imageHtml}

                <span class="cart-item-name">
                    ${item.label ? item.label + " " : ""}${item.name}${certificateTypeText}
                </span>

                <span class="cart-item-price">
                    ${item.price} грн
                </span>

                <button onclick="removeFromCart(${index})">X</button>
            </div>
        `;
    }).join("");

    const total = cart.reduce((s, i) => s + Number(i.price), 0);

    
    /* ===================== PUBLIC-ПРОМО ===================== */

    const focusProductDiscount = calcFocusProductDiscount(cart);

    const afterFocusProduct = total - focusProductDiscount;

    /* ===================== ОСОБИСТА ЗНИЖКА / WELCOME ===================== */

    const loyaltyDiscount = calcUserCartDiscount(cart, user);

    const afterLoyalty = afterFocusProduct - loyaltyDiscount;

    /* ===================== ПЕРСОНАЛЬНА % ПРОПОЗИЦІЯ ===================== */

    const selectedPersonalOfferDiscount = calcSelectedPersonalPercentOfferDiscount(cart);

    const afterSelectedPersonalOffer = afterLoyalty - selectedPersonalOfferDiscount;

    /* ===================== ПРОМОКОД ===================== */

    const promoDiscount = typeof calcPromoDiscount === "function"
        ? calcPromoDiscount(cart)
        : 0;

    const afterPromo = Math.max(0, afterSelectedPersonalOffer - promoDiscount);

    /* ===================== СЕРТИФІКАТ ===================== */

    const certificateAmount = typeof CERT_APPLIED_AMOUNT === "number"
        ? CERT_APPLIED_AMOUNT
        : 0;

    const orderNote = getOrderNoteFromSelectedOffer();
    const publicGiftPromo = getCartPublicGiftPromo(cart);
    const selectedPersonalOfferNote =
        getSelectedPersonalPercentOfferNote(selectedPersonalOfferDiscount);

    const finalTotal = Math.max(0, afterPromo - certificateAmount);

    /* ===================== ВИВІД ===================== */

    let html = `Загальна сума: ${total} грн<br>`;

    if (focusProductDiscount > 0) {
        html += `Аромат дня: −${focusProductDiscount} грн<br>`;
    }

    if (user) {
        const isWelcomeDiscount =
            String(user.customer_status || "general").toLowerCase() === "general" &&
            !Boolean(user.welcome_discount_used);

        const loyaltyPercent = isWelcomeDiscount
            ? 10
            : Number(user.discount || 0);

        if (isWelcomeDiscount && loyaltyDiscount > 0) {
            html += `Welcome-знижка 10%: −${loyaltyDiscount} грн<br>`;
        } else {
            html += `Особиста знижка ${loyaltyPercent}%: −${loyaltyDiscount} грн<br>`;
        }
    }

    if (selectedPersonalOfferDiscount > 0 && selectedPersonalOfferNote) {
        html += `${escapeCartHtml(selectedPersonalOfferNote)}<br>`;
    }

    if (promoDiscount > 0) {
        const promoLabel = isCartPersonalPromoCodeApplied()
            ? "Персональний промокод"
            : "Промокод";

        html += `${promoLabel}: −${promoDiscount} грн<br>`;
    } else if (orderNote) {
        const isPublicGiftNote =
            publicGiftPromo &&
            orderNote === publicGiftPromo.note;

        html += isPublicGiftNote
            ? `<span class="cart-gift-info">${escapeCartHtml(orderNote)}</span><br>`
            : `Персональна пропозиція: ${escapeCartHtml(orderNote)}<br>`;
    }

    if (certificateAmount > 0) {
        html += `Сертифікат: −${certificateAmount} грн<br>`;
    }

    html += `<strong>${finalTotal} грн</strong>`;

    totalEl.innerHTML = html;
}

function removeFromCart(index) {
    const cart = JSON.parse(localStorage.getItem("cart")) || [];
    const removedItem = cart[index];

    cart.splice(index, 1);
    localStorage.setItem("cart", JSON.stringify(cart));

    trackMonalCartEvent("remove_from_cart", [removedItem]);

    clearStoredPersonalPromoCodeData();
    localStorage.removeItem("promo_code");
    PROMO_CODE = "";

    const promoInput = document.getElementById("promo-input");
    const promoMessage = document.getElementById("promo-message");

    if (promoInput) promoInput.value = "";
    if (promoMessage) promoMessage.textContent = "";

    renderCart();
    updateCartCount();
}

function clearCart() {
    // очищаємо кошик
    localStorage.removeItem("cart");
    const user = JSON.parse(localStorage.getItem("monal_user") || "null");
    if (user && user.id) {
        localStorage.removeItem("monal_selected_offer_" + user.id);
    }
    
    // очищаємо промокод
    localStorage.removeItem("promo_code");
    clearStoredPersonalPromoCodeData();
    PROMO_CODE = "";
    
    // очищаємо поле вводу і повідомлення
    const promoInput = document.getElementById("promo-input");
    const promoMessage = document.getElementById("promo-message");

    if (promoInput) promoInput.value = "";
    if (promoMessage) promoMessage.textContent = "";

    renderCart();
    updateCartCount();
}

async function refreshStoredUserAfterOrder() {
    const user = JSON.parse(localStorage.getItem("monal_user") || "null");

    if (!user || !user.id) return;

    try {
        const res = await fetch(
            "https://monal-mono-pay-production.up.railway.app/api/user/" + user.id,
            { cache: "no-store" }
        );

        const data = await res.json();

        if (!data || !data.id) return;

        localStorage.setItem("monal_user", JSON.stringify(data));
    } catch (err) {
        console.error("REFRESH USER AFTER ORDER ERROR:", err);
    }
}

function syncCertificatePaymentRules() {
    const cart = JSON.parse(localStorage.getItem("cart")) || [];
    const hasCertificate = cart.some(i => i.label === "Сертифікат");

    const onlineRadio = document.querySelector('input[name="pay"][value="Картка онлайн"]');
    const prepayRadio = document.querySelector('input[name="pay"][value="Передплата 150 грн"]');

    if (!onlineRadio || !prepayRadio) return;

    if (hasCertificate) {
        prepayRadio.checked = false;
        prepayRadio.disabled = true;

        if (!onlineRadio.checked) {
            onlineRadio.checked = true;
        }
    } else {
        prepayRadio.disabled = false;
    }
}

function isElectronicCertificateOnlyCart(cart = null) {
    const currentCart = Array.isArray(cart)
        ? cart
        : JSON.parse(localStorage.getItem("cart") || "[]");

    if (!currentCart.length) {
        return false;
    }

    return currentCart.every(item =>
        isCartCertificateItem(item) &&
        String(item.certificateType || "")
            .trim()
            .toLowerCase() === "електронний"
    );
}

function showCheckout() {
    const checkout = document.getElementById("checkout");
    const cart = JSON.parse(localStorage.getItem("cart") || "[]");

    if (!checkout) {
        return;
    }

    const electronicCertificateOnly =
        isElectronicCertificateOnlyCart(cart);

    const cityWrap = document.querySelector(".monal-cart-city-wrap");
    const warehouse = document.getElementById("np-warehouse");
    const manualHint = document.getElementById("np-manual-hint");
    const manualInput = document.getElementById("np-manual");
    const manualButton = checkout.querySelector(
        'button[onclick="toggleManualNP()"]'
    );

    if (checkout.style.display === "none" && cart.length > 0) {
        trackMonalCartEvent("begin_checkout", cart);
    }

    checkout.style.display = "block";

    if (cityWrap) {
        cityWrap.style.display =
            electronicCertificateOnly ? "none" : "";
    }

    if (warehouse) {
        warehouse.style.display =
            electronicCertificateOnly ? "none" : "";
    }

    if (manualHint) {
        manualHint.style.display = "none";
    }

    if (manualButton) {
        manualButton.style.display =
            electronicCertificateOnly ? "none" : "";
    }

    if (manualInput) {
        manualInput.style.display = "none";

        if (electronicCertificateOnly) {
            manualInput.value = "";
        }
    }

    if (electronicCertificateOnly) {
        const cityInput =
            document.getElementById("np-city-input");

        if (cityInput) {
            cityInput.value = "";
        }

        if (warehouse) {
            warehouse.value = "";
        }
    }

    syncCertificatePaymentRules();
    window.scrollTo(0, document.body.scrollHeight);
}

/* ===================== МАСКА ТЕЛЕФОНУ ===================== */

function formatPhone(e) {
    let v = e.target.value.replace(/\D/g, "");
    if (!v.startsWith("38")) v = "38" + v;
    if (v.length > 12) v = v.slice(0, 12);

    let r = "38";
    if (v.length > 2) r += "(" + v.slice(2, 5);
    if (v.length >= 5) r += ")";
    if (v.length > 5) r += " " + v.slice(5, 8);
    if (v.length > 8) r += "-" + v.slice(8, 10);
    if (v.length > 10) r += "-" + v.slice(10, 12);

    e.target.value = r;
}

/* ===================== НОВА ПОШТА (np.json) ===================== */

let NP_DATA = null;

function loadNPFromJSON() {
    fetch("/np.json")
        .then(res => {
            if (!res.ok) throw new Error(res.status);
            return res.json();
        })
        .then(data => {
            if (!data || !Object.keys(data).length) return;
            NP_DATA = data;
            initCityAutocomplete();
        })
        .catch(err => {
            console.warn("Не вдалося завантажити np.json", err);
        });
}

function initCityAutocomplete() {
    const input = document.getElementById("np-city-input");
    const list = document.getElementById("np-city-list");

    if (!input || !list || !NP_DATA) return;

    const cities = Object.keys(NP_DATA).sort((a, b) => {
        if (a === "Київ") return -1;
        if (b === "Київ") return 1;
        return a.localeCompare(b, "uk");
    });

    input.addEventListener("input", () => {
        const value = input.value.toLowerCase().trim();
        list.innerHTML = "";

        if (!value) {
            list.style.display = "none";
            return;
        }

        const matches = cities.filter(c =>
            c.toLowerCase().startsWith(value)
        ).slice(0, 15);

        if (!matches.length) {
            list.style.display = "none";
            return;
        }

        matches.forEach(city => {
            const div = document.createElement("div");
            div.className = "autocomplete-item";
            div.textContent = city;
            div.onclick = () => {
                input.value = city;
                list.style.display = "none";
                fillWarehouses(city);
            };
            list.appendChild(div);
        });

        list.style.display = "block";
    });

    document.addEventListener("click", e => {
        if (!list.contains(e.target) && e.target !== input) {
            list.style.display = "none";
        }
    });
}

function fillWarehouses(city) {
    const select = document.getElementById("np-warehouse");
    select.innerHTML = `<option value="">Оберіть відділення / поштомат</option>`;
    select.disabled = true;

    if (!NP_DATA || !NP_DATA[city]) return;

    const filtered = NP_DATA[city].filter(w => {
        const s = w.toLowerCase();
        return (
            (s.includes("відділення") || s.includes("поштомат")) &&
            !s.includes("вантаж") &&
            !s.includes("склад") &&
            !s.includes("термінал") &&
            !s.includes("служб")
        );
    });

    if (filtered.length === 0) return;

    filtered.forEach(w => {
        const opt = document.createElement("option");
        opt.value = w;
        opt.textContent = w;
        select.appendChild(opt);
    });

    select.disabled = false;
}

function toggleManualNP() {
    const manual = document.getElementById("np-manual");
    const select = document.getElementById("np-warehouse");
    const hint   = document.getElementById("np-manual-hint");

    if (!manual || !select || !hint) return;

    const manualVisible = manual.style.display === "block";

    if (!manualVisible) {
        // показуємо ручне поле
        manual.style.display = "block";
        hint.style.display = "block";
        manual.focus();

        select.style.display = "none";
        select.value = "";
        select.disabled = true;
    } else {
        // повертаємо select
        manual.style.display = "none";
        hint.style.display = "none";
        manual.value = "";

        select.style.display = "block";
        select.disabled = false;
    }
}

function applyCertificate() {
    const codeInput = document.getElementById("cert-code");
    const infoEl = document.getElementById("cert-info");

    if (!codeInput || !infoEl) return;

    const code = codeInput.value.trim().toUpperCase();
    if (!code) {
        infoEl.textContent = "Введіть код сертифіката";
        return;
    }

    infoEl.textContent = "Перевірка сертифіката…";

    fetch("https://monal-mono-pay-production.up.railway.app/check-certificate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code })
    })
    .then(res => res.json())
    .then(data => {
        if (!data.valid) {
            infoEl.textContent = "Сертифікат недійсний або вже використаний";
            return;
        }

        CERT_CODE_USED = code;
        CERT_APPLIED_AMOUNT = data.nominal;

        infoEl.innerHTML = `
            Сертифікат <strong>${code}</strong> застосовано.<br>
            Покриває: <strong>${data.nominal} грн</strong>
        `;

        recalcAfterCertificate();
    })
    .catch(() => {
        infoEl.textContent = "Помилка перевірки сертифіката";
    });
}

function recalcAfterCertificate() {

    renderCart(); // тут вже рахується ВСЕ: персональна, промокод, сертифікат

    const cart = JSON.parse(localStorage.getItem("cart")) || [];
    const user = JSON.parse(localStorage.getItem("monal_user") || "null");

    const total = cart.reduce((s, i) => s + Number(i.price), 0);

    const focusProductDiscount = calcFocusProductDiscount(cart);

    const loyaltyDiscount = calcUserCartDiscount(cart, user);

    const selectedPersonalOfferDiscount = calcSelectedPersonalPercentOfferDiscount(cart);

    const promoDiscount =
        typeof calcPromoDiscount === "function"
            ? calcPromoDiscount(cart)
            : 0;

    const afterDiscounts = Math.max(
        0,
        total - focusProductDiscount - loyaltyDiscount - selectedPersonalOfferDiscount - promoDiscount
    );

    const remaining = Math.max(0, afterDiscounts - CERT_APPLIED_AMOUNT);

    // 🔒 UX: якщо 0 грн — блокуємо вибір оплати
    const payInputs = document.querySelectorAll('input[name="pay"]');

    if (remaining === 0) {
        payInputs.forEach(input => {
            input.checked = false;
            input.disabled = true;
        });
    } else {
        payInputs.forEach(input => {
            input.disabled = false;
        });
    }
}
/* ===================== ОФОРМЛЕННЯ ЗАМОВЛЕННЯ ===================== */
async function submitOrder() {

    const cart = JSON.parse(localStorage.getItem("cart")) || [];

    if (!cart.length) return;

    const electronicCertificateOnly =
        isElectronicCertificateOnlyCart(cart);

    await refreshStoredUserAfterOrder();

    const savedUser = JSON.parse(localStorage.getItem("monal_user") || "null");

    syncCertificatePaymentRules();

    const last  = document.getElementById("inp-last")?.value.trim() || "";
    const first = document.getElementById("inp-first")?.value.trim() || "";
    const phone = document.getElementById("inp-phone")?.value.trim() || "";
    const city  = document.getElementById("np-city-input")?.value.trim() || "";

    const npSelectEl = document.getElementById("np-warehouse");
    const npManualEl = document.getElementById("np-manual");

    const npSelect = npSelectEl ? npSelectEl.value : "";
    const npManual = npManualEl ? npManualEl.value.trim() : "";

    const np = npManual
        ? `✍️ ВРУЧНУ: ${npManual}`
        : npSelect;

    const certificateItems = cart.filter(i => i.label === "Сертифікат");
    const hasCertificate = certificateItems.length > 0;

    if (hasCertificate) {
        const hasCertificateWithoutType = certificateItems.some(
            item => !String(item.certificateType || "").trim()
        );

        if (hasCertificateWithoutType) {
            alert("Для сертифіката не вибрано тип. Видаліть його з кошика і додайте заново.");
            return;
        }
    }
    if (hasCertificate) {
        const infoEl = document.getElementById("cert-info");
        if (infoEl) {
            infoEl.innerHTML += `
                <div style="margin-top:10px; color:#b00; font-size:14px;">
                    🎁 У кошику є подарунковий сертифікат.<br>
                    Оплата можлива лише 100%.
                </div>
            `;
        }
    }

    /* ===================== РОЗРАХУНОК СУМ ===================== */

    const total = cart.reduce((s, i) => s + Number(i.price), 0);

    const focusProductDiscount = calcFocusProductDiscount(cart);

    const loyaltyDiscount = calcUserCartDiscount(cart, savedUser);

    const selectedPersonalOfferDiscount = calcSelectedPersonalPercentOfferDiscount(cart);

    const personalDiscount = loyaltyDiscount + selectedPersonalOfferDiscount;

    const promoDiscount = typeof calcPromoDiscount === "function"
        ? calcPromoDiscount(cart)
        : 0;

    const afterDiscounts = Math.max(
        0,
        total - focusProductDiscount - loyaltyDiscount - selectedPersonalOfferDiscount - promoDiscount
    );

    const remainingToPay = Math.max(0, afterDiscounts - CERT_APPLIED_AMOUNT);
    
    const pay = document.querySelector("input[name='pay']:checked");

    
    if (
        !last ||
        !first ||
        !phone ||
        (
            !electronicCertificateOnly &&
            (!city || !np)
        ) ||
        (
            remainingToPay > 0 &&
            !pay
        )
    ) {
        alert("Заповніть всі поля");
        return;
    }

    if (!/^38\(0\d{2}\)\s?\d{3}-\d{2}-\d{2}$/.test(phone)) {
        alert("Телефон у форматі 38(0XX)XXX-XX-XX");
        return;
    }

    const orderId = Date.now().toString().slice(-6);

    const discoveryItemsRaw = localStorage.getItem("discoverySetItems");
    let discoveryItems = [];

    if (discoveryItemsRaw) {
        try {
            discoveryItems = JSON.parse(discoveryItemsRaw);
        } catch (e) {
            discoveryItems = [];
        }
    }

    let payNow = remainingToPay;

    let paymentLabel =
        remainingToPay === 0
            ? "Оплачено сертифікатом"
            : "100% оплата";

    if (pay && pay.value === "Передплата 150 грн") {
        payNow = 150;
        paymentLabel = "Передплата 150 грн";
    }

    const dueAmount = Math.max(0, remainingToPay - payNow);
    const selectedPersonalOfferNote =
        getSelectedPersonalPercentOfferNote(selectedPersonalOfferDiscount);
    const orderNote =
        selectedPersonalOfferNote ||
        getOrderNoteFromSelectedOffer();
    const itemsText = cart
        .map(i => {

            if (i.name.startsWith("Discovery set") && discoveryItems.length) {
                return (
                    `• ${i.name} — ${i.price} грн\n` +
                    discoveryItems.map(a => `   ↳ ${a}`).join("\n")
                );
            }

            if (i.label === "Сертифікат") {
                const certTypeText = i.certificateType
                    ? ` (${i.certificateType})`
                    : "";
                return `• ${i.name}${certTypeText} — ${i.price} грн`;
            }

            return `• ${i.name} — ${i.price} грн`;
        })
        .join("\n");

    const publicGiftPromo = getCartPublicGiftPromo(cart);

    const publicGiftItemsText = publicGiftPromo
        ? `• ${publicGiftPromo.giftName} — 0 грн (подарунок до акції)`
        : "";

    const finalItemsText = [
        itemsText,
        publicGiftItemsText
    ]
        .filter(Boolean)
        .join("\n");

    const text =
`🧾 *Нове замовлення №${orderId}*
👤 ${last} ${first}
📞 ${phone}
${electronicCertificateOnly
  ? "📧 Доставка: електронний сертифікат"
  : `🏙 ${city}
📦 НП: ${np}`}

💰 Загальна сума: ${total} грн
${focusProductDiscount > 0 ? `🌿 Аромат дня: −${focusProductDiscount} грн\n` : ""}
${loyaltyDiscount > 0
  ? `👤 ${
      savedUser &&
      String(savedUser.customer_status || "general").toLowerCase() === "general" &&
      !Boolean(savedUser.welcome_discount_used)
          ? "Welcome-знижка 10%"
          : `Особиста знижка ${Number(savedUser?.discount || 0)}%`
    }: −${loyaltyDiscount} грн\n`
  : ""}
${selectedPersonalOfferDiscount > 0 && selectedPersonalOfferNote
  ? `🎯 ${selectedPersonalOfferNote}\n`
  : ""}
${promoDiscount > 0
  ? `🏷 ${isCartPersonalPromoCodeApplied() ? "Персональний промокод" : "Промокод"}: −${promoDiscount} грн\n`
  : ""}
${(typeof CERT_CODE_USED === "string" && CERT_CODE_USED)
  ? `🎟 Сертифікат: ${CERT_CODE_USED} (−${CERT_APPLIED_AMOUNT} грн)\n`
  : ""}
💳 Сплачено: ${paymentLabel}
💸 До оплати: ${dueAmount} грн

🛒 Товари:
${finalItemsText}
`;

    const certificatesData = cart
        .filter(i => i.label === "Сертифікат")
        .map(i => ({
            nominal: i.price,

            certificateType: String(
                i.certificateType || ""
            )
                .trim()
                .toLowerCase(),

            giftMode: String(
                i.giftMode || "self"
            )
                .trim()
                .toLowerCase(),

            recipientName: String(
                i.recipientName || ""
            ).trim(),

            recipientPhone: String(
                i.recipientPhone || ""
            ).trim(),

            recipientTelegram: String(
                i.recipientTelegram || ""
            ).trim(),

            recipientEmail: String(
                i.recipientEmail || ""
            ).trim(),

            greetingText: String(
                i.greetingText || ""
            ).trim(),

            greetingDate: String(
                i.greetingDate || ""
            ).trim()
        }));

    PAYMENT_CONTEXT = {
      orderId,
      userId: savedUser ? savedUser.id : null,
      userEmail: savedUser ? savedUser.email : null,
      customerStatus: savedUser ? savedUser.customer_status : null,
      welcomeDiscountUsed: savedUser ? Boolean(savedUser.welcome_discount_used) : false,  
      text,
      payNow,
      certificates: certificatesData.length ? certificatesData : null,
      usedCertificates: CERT_CODE_USED ? [CERT_CODE_USED] : [],

      buyerName: last + " " + first,
      buyerPhone: phone,
      delivery: electronicCertificateOnly
          ? "Електронний сертифікат"
          : np,
      itemsText: finalItemsText,

      items: cart.map(item => ({
          name: item.name || "",
          label: item.label || "",
          price: Number(item.price || 0),
          product_id:
              Number(item.product_id || 0) ||
              null,
          product_key:
              item.product_key || "",
          category_slug:
              item.category_slug || "",
          image:
              item.image || "",
          items:
              Array.isArray(item.items)
                  ? item.items
                  : null
      })),

      totalAmount: total,
      orderAmount: afterDiscounts,  
      paidAmount: payNow,
      dueAmount: dueAmount,
      paymentLabel: paymentLabel,
      orderNote: orderNote,
      focusProductDiscount,  
      personalDiscount,
      promoDiscount,
      certificateAmount: CERT_APPLIED_AMOUNT
    };

    PAY_NOW_AMOUNT = payNow;

    openPaymentModal(orderId, payNow);
}
/* ===================== МОДАЛКА ПЕРЕВІРКИ ЗАМОВЛЕННЯ ===================== */
function openPaymentModal(orderId, payNow) {
    const modal   = document.getElementById("payment-modal");
    const orderEl = document.getElementById("pay-order-id");
    const amountEl = document.getElementById("pay-amount");

    if (!modal || !orderEl || !amountEl) {
        alert("Помилка: вікно перевірки не знайдено");
        return;
    }

    // номер замовлення і сума
    orderEl.textContent = orderId;
    amountEl.textContent = payNow;

    // ПІБ
    document.getElementById("check-name").textContent =
        document.getElementById("inp-last").value + " " +
        document.getElementById("inp-first").value;

    // телефон
    document.getElementById("check-phone").textContent =
        document.getElementById("inp-phone").value;

    const cart = JSON.parse(localStorage.getItem("cart") || "[]");
    const electronicCertificateOnly =
        isElectronicCertificateOnlyCart(cart);

    const checkCity = document.getElementById("check-city");
    const checkNp = document.getElementById("check-np");

    const checkCityRow = checkCity?.closest("p");
    const checkNpRow = checkNp?.closest("p");

    if (electronicCertificateOnly) {
        if (checkCityRow) {
            checkCityRow.style.display = "none";
        }

        if (checkNpRow) {
            checkNpRow.style.display = "none";
        }
    } else {
        if (checkCityRow) {
            checkCityRow.style.display = "";
        }

        if (checkNpRow) {
            checkNpRow.style.display = "";
        }

        if (checkCity) {
            checkCity.textContent =
                document.getElementById("np-city-input").value;
        }

        const npManual =
            document.getElementById("np-manual").value;

        const npSelect =
            document.getElementById("np-warehouse").value;

        if (checkNp) {
            checkNp.textContent =
                npManual ? npManual : npSelect;
        }
    }
    
    const orderNote = getOrderNoteFromSelectedOffer();
    const orderNoteRow = document.getElementById("check-order-note-row");
    const orderNoteEl = document.getElementById("check-order-note");

    if (orderNoteRow && orderNoteEl) {
        if (orderNote) {
            orderNoteEl.textContent = orderNote;
            orderNoteRow.style.display = "block";
        } else {
            orderNoteEl.textContent = "";
            orderNoteRow.style.display = "none";
        }
    }

    // тип оплати
    const payChecked = document.querySelector("input[name='pay']:checked");

    document.getElementById("check-pay-type").textContent =
        payChecked
            ? payChecked.value
            : "Оплачено сертифікатом";

    modal.style.display = "flex";
}

function closePaymentModal() {
    const modal = document.getElementById("payment-modal");
    if (modal) modal.style.display = "none";
}

/* ===================== GA4 PAYMENT CONTEXT ===================== */

async function getMonalGA4Context() {
    try {
        if (
            location.origin !== "https://monal.com.ua" ||
            localStorage.getItem("monal_cookie_consent") !== "accepted" ||
            typeof window.gtag !== "function"
        ) {
            return null;
        }

        function getGA4Field(field) {
            return new Promise(resolve => {
                const timer = setTimeout(() => resolve(null), 700);

                try {
                    window.gtag(
                        "get",
                        "G-87PVMWLBDF",
                        field,
                        value => {
                            clearTimeout(timer);
                            resolve(value || null);
                        }
                    );
                } catch (error) {
                    clearTimeout(timer);
                    resolve(null);
                }
            });
        }

        const [clientId, sessionId] = await Promise.all([
            getGA4Field("client_id"),
            getGA4Field("session_id")
        ]);

        if (
            !clientId ||
            localStorage.getItem("monal_cookie_consent") !== "accepted"
        ) {
            return null;
        }

        return {
            client_id: String(clientId),
            session_id: sessionId ? String(sessionId) : null
        };

    } catch (error) {
        console.warn("Monal GA4 context:", error);
        return null;
    }
}

let monalGA4ContextPending = false;

async function goToPayment() {
  if (!PAYMENT_CONTEXT || monalGA4ContextPending) return;

  const paymentContext = PAYMENT_CONTEXT;

  monalGA4ContextPending = true;

  let ga4Context;

  try {
    ga4Context = await getMonalGA4Context();
  } finally {
    monalGA4ContextPending = false;
  }

  if (PAYMENT_CONTEXT !== paymentContext) return;

  const userId = localStorage.getItem("user_id");

// 1) реєструємо замовлення
fetch("https://monal-mono-pay-production.up.railway.app/register-order", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    orderId: PAYMENT_CONTEXT.orderId,
    ga4Context: ga4Context,
    text: PAYMENT_CONTEXT.text,
    certificates: PAYMENT_CONTEXT.certificates || null,
    usedCertificates: PAYMENT_CONTEXT.usedCertificates || [],

    buyerName: PAYMENT_CONTEXT.buyerName || "",
    buyerPhone: PAYMENT_CONTEXT.buyerPhone || "",
    delivery: PAYMENT_CONTEXT.delivery || "",
    itemsText: PAYMENT_CONTEXT.itemsText || "",
    items: PAYMENT_CONTEXT.items || [],
    totalAmount: PAYMENT_CONTEXT.totalAmount || "",
    orderAmount: PAYMENT_CONTEXT.orderAmount || "",  
    paidAmount: PAYMENT_CONTEXT.paidAmount || "",
    dueAmount: PAYMENT_CONTEXT.dueAmount || "",
    paymentLabel: PAYMENT_CONTEXT.paymentLabel || "",
    orderNote: PAYMENT_CONTEXT.orderNote || "",
    focusProductDiscount: PAYMENT_CONTEXT.focusProductDiscount || 0,  
    personalDiscount: PAYMENT_CONTEXT.personalDiscount || 0,
    promoDiscount: PAYMENT_CONTEXT.promoDiscount || 0,
    certificateAmount: PAYMENT_CONTEXT.certificateAmount || 0,
    
    userId: PAYMENT_CONTEXT.userId || null,
    userEmail: PAYMENT_CONTEXT.userEmail || null,
    customerStatus: PAYMENT_CONTEXT.customerStatus || null,
    welcomeDiscountUsed: Boolean(PAYMENT_CONTEXT.welcomeDiscountUsed)  
  })
})

  .then(res => {
    if (!res.ok) throw new Error("register-order failed");

    // 2) є що платити → mono
    if (PAY_NOW_AMOUNT > 0) {
      startOnlinePayment(PAYMENT_CONTEXT.orderId, PAY_NOW_AMOUNT);
      return;
    }

    // 3) 0 грн → free order
    return fetch("https://monal-mono-pay-production.up.railway.app/send-free-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: PAYMENT_CONTEXT.orderId })
    })
    .then(res2 => {
      if (!res2.ok) throw new Error("send-free-order failed");
    })
    .then(async () => {
      await refreshStoredUserAfterOrder();  
      clearCart();
      closePaymentModal();

      const checkout = document.getElementById("checkout");
      if (checkout) {
        checkout.innerHTML = `
          <h2>Ваше замовлення №${PAYMENT_CONTEXT.orderId} оформлено.</h2>
          <p>Оплачено сертифікатом ✅</p>
        `;
      }
    });
  })
  .catch(err => {
    console.error(err);
    alert("Помилка оплати/відправки. Перевір консоль.");
  });
}

/* ===================== MONO ONLINE PAYMENT ===================== */
function startOnlinePayment(orderId, amount) {
    fetch("https://monal-mono-pay-production.up.railway.app/create-payment", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            orderId,
            amount,
            text: PAYMENT_CONTEXT.text
        })

    })
    .then(res => res.json())
.then(data => {
    const url = data?.pageUrl || data?.paymentUrl; // на всяк випадок
    if (url) {
        window.location.href = url;
        return;
    }
    console.error("Mono create-payment failed:", data);
    alert("Помилка створення оплати");
})

    .catch(err => {
        console.error("Payment request failed:", err);
    });
}

/* ===================== ОПЛАТА ЗАМОВЛЕННЯ ===================== */
function sendOrderToTelegram(ctx) {
    fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            chat_id: CHAT_ID,
            text: ctx.text,
            parse_mode: "Markdown"
        })
    }).then(() => {
        clearCart();
        document.getElementById("checkout").innerHTML =
            `<h2>Ваше замовлення №${ctx.orderId} оформлено.</h2>
             <p>Очікуйте дзвінок оператора.</p>`;
    });
}

/* ===================== INIT ===================== */

async function validateSelectedOfferInCart() {
    const cartList = document.getElementById("cart-list");
    if (!cartList) return;

    const user = JSON.parse(localStorage.getItem("monal_user") || "null");
    const selectedOffer = getSelectedOffer();

    if (!(user && user.id && selectedOffer && selectedOffer.id)) return;

    try {
        const res = await fetch(
            "https://monal-mono-pay-production.up.railway.app/api/personal-offers?userId=" + encodeURIComponent(user.id),
            { cache: "no-store" }
        );

        const data = await res.json();

        if (data.ok && Array.isArray(data.offers)) {
            const stillActive = data.offers.some(
                offer => Number(offer.id) === Number(selectedOffer.id)
            );

            if (!stillActive) {
                localStorage.removeItem("monal_selected_offer_" + user.id);

                if (selectedOffer.offer_type === "promo" || selectedOffer.promo_code) {
                    PROMO_CODE = "";
                    localStorage.removeItem("promo_code");
                }

                updateCartCount();
                renderCart();
            }
        }
    } catch (err) {
        console.error("VALIDATE SELECTED OFFER ERROR:", err);
    }
}

document.addEventListener("DOMContentLoaded", async () => {
    const isCartPage = Boolean(
        document.getElementById("cart-list")
    );

    if (isCartPage) {
        await loadPublicPromoCampaigns();
        await loadCartProductsCatalog();
        await validateSelectedOfferInCart();
    }

    await applyProductAvailabilityToPage();

    updateCartCount();
    renderCart();

    if (isCartPage) {
        const cart = JSON.parse(localStorage.getItem("cart") || "[]");
        trackMonalCartEvent("view_cart", cart);
    }

    if (typeof loadNPFromJSON === "function") {
        loadNPFromJSON();
    }

    const phoneInput = document.getElementById("inp-phone");
    if (phoneInput && typeof formatPhone === "function") {
        phoneInput.addEventListener("input", formatPhone);
    }

    if (isCartPage) {
        setInterval(() => {
            if (document.visibilityState === "visible") {
                validateSelectedOfferInCart();
            }
        }, 10000);
    }
});

/* ===== CLEAR CART AFTER MONO PAYMENT ===== */

document.addEventListener("DOMContentLoaded", async () => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get("status");    

    if (status === "success") {
        await refreshStoredUserAfterOrder();

        localStorage.removeItem("cart");

        const user = JSON.parse(localStorage.getItem("monal_user") || "null");
        if (user && user.id) {
            localStorage.removeItem("monal_selected_offer_" + user.id);
        }    

        if (typeof updateCartCount === "function") {
            updateCartCount();
        }

        window.history.replaceState({}, document.title, window.location.pathname);
    }
});

/* ===================== PROMO APPLY BUTTON ===================== */

document.addEventListener("DOMContentLoaded", () => {
    const promoInput = document.getElementById("promo-input");
    const promoBtn = document.getElementById("promo-apply-btn");
    const promoMessage = document.getElementById("promo-message");

    if (!promoInput || !promoBtn || !promoMessage) return;

    if (PROMO_CODE) {
        promoInput.value = PROMO_CODE;
    }

    promoBtn.addEventListener("click", async () => {
        const entered = promoInput.value.trim().toUpperCase();

        if (!entered) {
            promoMessage.textContent = "Введіть промокод";
            return;
        }

        const cart = JSON.parse(localStorage.getItem("cart")) || [];

        if (!cart.length) {
            promoMessage.textContent = "Спочатку додайте товари в кошик";
            return;
        }

        clearStoredPersonalPromoCodeData();

        const isOldPromo =
            PROMO &&
            Array.isArray(PROMO.codes) &&
            PROMO.codes.includes(entered);

        if (isOldPromo) {
            await refreshStoredUserAfterOrder();

            if (typeof isVipCustomerForCart === "function" && isVipCustomerForCart()) {
                PROMO_CODE = "";
                localStorage.removeItem("promo_code");
                clearStoredPersonalPromoCodeData();

                promoMessage.textContent =
                    "Для вашого статусу діє персональна знижка. Загальні промокоди не застосовуються.";

                renderCart();
                return;
            }

            if (!isPromoActive(entered)) {
                promoMessage.textContent = "Промокод наразі не активний";
                return;
            }

            const promoDetailsItem = typeof getPromoByCode === "function"
                ? getPromoByCode(entered)
                : null;

            let hasEligible = false;
            let eligibleSum = 0;

            cart.forEach(item => {
                const excluded = typeof isExcludedItem === "function"
                    ? isExcludedItem(item, promoDetailsItem?.exclusions || null)
                    : false;

                if (!excluded) {
                    hasEligible = true;
                    eligibleSum += Number(item.price) || 0;
                }
            });

            if (!hasEligible) {
                promoMessage.textContent = "Знижка не поширюється на товари з кошика";
                return;
            }

            const minOrderAmount = Number(promoDetailsItem?.minOrderAmount || 0);

            if (minOrderAmount > 0 && eligibleSum < minOrderAmount) {
                PROMO_CODE = "";
                localStorage.removeItem("promo_code");

                promoMessage.textContent =
                    `Для цього промокоду потрібна сума від ${minOrderAmount} грн без врахування сертифікатів`;

                renderCart();
                return;
            }

            const user = JSON.parse(localStorage.getItem("monal_user") || "null");
            if (user && user.id) {
                localStorage.removeItem("monal_selected_offer_" + user.id);
            }

            PROMO_CODE = entered;
            localStorage.setItem("promo_code", PROMO_CODE);

            promoMessage.textContent = "Знижка застосована";
            renderCart();
            return;
        }

        const user = JSON.parse(localStorage.getItem("monal_user") || "null");

        if (!user || !user.id) {
            PROMO_CODE = "";
            localStorage.removeItem("promo_code");
            clearStoredPersonalPromoCodeData();

            promoMessage.textContent =
                "Персональний промокод доступний тільки після входу в акаунт";

            renderCart();
            return;
        }

        promoMessage.textContent = "Перевіряю промокод…";

        try {
            const response = await fetch(
                "https://monal-mono-pay-production.up.railway.app/api/promo-code/check",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        userId: user.id,
                        promoCode: entered,
                        items: cart
                    })
                }
            );

            const data = await response.json();

            if (!data.ok || !data.valid) {
                PROMO_CODE = "";
                localStorage.removeItem("promo_code");
                clearStoredPersonalPromoCodeData();

                promoMessage.textContent =
                    data.message || data.error || "Невірний або неактивний промокод";

                renderCart();
                return;
            }

            localStorage.removeItem("monal_selected_offer_" + user.id);

            PROMO_CODE = entered;
            localStorage.setItem("promo_code", PROMO_CODE);

            setStoredPersonalPromoCodeData({
                userId: user.id,
                offerId: data.offerId || null,
                title: data.title || "",
                promoCode: entered,
                discountAmount: Number(data.discountAmount || 0),
                minOrderAmount: Number(data.minOrderAmount || 0),
                eligibleSum: Number(data.eligibleSum || 0)
            });

            promoMessage.textContent = data.message || "Знижка застосована";
            renderCart();

        } catch (err) {
            console.error("PERSONAL PROMO CHECK ERROR:", err);

            PROMO_CODE = "";
            localStorage.removeItem("promo_code");
            clearStoredPersonalPromoCodeData();

            promoMessage.textContent = "Помилка перевірки промокоду";
            renderCart();
        }
    });
});

function openGiftPackagingModal() {
    const modal = document.getElementById("gift-packaging-modal");

    if (!modal) return;

    modal.style.display = "flex";
    document.body.classList.add("gift-packaging-open");
}

function closeGiftPackagingModal() {
    const modal = document.getElementById("gift-packaging-modal");

    if (!modal) return;

    modal.style.display = "none";
    document.body.classList.remove("gift-packaging-open");
}

function addGiftPackagingToCart() {
    const cart = JSON.parse(localStorage.getItem("cart") || "[]");

    const alreadyAdded = cart.some(item => isGiftPackagingItem(item));

    if (!alreadyAdded) {
        cart.push({
            name: "Подарункове пакування Mōnal",
            price: 90,
            label: "",
            type: "gift_packaging",
            category_slug: "gift_packaging",
            quantity: 1
        });

        localStorage.setItem("cart", JSON.stringify(cart));

        trackMonalCartEvent("add_to_cart", [cart[cart.length - 1]]);
    }

    updateCartCount();
    renderCart();
    closeGiftPackagingModal();
}

document.addEventListener("DOMContentLoaded", function () {
    const giftPackagingModal = document.getElementById("gift-packaging-modal");

    if (!giftPackagingModal) return;

    giftPackagingModal.addEventListener("click", function (event) {
        if (event.target === giftPackagingModal) {
            closeGiftPackagingModal();
        }
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            closeGiftPackagingModal();
        }
    });
});

/* ===== MAKE CART FUNCTIONS GLOBAL (for onclick="...") ===== */
window.addToCart = addToCart;
window.addGiftPackagingToCart = addGiftPackagingToCart;
window.openGiftPackagingModal = openGiftPackagingModal;
window.closeGiftPackagingModal = closeGiftPackagingModal;
window.removeFromCart = removeFromCart;
window.clearCart = clearCart;
window.showCheckout = showCheckout;
window.submitOrder = submitOrder;

window.openPaymentModal = typeof openPaymentModal === "function" ? openPaymentModal : undefined;
window.closePaymentModal = typeof closePaymentModal === "function" ? closePaymentModal : undefined;
window.goToPayment = typeof goToPayment === "function" ? goToPayment : undefined;

window.applyCertificate = typeof applyCertificate === "function" ? applyCertificate : undefined;
