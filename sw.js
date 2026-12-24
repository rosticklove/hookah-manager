const CACHE_NAME = "hookah-manager-v6";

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

// Сохранение файлов приложения

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(FILES))
            .then(() => self.skipWaiting())
    );
});


// Удаление старых версий кеша

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys()
            .then(keys => {
                return Promise.all(
                    keys
                        .filter(key =>
                            key.startsWith("hookah-manager-") &&
                            key !== CACHE_NAME
                        )
                        .map(key => caches.delete(key))
                );
            })
            .then(() => self.clients.claim())
    );
});


// Автономная загрузка приложения

self.addEventListener("fetch", event => {
    const request = event.request;

    if (
        request.method !== "GET" ||
        new URL(request.url).origin !== self.location.origin
    ) {
        return;
    }

    event.respondWith(
        caches.open(CACHE_NAME).then(async cache => {
            const cached = await cache.match(request);

            if (cached) {
                return cached;
            }

            try {
                const response = await fetch(request);

                if (response.ok) {
                    await cache.put(request, response.clone());
                }

                return response;

            } catch (error) {
                if (request.mode === "navigate") {
                    const page = await cache.match("./index.html");

                    if (page) {
                        return page;
                    }
                }

                return new Response("Нет подключения к интернету", {
                    status: 503,
                    headers: {
                        "Content-Type": "text/plain; charset=UTF-8"
                    }
                });
            }
        })
    );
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
        self.registration.showNotification(title, options)
    );
});


// Открытие программы при нажатии на уведомление

self.addEventListener("notificationclick", event => {
    event.notification.close();

    const url = new URL(
        "./index.html",
        self.registration.scope
    ).href;

    event.waitUntil(
        self.clients.matchAll({
            type: "window",
            includeUncontrolled: true
        }).then(clients => {
            for (const client of clients) {
                if (
                    client.url.startsWith(self.registration.scope) &&
                    "focus" in client
                ) {
                    return client.focus();
                }
            }

            return self.clients.openWindow(url);
        })
    );
});
