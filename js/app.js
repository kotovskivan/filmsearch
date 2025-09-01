"use strict";

const API_KEY = window.OMDB_API_KEY;
const BASE_URL = (window.OMDB_BASE_URL || "https://www.omdbapi.com/").replace(/\/+$/, "");

const queryInput = document.getElementById("query");
const clearBtn   = document.getElementById("clearBtn");
const resultsEl  = document.getElementById("results");
const statusEl   = document.getElementById("status");
const countEl    = document.getElementById("count");
const msgStack   = document.getElementById("messages");
const cardTpl    = document.getElementById("cardTpl");

let debounceTimer = null;
let activeController = null;
const DEBOUNCE_MS = 400;
const MIN_CHARS = 2;

function setBusy(isBusy) {
  resultsEl.setAttribute("aria-busy", String(isBusy));
}
function setStatus(text) {
  statusEl.textContent = text;
}
function setCount(n) {
  countEl.textContent = n ? `Знайдено: ${n}` : "";
}
function clearMessages() {
  msgStack.innerHTML = "";
}
function showMessage(type, text) {
  const div = document.createElement("div");
  div.className = type === "error" ? "error" : "empty";
  div.textContent = text;
  msgStack.appendChild(div);
}
function resetResults() {
  resultsEl.innerHTML = "";
  setCount(0);
  clearMessages();
}

function renderCard(item) {
  const node = cardTpl.content.firstElementChild.cloneNode(true);
  const poster = node.querySelector(".poster");
  const title  = node.querySelector(".title");
  const sub    = node.querySelector(".sub");
  const chips  = node.querySelector(".chips");

  if (item.Poster && item.Poster !== "N/A") {
    poster.src = item.Poster;
    poster.alt = `Постер: ${item.Title}`;
    poster.classList.remove("placeholder");
  } else {
    poster.src = "./assets/no-poster.svg";
    poster.alt = "Постер відсутній";
    poster.classList.add("placeholder");
  }

  title.textContent = item.Title || "Без назви";
  sub.textContent   = `${item.Year || "—"} • ${item.Type || "title"}`;

  chips.appendChild(makeChip(item.Type?.toUpperCase() || "TITLE"));
  if (item.Year && /^[0-9]{4}$/.test(item.Year)) {
    chips.appendChild(makeChip(`Year: ${item.Year}`));
  }
  if (item.imdbID) {
    chips.appendChild(makeChip(`ID: ${item.imdbID}`));
  }

  if (item.imdbID) {
    node.tabIndex = 0;
    node.role = "link";
    node.addEventListener("click", () => {
      window.open(`https://www.imdb.com/title/${item.imdbID}/`, "_blank", "noopener,noreferrer");
    });
    node.addEventListener("keypress", (e) => {
      if (e.key === "Enter") node.click();
    });
  }

  return node;
}
function makeChip(text) {
  const s = document.createElement("span");
  s.className = "chip";
  s.textContent = text;
  return s;
}

async function searchMovies(q) {
  if (!API_KEY || API_KEY === "YOUR_OMDB_API_KEY") {
    throw new Error("Не задано OMDb API key. Заповніть js/config.js");
  }
  const url = `${BASE_URL}/?apikey=${encodeURIComponent(API_KEY)}&s=${encodeURIComponent(q.trim())}&page=1`;

  if (activeController) activeController.abort();
  const controller = new AbortController();
  activeController = controller;

  setBusy(true);
  setStatus("Завантаження…");
  clearMessages();

  const t0 = performance.now();
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    if (controller.signal.aborted) return;

    setBusy(false);
    const ms = Math.max(1, Math.round(performance.now() - t0));
    if (data.Response === "True" && Array.isArray(data.Search)) {
      resultsEl.innerHTML = "";
      data.Search.forEach(item => resultsEl.appendChild(renderCard(item)));
      setCount(Number(data.totalResults || data.Search.length));
      setStatus(`Готово (${ms} мс)`);
      if (!data.Search.length) showMessage("empty", "Нічого не знайдено.");
    } else {
      resetResults();
      setStatus(`Готово (${ms} мс)`);
      showMessage("empty", data.Error || "Нічого не знайдено.");
    }
  } catch (err) {
    if (controller.signal.aborted) return;
    setBusy(false);
    resetResults();
    setStatus("Помилка");
    showMessage("error", `Помилка запиту: ${err.message}`);
  } finally {
    if (activeController === controller) activeController = null;
  }
}

function onInput() {
  const q = queryInput.value;
  if (q.trim().length < MIN_CHARS) {
    if (activeController) activeController.abort();
    setBusy(false);
    resetResults();
    setStatus(`Введіть щонайменше ${MIN_CHARS} символи…`);
    return;
  }
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => searchMovies(q), DEBOUNCE_MS);
}

function onClear() {
  queryInput.value = "";
  queryInput.focus();
  if (activeController) activeController.abort();
  setBusy(false);
  resetResults();
  setStatus(`Введіть щонайменше ${MIN_CHARS} символи…`);
}

function init() {
  queryInput.addEventListener("input", onInput);
  clearBtn.addEventListener("click", onClear);
  queryInput.focus();
  setStatus(`Введіть щонайменше ${MIN_CHARS} символи…`);
}
init();
