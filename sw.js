
const CACHE_NAME = "hookah-manager-v9";

const FILES = [
    "./",
    "./index.html",
    "./style.css",
    "./app.js",
    "./manifest.webmanifest",
    "./icon.svg",
    "./icon-180.png",
    "./icon-192.png",
    "./icon-512.png"
];


// Установка новой версии

self.addEventListener("install", event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);

        for (const file of FILES) {
            try {
                const request = new Request(file, {
                    cache: "no-store"
                });

                const response = await fetch(request);

                if (response.ok) {
                    await cache.put(file, response);
                }

            } catch (error) {
                console.error(
                    "Ошибка кеширования:",
                    file,
                    error
                );
            }
        }

        await self.skipWaiting();
    })());
});


// Активация новой версии

self.addEventListener("activate", event => {
    event.waitUntil((async () => {
        await self.clients.claim();
    })());
});


// Поиск файла в доступных версиях кеша

async function findCached(request) {
    const current = await caches.open(CACHE_NAME);
    const cached = await current.match(request);

    if (cached) {
        return cached;
    }

    const keys = await caches.keys();

    for (const key of keys.reverse()) {
        if (
            key.startsWith("hookah-manager-") &&
            key !== CACHE_NAME
        ) {
            const cache = await caches.open(key);
            const response = await cache.match(request);

            if (response) {
                return response;
            }
        }
    }

    return null;
}


// Загрузка свежих файлов с поддержкой офлайн-режима

self.addEventListener("fetch", event => {
    const request = event.request;
    const url = new URL(request.url);

    // Проверка версии напрямую через интернет

    if (url.pathname.endsWith("/version.json")) {
        event.respondWith(
            fetch(request, { cache: "no-store" })
        );

        return;
    }

    if (
        request.method !== "GET" ||
        url.origin !== self.location.origin ||
        !url.href.startsWith(self.registration.scope)
    ) {
        return;
    }

    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);

        try {

const controller = new AbortController();

const timeout = setTimeout(() => {
    controller.abort();
}, 5000);

let response;

try {
    response = await fetch(request, {
        cache: "no-store",
        signal: controller.signal
    });
} finally {
    clearTimeout(timeout);
}


            if (response.ok) {
                await cache.put(
                    request,
                    response.clone()
                );

                return response;
            }

            const cached = await findCached(request);

            return cached || response;

        } catch (error) {
            const cached = await findCached(request);

            if (cached) {
                return cached;
            }

            if (request.mode === "navigate") {
                const page = await findCached(
                    "./index.html"
                );

                if (page) {
                    return page;
                }
            }

            return new Response(
                "Нет подключения к интернету",
                {
                    status: 503,
                    headers: {
                        "Content-Type":
                            "text/plain; charset=UTF-8"
                    }
                }
            );
        }
    })());
});


// Получение фоновых уведомлений

self.addEventListener("push", event => {
    let data = {};

    try {
        data = event.data ? event.data.json() : {};
    } catch (error) {
        data = {};
    }

    const title = data.title || "Hookah Manager";

    const options = {
        body: data.body || "Проверьте состояние столиков",
        icon: "./icon.svg",
        tag: data.tag || "hookah-notification",
        data: {
            url: "./index.html"
        }
    };

    event.waitUntil(
        self.registration.showNotification(
            title,
            options
        )
    );
});


// Открытие приложения через уведомление

self.addEventListener("notificationclick", event => {
    event.notification.close();

    const url = new URL(
        "./index.html",
        self.registration.scope
    ).href;

    event.waitUntil((async () => {
        const clients = await self.clients.matchAll({
            type: "window",
            includeUncontrolled: true
        });

        for (const client of clients) {
            if (
                client.url.startsWith(
                    self.registration.scope
                ) &&
                "focus" in client
            ) {
                return client.focus();
            }
        }

        return self.clients.openWindow(url);
    })());
});
