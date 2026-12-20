(function () {
    const data = document.getElementById("monal-product-data");

    if (!data) return;

    const product = JSON.parse(data.textContent);
    const buy = document.getElementById("monal-product-buy");
    const price = document.getElementById("monal-product-price");
    const stock = document.getElementById("monal-product-stock");
    const status = document.getElementById("monal-product-status");
    const photo = document.getElementById("monal-product-photo");
    const schema = document.getElementById("monal-product-schema");

    document.querySelectorAll(".monal-product-thumb").forEach(button => {
        button.addEventListener("click", () => {
            photo.src = button.dataset.image;
        });
    });

    if (location.origin !== "https://monal.com.ua") {
        status.textContent = "Тестовий перегляд. Купівля стане доступною на сайті.";
        return;
    }

    const API = "https://monal-mono-pay-production.up.railway.app/api/site-catalog";

    let live = null;

    /* ===================== CURRENT PRODUCT DATA ===================== */

    async function request(endpoint) {
        const response = await fetch(API + "/" + endpoint, {
            cache: "no-store",
            signal: AbortSignal.timeout(15000)
        });

        const data = await response.json();

        if (
            !response.ok ||
            data.ok !== true ||
            !Array.isArray(data.products)
        ) {
            throw new Error(endpoint);
        }

        return data.products.find(row =>
            Number(row.products_catalog_id) === product.id
        ) || null;
    }

    async function refresh() {
        const endpoints = product.source === "staff"
            ? ["published", "static-index"]
            : ["static-index", "published"];

        const row = await request(endpoints[0]) ||
            await request(endpoints[1]);

        if (!row) {
            live = null;
            stock.textContent = "Товар недоступний";
            status.textContent = "Позиція більше не доступна для замовлення.";
            schema.remove();

            return false;
        }

        const amount = Number(row.price);

        if (!Number.isFinite(amount) || amount <= 0) {
            throw new Error("Некоректна ціна");
        }

        live = row;

        price.textContent =
            new Intl.NumberFormat("uk-UA").format(amount) + " ₴";

        stock.textContent = row.is_in_stock === true
            ? "В наявності"
            : "Немає в наявності";

        const currentSchema = JSON.parse(schema.textContent);

        currentSchema.offers.price = amount.toFixed(2);

        currentSchema.offers.availability = row.is_in_stock === true
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock";

        if (!schema.isConnected) {
            document.head.appendChild(schema);
        }

        schema.textContent = JSON.stringify(currentSchema);

        return row.is_in_stock === true;
    }

    /* ===================== LOAD SITE SCRIPTS ===================== */

    function loadScript(src) {
        return new Promise((resolve, reject) => {
            const script = document.createElement("script");

            script.src = src;
            script.onload = resolve;
            script.onerror = reject;

            document.head.appendChild(script);
        });
    }

    /* ===================== GOOGLE ANALYTICS ===================== */

    function track(event, amount) {
        if (typeof window.gtag !== "function") return;

        window.gtag("event", event, {
            send_to: "G-87PVMWLBDF",
            currency: "UAH",
            value: amount,

            items: [{
                item_id: typeof window.getMonalAnalyticsItemId === "function"
                    ? window.getMonalAnalyticsItemId(product.id)
                    : product.item_id,
                item_name: product.title,
                item_brand: "Monal",
                item_category: product.category_slug,
                price: amount,
                quantity: 1
            }]
        });
    }

    /* ===================== INITIALIZATION ===================== */

    async function init() {
        window.dataLayer = window.dataLayer || [];

        window.gtag = function () {
            window.dataLayer.push(arguments);
        };

        window.gtag("consent", "default", {
            ad_storage: "denied",
            analytics_storage: "denied",
            ad_user_data: "denied",
            ad_personalization: "denied",
            functionality_storage: "granted",
            security_storage: "granted",
            wait_for_update: 500
        });

        window.gtag("js", new Date());
        window.gtag("config", "AW-17895832671");
        window.gtag("config", "G-87PVMWLBDF");

        loadScript(
            "https://www.googletagmanager.com/gtag/js?id=AW-17895832671"
        ).catch(console.error);

        loadScript("/cookie-consent.js").catch(console.error);

        try {
            const [available] = await Promise.all([
                refresh(),
                loadScript("/cart.js")
            ]);

            if (live) {
                track("view_item", Number(live.price));
            }

            if (available) {
                buy.disabled = false;
                status.textContent = "";
            } else if (live) {
                status.textContent = "Товар тимчасово відсутній.";
            }
        } catch (error) {
            console.error(error);

            status.textContent =
                "Не вдалося перевірити товар. Оновіть сторінку.";
        }
    }

    /* ===================== ADD TO CART ===================== */

    buy.addEventListener("click", async () => {
        if (buy.disabled) return;

        buy.disabled = true;
        status.textContent = "Перевіряємо наявність…";

        try {
            const previousPrice = Number(live?.price);

            if (!await refresh()) {
                status.textContent =
                    "Товар недоступний для замовлення.";

                return;
            }

            const amount = Number(live.price);

            if (amount !== previousPrice) {
                status.textContent =
                    "Ціну оновлено. Натисніть кнопку ще раз.";

                buy.disabled = false;

                return;
            }

            if (typeof window.addToCart !== "function") {
                throw new Error("Кошик не завантажений");
            }

            const before = JSON.parse(
                localStorage.getItem("cart") || "[]"
            ).length;

            await window.addToCart(
                product.cart_name,
                amount,
                product.cart_label,
                null,
                {
                    image: product.images[0],
                    product_id: product.id,
                    product_key: live.product_key,
                    category_slug: live.category_slug
                }
            );

            const cart = JSON.parse(
                localStorage.getItem("cart") || "[]"
            );

            if (
                cart.length !== before + 1 ||
                Number(cart[cart.length - 1]?.product_id) !== product.id
            ) {
                throw new Error("Товар не додано");
            }

            const count = "(" + cart.length + ")";

            [
                "shell-cart-count",
                "shell-burger-cart-count"
            ].forEach(id => {
                const element = document.getElementById(id);

                if (element) {
                    element.textContent = count;
                }
            });

            status.textContent = "Додано в кошик";
            buy.disabled = false;

        } catch (error) {
            console.error(error);

            status.textContent =
                "Не вдалося додати товар. Оновіть сторінку.";

            buy.disabled = false;
        }
    });

    init();
})();
