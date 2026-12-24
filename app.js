
const storageKey = "hookah_manager_v1";

const namesStorageKey = "hookah_table_names_v1";

let tableNames = {};

function loadTableNames() {
    try {
        const saved = JSON.parse(
            localStorage.getItem(namesStorageKey) || "{}"
        );

        for (let number = 1; number <= 29; number++) {
            const name = saved?.[number];

            if (
                typeof name === "string" &&
                name.trim() &&
                name.length <= 30
            ) {
                tableNames[number] = name.trim();
            }
        }

    } catch (error) {
        console.error("Ошибка загрузки названий:", error);
    }
}

function getTableName(number) {
    return tableNames[number] || `Столик №${number}`;
}

function getShortTableName(number) {
    return tableNames[number] || `№ ${number}`;
}

function saveTableNames() {
    localStorage.setItem(
        namesStorageKey,
        JSON.stringify(tableNames)
    );
}

function escapeHtml(value) {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

loadTableNames();


let tables = {};
let buttons = {};
let selected = 1;
let soundEnabled = false;
let audioContext = null;
let storageErrorShown = false;

for (let i = 1; i <= 29; i++) {
    tables[i] = null;
}

const coalInput = document.getElementById("coal-input");
const hookahInput = document.getElementById("hookah-input");

const startButton = document.getElementById("start-button");
const coalButton = document.getElementById("coal-button");
const clearButton = document.getElementById("clear-button");

const coalTimer = document.getElementById("coal-timer");
const hookahTimer = document.getElementById("hookah-timer");

const tableName = document.getElementById("table-name");
const statusText = document.getElementById("status");
const elapsed = document.getElementById("elapsed");

const soundButton = document.getElementById("sound-button");
const resetButton = document.getElementById("reset-button");


// Сохранение и восстановление данных

function saveData() {
    try {
        localStorage.setItem(storageKey, JSON.stringify({
            tables: tables,
            selected: selected,
            soundEnabled: soundEnabled
        }));

    } catch (error) {
        console.error("Ошибка сохранения:", error);

        if (!storageErrorShown) {
            storageErrorShown = true;
            alert("Не удалось сохранить данные. Не закрывайте программу.");
        }
    }
}


function loadData() {
    try {
        const saved = localStorage.getItem(storageKey);

        if (!saved) {
            return;
        }

        const data = JSON.parse(saved);

        for (let i = 1; i <= 29; i++) {
            const table = data.tables?.[i];

            if (
                table &&
                Number.isFinite(table.start) &&
                Number.isFinite(table.coal) &&
                Number.isFinite(table.hookah) &&
                Number.isFinite(table.interval) &&
                table.interval > 0
            ) {
                tables[i] = table;
            }
        }

        if (
            Number.isInteger(data.selected) &&
            data.selected >= 1 &&
            data.selected <= 29
        ) {
            selected = data.selected;
        }

        soundEnabled = data.soundEnabled === true;

    } catch (error) {
        console.error("Ошибка загрузки:", error);
    }
}


// Форматирование времени

function formatTime(milliseconds) {
    const total = Math.max(0, Math.ceil(milliseconds / 1000));

    const hours = Math.floor(total / 3600);
    const minutes = Math.floor(total / 60) % 60;
    const seconds = total % 60;

    const mm = String(minutes).padStart(2, "0");
    const ss = String(seconds).padStart(2, "0");

    if (hours > 0) {
        return `${hours}:${mm}:${ss}`;
    }

    return `${mm}:${ss}`;
}


// Создание столиков

function createTables() {
    const mainHall = document.getElementById("main-hall");
    const privateRoom = document.getElementById("private-room");

    for (let number = 1; number <= 29; number++) {
        const button = document.createElement("button");

        button.className = "table free";
        button.type = "button";

        button.addEventListener("click", () => {
            selectTable(number);
        });

        if (number <= 25) {
            mainHall.appendChild(button);
        } else {
            privateRoom.appendChild(button);
        }

        buttons[number] = button;
    }
}


function selectTable(number) {
    selected = number;

    const table = tables[number];

    if (table) {
        coalInput.value = table.interval / 60000;

        hookahInput.value =
            (table.hookah - table.start) / 60000;
    } else {
        coalInput.value = 20;
        hookahInput.value = 90;
    }

    saveData();
    updateInterface();
}


// Запуск таймеров

function startTimer() {
    if (tables[selected] !== null) {
        return;
    }

    const coal = Number(coalInput.value);
    const hookah = Number(hookahInput.value);

    if (
        !Number.isInteger(coal) ||
        !Number.isInteger(hookah) ||
        coal <= 0 ||
        hookah <= 0 ||
        coal > 10080 ||
        hookah > 10080
    ) {
        alert("Введите целое количество минут от 1 до 10080.");
        return;
    }

    if (coal >= hookah) {
        alert("Время замены углей должно быть меньше времени кальяна.");
        return;
    }

    const now = Date.now();

    tables[selected] = {
        start: now,
        coal: now + coal * 60000,
        hookah: now + hookah * 60000,
        interval: coal * 60000,
        coalNotified: false,
        hookahNotified: false
    };

    saveData();
    updateInterface();
}


// Замена углей

function replaceCoal() {
    const table = tables[selected];

    if (!table || Date.now() >= table.hookah) {
        return;
    }

    table.coal = Date.now() + table.interval;
    table.coalNotified = false;

    saveData();
    updateInterface();
}


// Освобождение столика

function clearTable() {
    if (!tables[selected]) {
        return;
    }

    const answer = confirm(
        `Освободить «${getTableName(selected)}»?`
    );

    if (!answer) {
        return;
    }

    tables[selected] = null;

    saveData();
    selectTable(selected);
}


// Завершение смены

function resetShift() {
    const answer = confirm(
        "Завершить смену? Все активные таймеры будут сброшены."
    );

    if (!answer) {
        return;
    }

    for (let i = 1; i <= 29; i++) {
        tables[i] = null;
    }

    saveData();
    selectTable(1);
}


// Звуковые уведомления

function updateSoundButton() {
    soundButton.textContent = soundEnabled
        ? "Звук: включён"
        : "Звук: выключен";
}


async function toggleSound() {
    if (soundEnabled) {
        soundEnabled = false;

    } else {
        try {
            const AudioClass =
                window.AudioContext || window.webkitAudioContext;

            if (!AudioClass) {
                throw new Error("Web Audio не поддерживается");
            }

            if (!audioContext) {
                audioContext = new AudioClass();
            }

            await audioContext.resume();

            soundEnabled = true;
            playSound(false);

        } catch (error) {
            soundEnabled = false;
            alert("Не удалось включить звук.");
        }
    }

    updateSoundButton();
    saveData();
}


function playSound(urgent) {
    if (
        !soundEnabled ||
        !audioContext ||
        audioContext.state !== "running" ||
        document.hidden
    ) {
        return false;
    }

    const count = urgent ? 3 : 2;
    const now = audioContext.currentTime;

    for (let i = 0; i < count; i++) {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        const start = now + i * 0.3;

        oscillator.type = "sine";
        oscillator.frequency.value = urgent ? 950 : 650;

        gain.gain.setValueAtTime(0.15, start);

        gain.gain.exponentialRampToValueAtTime(
            0.001,
            start + 0.22
        );

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        oscillator.start(start);
        oscillator.stop(start + 0.23);
    }

    return true;
}


function unlockAudio() {
    if (!soundEnabled) {
        return;
    }

    try {
        const AudioClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioClass) {
            return;
        }

        if (!audioContext) {
            audioContext = new AudioClass();
        }

        if (audioContext.state !== "running") {
            audioContext.resume()
                .then(updateInterface)
                .catch(console.error);
        }

    } catch (error) {
        console.error(error);
    }
}


// Обновление столиков

function updateInterface() {
    const now = Date.now();

    let occupied = 0;
    let dataChanged = false;

    for (let number = 1; number <= 29; number++) {
        const table = tables[number];
        const button = buttons[number];

        let color = "free";
        let text = `<strong>${escapeHtml(getShortTableName(number))}</strong><span>Свободен</span>`;

        if (table) {
            occupied++;

            const coal = table.coal - now;
            const hookah = table.hookah - now;

            if (hookah <= 0) {
                color = "danger";

                text = `
                    <strong>${escapeHtml(getShortTableName(number))}</strong>
                    <span>ЗАБРАТЬ</span>
                `;

                if (!table.hookahNotified && playSound(true)) {
                    table.hookahNotified = true;
                    dataChanged = true;
                }

            } else if (coal <= 0) {
                color = "warning";

                text = `
                    <strong>${escapeHtml(getShortTableName(number))}</strong>
                    <span>УГЛИ!</span>
                    <span>К: ${formatTime(hookah)}</span>
                `;

                if (!table.coalNotified && playSound(false)) {
                    table.coalNotified = true;
                    dataChanged = true;
                }

            } else {
                color = "active";

                text = `
                    <strong>${escapeHtml(getShortTableName(number))}</strong>
                    <span>У: ${formatTime(coal)}</span>
                    <span>К: ${formatTime(hookah)}</span>
                `;
            }
        }

        const className =
            `table ${color}${number === selected ? " selected" : ""}`;

        if (button.className !== className) {
            button.className = className;
        }

        if (button.dataset.content !== text) {
            button.innerHTML = text;
            button.dataset.content = text;
        }
    }

    document.getElementById("free-count").textContent =
        `Свободно: ${29 - occupied}`;

    document.getElementById("active-count").textContent =
        `Занято: ${occupied}`;

    updateSelectedTable(now);

    if (dataChanged) {
        saveData();
    }
}


// Панель выбранного столика

function updateSelectedTable(now) {
    const table = tables[selected];

    tableName.textContent = getTableName(selected);

    if (!table) {
        coalTimer.textContent = "00:00";
        hookahTimer.textContent = "00:00";

        coalTimer.style.color = "#ffffff";
        hookahTimer.style.color = "#ffffff";

        elapsed.textContent = "Прошло: 00:00";

        statusText.textContent = "Столик свободен";
        statusText.style.color = "#a0a9b8";

        startButton.disabled = false;
        coalButton.disabled = true;
        clearButton.disabled = true;

        coalInput.disabled = false;
        hookahInput.disabled = false;

        return;
    }

    const coal = table.coal - now;
    const hookah = table.hookah - now;

    coalTimer.textContent = formatTime(coal);
    hookahTimer.textContent = formatTime(hookah);

    coalTimer.style.color =
        coal <= 0 ? "#c17b16" : "#ffffff";

    hookahTimer.style.color =
        hookah <= 0 ? "#b83240" : "#ffffff";

    elapsed.textContent =
        `Прошло: ${formatTime(now - table.start)}`;

    startButton.disabled = true;
    coalButton.disabled = hookah <= 0;
    clearButton.disabled = false;

    coalInput.disabled = true;
    hookahInput.disabled = true;

    if (hookah <= 0) {
        statusText.textContent = "ПОРА ЗАБРАТЬ КАЛЬЯН";
        statusText.style.color = "#ff5869";

    } else if (coal <= 0) {
        statusText.textContent = "ПОРА ЗАМЕНИТЬ УГЛИ";
        statusText.style.color = "#ffb347";

    } else {
        statusText.textContent = "Столик обслуживается";
        statusText.style.color = "#48d597";
    }
}


// Запуск программы

loadData();
createTables();
selectTable(selected);
updateSoundButton();

startButton.addEventListener("click", startTimer);
coalButton.addEventListener("click", replaceCoal);
clearButton.addEventListener("click", clearTable);

soundButton.addEventListener("click", toggleSound);
resetButton.addEventListener("click", resetShift);

document.addEventListener("pointerdown", unlockAudio);

setInterval(updateInterface, 250);

document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
        updateInterface();
    } else {
        saveData();
    }
});

window.addEventListener("focus", updateInterface);
window.addEventListener("pageshow", updateInterface);
window.addEventListener("pagehide", saveData);



// Подключение автономного режима и обновлений

if ("serviceWorker" in navigator) {

    let reloading = false;

    navigator.serviceWorker.addEventListener(
        "controllerchange", () => {

            if (reloading) return;

            reloading = true;

            saveData();

            window.location.reload();
        }
    );

    window.addEventListener("load", async () => {

        try {
            const registration =
                await navigator.serviceWorker.register(
                    "./sw.js",
                    {
                        updateViaCache: "none"
                    }
                );

            await registration.update();

        } catch (error) {
            console.error(
                "Ошибка Service Worker:",
                error
            );
        }
    });
}


// Системные уведомления

const PUSH_SERVER =
    "https://hookah-notifications.maks-pukhov.workers.dev";

const pushButton = document.getElementById("push-button");
const pushStorageKey = "hookah_push_device_v1";

function decodePublicKey(value) {
    const padding = "=".repeat((4 - value.length % 4) % 4);

    const base64 = (value + padding)
        .replace(/-/g, "+")
        .replace(/_/g, "/");

    return Uint8Array.from(
        atob(base64),
        character => character.charCodeAt(0)
    );
}

function getPushDevice() {
    try {
        return JSON.parse(localStorage.getItem(pushStorageKey));
    } catch {
        return null;
    }
}

async function updatePushButton() {
    const device = getPushDevice();

    pushButton.textContent =
        device &&
        "Notification" in window &&
        Notification.permission === "granted"
            ? "Уведомления: подключены"
            : "Уведомления: выключены";
}

async function enablePushNotifications() {
    if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
    ) {
        alert(
            "На iPhone добавьте приложение на экран «Домой» " +
            "и откройте его через созданную иконку."
        );
        return;
    }

    pushButton.disabled = true;

    try {
        const permission = await Notification.requestPermission();

        if (permission !== "granted") {
            alert("Разрешите уведомления в настройках устройства.");
            return;
        }

        const registration = await navigator.serviceWorker.ready;

        let subscription =
            await registration.pushManager.getSubscription();

        if (subscription && getPushDevice()) {
            alert("Устройство уже подключено.");
            return;
        }

        const keyResponse = await fetch(
            `${PUSH_SERVER}/public-key`
        );

        if (!keyResponse.ok) {
            throw new Error("Сервер недоступен");
        }

        const { publicKey } = await keyResponse.json();

        if (subscription) {
            await subscription.unsubscribe();
        }

        subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: decodePublicKey(publicKey)
        });

        const response = await fetch(`${PUSH_SERVER}/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(subscription.toJSON())
        });

        const device = await response.json();

        if (!response.ok) {
            throw new Error(device.error || "Ошибка подключения");
        }

        localStorage.setItem(
            pushStorageKey,
            JSON.stringify(device)
        );

        alert("Устройство успешно подключено!");

    } catch (error) {
        console.error("Ошибка уведомлений:", error);
        alert("Не удалось подключить уведомления: " + error.message);

    } finally {
        pushButton.disabled = false;
        updatePushButton();
    }
}

pushButton.addEventListener("click", enablePushNotifications);

updatePushButton();

// Синхронизация таймеров с сервером

const syncVersionKey = "hookah_sync_version_v1";

let syncRunning = false;
let syncPending = true;
let lastSyncedSnapshot = null;

function buildNotifications() {
    const notifications = [];

    for (let number = 1; number <= 29; number++) {
        const table = tables[number];

        if (!table) {
            continue;
        }

        const name = getTableName(number);

        if (table.coal < table.hookah) {
            notifications.push({
                tableNumber: number,
                tableName: name,
                type: "coal",
                sendAt: table.coal
            });
        }

        notifications.push({
            tableNumber: number,
            tableName: name,
            type: "hookah",
            sendAt: table.hookah
        });
    }

    return notifications;
}


function nextSyncVersion(minimum = 0) {
    const previous =
        Number(localStorage.getItem(syncVersionKey)) || 0;

    const version = Math.max(
        Date.now(),
        previous + 1,
        minimum + 1
    );

    localStorage.setItem(
        syncVersionKey,
        String(version)
    );

    return version;
}


async function syncNotifications() {
    if (syncRunning || !syncPending) {
        return;
    }

    const device = getPushDevice();

    if (
        !device?.deviceId ||
        !device?.token ||
        !navigator.onLine
    ) {
        return;
    }

    syncRunning = true;

    try {
        const notifications = buildNotifications();
        const snapshot = JSON.stringify(notifications);

        if (snapshot === lastSyncedSnapshot) {
            syncPending = false;
            return;
        }

        let version = nextSyncVersion();

        async function send() {
            return fetch(`${PUSH_SERVER}/sync`, {
                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${device.token}`
                },

                body: JSON.stringify({
                    deviceId: device.deviceId,
                    version,
                    notifications
                }),

                
            });
        }

        let response = await send();

        if (response.status === 409) {
            const conflict = await response.json();

            version = nextSyncVersion(
                Number(conflict.version) || 0
            );

            response = await send();
        }

        if (!response.ok) {
            throw new Error(
                `Ошибка синхронизации: ${response.status}`
            );
        }

        lastSyncedSnapshot = snapshot;

        syncPending =
            JSON.stringify(buildNotifications()) !== snapshot;

        console.log("Таймеры синхронизированы");

    } catch (error) {
    syncPending = true;

    pushButton.textContent =
        "Ошибка: " + error.message;

    console.error(
        "Ошибка синхронизации:",
        error
    );

    } finally {
        syncRunning = false;
    }
}


function requestSync() {
    syncPending = true;
    syncNotifications();
}


// Синхронизация после действий сотрудника

startButton.addEventListener("click", requestSync);

coalButton.addEventListener("click", requestSync);

clearButton.addEventListener("click", requestSync);

resetButton.addEventListener("click", requestSync);


// Повторная синхронизация после подключения уведомлений

pushButton.addEventListener("click", () => {
    syncPending = true;
});


// Восстановление соединения

window.addEventListener("online", requestSync);

window.addEventListener("focus", requestSync);

window.addEventListener("pageshow", requestSync);

document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
        requestSync();
    }
});


// Повторная попытка при временной ошибке

setInterval(syncNotifications, 5000);


// Первоначальная синхронизация

requestSync();


const APP_VERSION = "1.3";

let checkingUpdate = false;

document.querySelector("footer p").textContent =
    `Hookah Manager v${APP_VERSION}`;

async function checkForUpdates(manual = false) {
    if (checkingUpdate) return;

    checkingUpdate = true;

    try {
        const response = await fetch(
            "./version.json",
            { cache: "no-store" }
        );

        if (!response.ok) {
            throw new Error("Сервер недоступен");
        }

        const data = await response.json();

        if (data.version === APP_VERSION) {
            if (manual) {
                alert("Установлена последняя версия.");
            }

            return;
        }

        saveData();

        if ("serviceWorker" in navigator) {
            const registration =
                await navigator.serviceWorker.getRegistration();

            if (registration) {
                await registration.update();
            }
        }

        if (manual) {
    alert("Обновление обнаружено. Проверяем новую версию.");
}

    } catch (error) {
        console.error("Ошибка обновления:", error);

        if (manual) {
            alert("Не удалось проверить обновления.");
        }

    } finally {
        checkingUpdate = false;
    }
}

const updateButton = document.createElement("button");

updateButton.textContent = "Проверить обновления";

updateButton.addEventListener("click", () => {
    checkForUpdates(true);
});

document.querySelector("footer").appendChild(updateButton);

window.addEventListener("online", () => {
    checkForUpdates();
});

document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
        checkForUpdates();
    }
});

setInterval(checkForUpdates, 60000);

checkForUpdates();

 // Переименование столиков

function renameTable() {
    const number = selected;

    const answer = prompt(
        "Введите новое название столика.\n" +
        "Максимум 30 символов.\n" +
        "Оставьте поле пустым для восстановления стандартного названия.",
        getTableName(number)
    );

    if (answer === null) {
        return;
    }

    const name = answer.trim();

    if (name.length > 30) {
        alert("Название не должно превышать 30 символов.");
        return;
    }

    const previousNames = { ...tableNames };

    if (name === "") {
        delete tableNames[number];
    } else {
        tableNames[number] = name;
    }

    try {
        saveTableNames();
    } catch (error) {
        tableNames = previousNames;
        alert("Не удалось сохранить название.");
        return;
    }

    updateInterface();
    requestSync();
}

const renameButton = document.createElement("button");

renameButton.id = "rename-button";
renameButton.type = "button";
renameButton.textContent = "✎";
renameButton.title = "Переименовать столик";

renameButton.setAttribute(
    "aria-label",
    "Переименовать столик"
);

renameButton.addEventListener("click", renameTable);

const tableTitleRow = document.createElement("div");

tableTitleRow.className = "table-title-row";

tableName.before(tableTitleRow);

tableTitleRow.appendChild(tableName);
tableTitleRow.appendChild(renameButton);
