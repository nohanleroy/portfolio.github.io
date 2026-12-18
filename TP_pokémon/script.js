/* Pokédex Archives — chargement dynamique via PokéAPI */
"use strict";

const API = "https://pokeapi.co/api/v2";
const CACHE_KEY = "pokedex-archives-data-v3";
const CACHE_TTL = 24 * 60 * 60 * 1000;
const CONCURRENCY = 14;

const generationNames = {
  1: "Kanto", 2: "Johto", 3: "Hoenn", 4: "Sinnoh", 5: "Unys",
  6: "Kalos", 7: "Alola", 8: "Galar & Hisui", 9: "Paldea", 10: "Nouveautés annoncées"
};
const typeNames = {
  normal:"Normal", fire:"Feu", water:"Eau", electric:"Électrik", grass:"Plante",
  ice:"Glace", fighting:"Combat", poison:"Poison", ground:"Sol", flying:"Vol",
  psychic:"Psy", bug:"Insecte", rock:"Roche", ghost:"Spectre", dragon:"Dragon",
  dark:"Ténèbres", steel:"Acier", fairy:"Fée"
};
const typeOrder = Object.keys(typeNames);
const typeClass = t => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z]/g,"");

const grid = document.getElementById("generation-groups");
const searchInput = document.getElementById("search-name");
const generationFilter = document.getElementById("filter-generation");
const categoryFilter = document.getElementById("filter-category");
const formFilter = document.getElementById("filter-form");
const typeChips = document.getElementById("type-chips");
const resultsLabel = document.getElementById("results-label");
const totalCount = document.getElementById("total-count");
const emptyState = document.getElementById("empty-state");
const dialog = document.getElementById("pokemon-dialog");
const dialogContent = document.getElementById("dialog-content");
const loadStatus = document.getElementById("load-status");
const loadMessage = document.getElementById("load-message");

let pokemon = [];
let selectedTypes = new Set();
let typeMode = "any";
let isLoading = false;

function normaliser(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function slugToLabel(slug) {
  return slug.split("-").slice(1).map(x => x.charAt(0).toUpperCase() + x.slice(1)).join(" ");
}
function classifyForm(name, isDefault) {
  if (isDefault) return { formType: "base", formLabel: "Forme normale" };
  const n = name.toLowerCase();
  if (/-alola$/.test(n)) return { formType: "regional", formLabel: "Forme d'Alola" };
  if (/-galar$/.test(n)) return { formType: "regional", formLabel: "Forme de Galar" };
  if (/-hisui$/.test(n)) return { formType: "regional", formLabel: "Forme de Hisui" };
  if (/-paldea$/.test(n)) return { formType: "regional", formLabel: "Forme de Paldea" };
  if (n.includes("-mega")) return { formType: "mega", formLabel: "Méga-évolution" };
  if (n.includes("-gmax")) return { formType: "gigantamax", formLabel: "Gigamax" };
  return { formType: "other", formLabel: "Forme alternative" };
}
function frenchName(species) {
  const found = (species.names || []).find(x => x.language?.name === "fr");
  if (found) return found.name;
  return species.name.split("-").map(x => x.charAt(0).toUpperCase() + x.slice(1)).join(" ");
}
function getGeneration(species) {
  const raw = species.generation?.name || "";
  const roman = raw.replace("generation-", "");
  const map = { i:1, ii:2, iii:3, iv:4, v:5, vi:6, vii:7, viii:8, ix:9, x:10 };
  return map[roman] || 1;
}
async function fetchJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Erreur HTTP ${response.status}`);
  return response.json();
}
async function mapLimit(items, limit, worker, onProgress) {
  const output = new Array(items.length);
  let next = 0, completed = 0;
  const workers = Array.from({length: Math.min(limit, items.length)}, async () => {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      try { output[index] = await worker(items[index], index); }
      catch (error) { console.warn("Entrée ignorée :", items[index]?.name || items[index], error); output[index] = null; }
      completed++;
      if (onProgress) onProgress(completed, items.length);
    }
  });
  await Promise.all(workers);
  return output.filter(Boolean);
}
function cacheRead() {
  try {
    const value = JSON.parse(localStorage.getItem(CACHE_KEY));
    if (value && Date.now() - value.savedAt < CACHE_TTL && Array.isArray(value.data)) return value.data;
  } catch (_) {}
  return null;
}
function cacheWrite(data) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({savedAt: Date.now(), data})); }
  catch (error) { console.info("Cache local indisponible (quota navigateur).", error); }
}
function officialArtwork(details) {
  return details.sprites?.other?.["official-artwork"]?.front_default ||
         details.sprites?.other?.home?.front_default ||
         details.sprites?.front_default || "";
}
function getVariantDisplayName(baseName, pokemonName, isDefault) {
  if (isDefault) return baseName;
  const suffix = pokemonName.startsWith(baseName.toLowerCase().replaceAll(" ", "-"))
    ? pokemonName.slice(baseName.toLowerCase().replaceAll(" ", "-").length).replace(/^-/, "")
    : pokemonName.split("-").slice(1).join("-");
  const suffixLabel = suffix.split("-").map(x => x.charAt(0).toUpperCase() + x.slice(1)).join(" ");
  const label = classifyForm(pokemonName, false).formLabel;
  return `${baseName} — ${label}${suffixLabel ? ` (${suffixLabel})` : ""}`;
}

function createTypeChips() {
  typeChips.innerHTML = "";
  typeOrder.forEach(key => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `type-chip type-${typeClass(typeNames[key])}`;
    button.textContent = typeNames[key];
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      if (selectedTypes.has(key)) selectedTypes.delete(key); else selectedTypes.add(key);
      button.classList.toggle("active", selectedTypes.has(key));
      button.setAttribute("aria-pressed", String(selectedTypes.has(key)));
      afficherPokemon();
    });
    typeChips.appendChild(button);
  });
}
function createCard(p) {
  const card = document.createElement("article");
  card.className = "pokemon-card";
  const categoryClass = p.category === "Fabuleux" ? "mythical" : p.category === "Légendaire" ? "legendary" : "classic";
  const image = p.image || "";
  card.innerHTML = `
    <div class="card-top">
      <span class="dex-number">N° ${String(p.id).padStart(4, "0")}</span>
      <span class="category-pill ${categoryClass}">${p.category}</span>
    </div>
    <div class="pokemon-art">${image ? `<img src="${image}" alt="${p.displayName}" loading="lazy">` : `<span class="art-fallback">${p.displayName.slice(0,2).toUpperCase()}</span>`}</div>
    <h4 class="pokemon-name">${escapeHTML(p.displayName)}</h4>
    <div class="pokemon-meta">${escapeHTML(p.region)} · ${escapeHTML(p.formLabel)}</div>
    <div class="type-list">${p.types.map(t => `<span class="type-pill type-${typeClass(t)}">${escapeHTML(t)}</span>`).join("")}</div>
    <div class="card-bottom"><span class="card-generation">Génération ${p.gen}</span><button class="details-button" type="button">Voir la fiche ↗</button></div>`;
  const img = card.querySelector("img");
  if (img) img.addEventListener("error", () => img.replaceWith(makeFallback(p.displayName)), {once:true});
  card.querySelector(".details-button").addEventListener("click", () => ouvrirFiche(p));
  card.addEventListener("click", event => { if (!event.target.closest("button")) ouvrirFiche(p); });
  return card;
}
function makeFallback(name) {
  const span = document.createElement("span");
  span.className = "art-fallback";
  span.textContent = name.slice(0,2).toUpperCase();
  return span;
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function ouvrirFiche(p) {
  const categoryClass = p.category === "Fabuleux" ? "mythical" : p.category === "Légendaire" ? "legendary" : "classic";
  dialogContent.innerHTML = `
    <div class="dialog-art">${p.image ? `<img src="${p.image}" alt="${escapeHTML(p.displayName)}">` : `<span class="art-fallback">${escapeHTML(p.displayName.slice(0,2).toUpperCase())}</span>`}</div>
    <span class="dialog-number">POKÉDEX NATIONAL N° ${String(p.id).padStart(4,"0")}</span>
    <h2 class="dialog-name">${escapeHTML(p.displayName)}</h2>
    <div class="dialog-badges"><span class="category-pill ${categoryClass}">${p.category}</span><span class="category-pill form-pill">${escapeHTML(p.formLabel)}</span></div>
    <div class="type-list dialog-types">${p.types.map(t => `<span class="type-pill type-${typeClass(t)}">${escapeHTML(t)}</span>`).join("")}</div>
    <p class="dialog-description">${escapeHTML(p.region)} · ${p.gen === 10 ? "Pokémon annoncé récemment" : `Génération ${p.gen}`}<br>Nom de référence : ${escapeHTML(p.speciesName)}.</p>`;
  if (typeof dialog.showModal === "function") dialog.showModal();
}
function afficherPokemon() {
  const search = normaliser(searchInput.value.trim());
  const gen = generationFilter.value, category = categoryFilter.value, form = formFilter.value;
  const result = pokemon.filter(p => {
    const nameMatch = normaliser(`${p.displayName} ${p.speciesName} ${p.formLabel}`).includes(search);
    const genMatch = gen === "all" || String(p.gen) === gen;
    const categoryMatch = category === "all" || p.category === category;
    const formMatch = form === "all" || p.formType === form;
    const typesMatch = selectedTypes.size === 0 || (typeMode === "all"
      ? [...selectedTypes].every(t => p.rawTypes.includes(t))
      : [...selectedTypes].some(t => p.rawTypes.includes(t)));
    return nameMatch && genMatch && categoryMatch && formMatch && typesMatch;
  });
  result.sort((a,b) => a.gen - b.gen || (a.id ?? 99999) - (b.id ?? 99999) || a.displayName.localeCompare(b.displayName, "fr"));
  grid.innerHTML = "";
  resultsLabel.textContent = `${result.length.toLocaleString("fr-FR")} résultat${result.length > 1 ? "s" : ""}`;
  emptyState.hidden = result.length !== 0;
  grid.hidden = result.length === 0;
  for (let genNumber = 1; genNumber <= 10; genNumber++) {
    const entries = result.filter(p => p.gen === genNumber);
    if (!entries.length) continue;
    const section = document.createElement("section");
    section.className = "generation-section";
    const roman = ["","I","II","III","IV","V","VI","VII","VIII","IX","X"][genNumber];
    section.innerHTML = `<div class="generation-heading"><span class="generation-number">${roman}</span><div><h3>Génération ${roman}</h3><p>${generationNames[genNumber]}</p></div><span class="generation-count">${entries.length.toLocaleString("fr-FR")} entrées</span></div><div class="pokemon-grid"></div>`;
    const container = section.querySelector(".pokemon-grid");
    entries.forEach(p => container.appendChild(createCard(p)));
    grid.appendChild(section);
  }
}
function resetFilters() {
  searchInput.value = "";
  generationFilter.value = "all";
  categoryFilter.value = "all";
  formFilter.value = "all";
  selectedTypes.clear();
  typeChips.querySelectorAll(".type-chip").forEach(b => { b.classList.remove("active"); b.setAttribute("aria-pressed","false"); });
  afficherPokemon();
}
async function loadPokedex() {
  if (isLoading) return;
  isLoading = true;
  const cached = cacheRead();
  if (cached) {
    pokemon = cached;
    finishLoading("Pokédex chargé depuis le cache local.");
    // Rafraîchissement discret lors de la prochaine visite après expiration.
    return;
  }
  try {
    loadMessage.textContent = "Récupération de la liste des espèces…";
    const listing = await fetchJSON(`${API}/pokemon-species?limit=2000`);
    const speciesList = listing.results;
    loadMessage.textContent = `${speciesList.length.toLocaleString("fr-FR")} espèces trouvées. Récupération des fiches…`;
    const speciesData = await mapLimit(speciesList, CONCURRENCY, item => fetchJSON(item.url), (done,total) => {
      loadMessage.textContent = `Lecture des espèces : ${done.toLocaleString("fr-FR")} / ${total.toLocaleString("fr-FR")}`;
    });
    const variants = [];
    for (const species of speciesData) {
      const gen = getGeneration(species);
      const baseName = frenchName(species);
      const category = species.is_legendary ? "Légendaire" : species.is_mythical ? "Fabuleux" : "Classique";
      const varieties = species.varieties?.length ? species.varieties : [{is_default:true, pokemon:{name:species.name,url:`${API}/pokemon/${species.id}/`}}];
      varieties.forEach(v => variants.push({
        id: species.id, gen, region: generationNames[gen] || "Inconnue",
        category, speciesName: baseName, pokemonName: v.pokemon.name,
        url: v.pokemon.url, isDefault: v.is_default
      }));
    }
    loadMessage.textContent = `${variants.length.toLocaleString("fr-FR")} espèces et formes repérées. Chargement des types et illustrations…`;
    const details = await mapLimit(variants, CONCURRENCY, async v => {
      const d = await fetchJSON(v.url);
      const form = classifyForm(v.pokemonName, v.isDefault);
      const types = (d.types || []).sort((a,b) => a.slot-b.slot).map(t => typeNames[t.type.name] || t.type.name);
      const rawTypes = (d.types || []).map(t => t.type.name);
      const displayName = getVariantDisplayName(v.speciesName, v.pokemonName, v.isDefault);
      return {
        id:v.id, gen:v.gen, region:v.region, category:v.category, speciesName:v.speciesName,
        pokemonName:v.pokemonName, displayName, formType:form.formType, formLabel:form.formLabel,
        types, rawTypes, image:officialArtwork(d)
      };
    }, (done,total) => {
      loadMessage.textContent = `Chargement des formes : ${done.toLocaleString("fr-FR")} / ${total.toLocaleString("fr-FR")}`;
    });

    // Espèces révélées pour la génération X, sans numéro national ni fiche PokéAPI à ce jour.
    const announcedGen10 = [
      {speciesName:"Browt", displayName:"Browt", rawTypes:["grass"], types:["Plante"]},
      {speciesName:"Pombon", displayName:"Pombon", rawTypes:["fire"], types:["Feu"]},
      {speciesName:"Gecqua", displayName:"Gecqua", rawTypes:["water"], types:["Eau"]}
    ].map((p,i) => ({
      ...p, id:1026+i, gen:10, region:"Nouveautés annoncées", category:"Classique",
      pokemonName:p.displayName.toLowerCase(), formType:"base", formLabel:"Espèce annoncée", image:""
    }));
    pokemon = [...details, ...announcedGen10];
    cacheWrite(pokemon);
    finishLoading(`${pokemon.length.toLocaleString("fr-FR")} entrées chargées. Les formes disponibles dans PokéAPI sont incluses.`);
  } catch (error) {
    console.error(error);
    loadStatus.classList.add("error");
    loadMessage.textContent = "Impossible de joindre PokéAPI. Vérifie ta connexion puis recharge la page.";
    resultsLabel.textContent = "Chargement impossible";
  } finally {
    isLoading = false;
  }
}
function finishLoading(message) {
  totalCount.textContent = pokemon.length.toLocaleString("fr-FR");
  loadStatus.classList.add("loaded");
  loadStatus.querySelector(".loader")?.remove();
  loadMessage.textContent = message;
  createTypeChips();
  afficherPokemon();
}

searchInput.addEventListener("input", afficherPokemon);
generationFilter.addEventListener("change", afficherPokemon);
categoryFilter.addEventListener("change", afficherPokemon);
formFilter.addEventListener("change", afficherPokemon);
document.querySelectorAll(".mode-btn").forEach(button => button.addEventListener("click", () => {
  typeMode = button.dataset.mode;
  document.querySelectorAll(".mode-btn").forEach(b => {
    const active = b === button;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
  afficherPokemon();
}));
document.getElementById("reset-filters").addEventListener("click", resetFilters);
document.getElementById("empty-reset").addEventListener("click", resetFilters);
document.getElementById("dialog-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
document.addEventListener("keydown", event => {
  const tag = document.activeElement?.tagName;
  if (event.key === "/" && !["INPUT","TEXTAREA","SELECT"].includes(tag)) {
    event.preventDefault(); searchInput.focus();
  }
});
loadPokedex();
