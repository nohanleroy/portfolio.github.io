/* CV dépliant */

document.querySelectorAll("#parcours li > ul, #parcours li > .detail").forEach((contenu) => {
    const li = contenu.parentElement;
    li.classList.add("depliable");
    li.tabIndex = 0; /* accessible au clavier */

    const basculer = () => li.classList.toggle("ouvert");

    /* Un clic dans le contenu déjà déplié ne referme pas le bloc */
    li.addEventListener("click", (e) => {
        if (!contenu.contains(e.target)) basculer();
    });
    li.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && e.target === li) {
            e.preventDefault();
            basculer();
        }
    });
});

const TPs = [
    {
        id: 1,
        nom: "Virtualisation",
        annee: "Première année",
        photo: "images/logo_VirtualBox.png",
        specialite: "Réseau",
        competences: ["Virtualisation", "Gestion utilisateurs", "Gestion permissions utilisateurs"],
        lien: "PDFs/TPs/TP01_VirtualBox.pdf",
        etapes: []
    },
    {
        id: 2,
        nom: "Paramétrage Windows",
        annee: "Première année",
        photo: "images/logo_windows.png",
        specialite: "Réseau",
        competences: ["Optimisation", "Sécurisation", "Maintenance système"],
        lien: "PDFs/TPs/TP02_Parametrages_Windows.pdf",
        etapes: []
    },
    {
        id: 3,
        nom: "Mise en réseau",
        annee: "Première année",
        photo: "images/logo_reseau.png",
        specialite: "Réseau",
        competences: ["Adressage IP", "Configuration réseau", "Routage", "Diagnostic réseau"],
        lien: "PDFs/TPs/TP03_Simulateur.pdf",
        etapes: []
    },
    {
        id: 4,
        nom: "Routage (en cours)",
        annee: "Première année",
        photo: "images/logo_routeur.png",
        specialite: "Réseau",
        competences: ["Routage", "Gestion et correction des problèmes réseau"],
        lien: "PDFs/TPs/TP04_Routage.pdf",
        etapes: []
    },
    {
        id: 5,
        nom: "Catalogue",
        annee: "Première année",
        photo: "images/pokeball.png",
        specialite: "Développement",
        competences: ["HTML", "CSS", "JavaScript"],
        lien: "TP_pokémon/index.html",
        etapes: []
    },
];

function creerCarte(tp) {
    const carte = document.createElement("article");
    carte.className = "carte";

    const listeEtapes = tp.etapes || []; /* etapes est facultatif */
    const etapes = listeEtapes.length
        ? `<details><summary>Voir les étapes</summary><ol>${listeEtapes.map((e) => `<li>${e}</li>`).join("")}</ol></details>`
        : "";

    const liste = (tp.competences || []).filter(Boolean);
    const competences = liste.length
        ? `<div class="competences">${liste.map((c) => `<span>${c}</span>`).join("")}</div>`
        : "";

    carte.innerHTML = `
        <div class="image-container">
            ${tp.photo ? `<img src="${tp.photo}" alt="Logo du ${tp.nom}" loading="lazy">` : `<span class="initiale">${tp.id}</span>`}
        </div>
        <div class="infos">
            <span class="badge">${tp.annee}</span>
            <span class="badge">${tp.specialite}</span>
            <h3>${tp.nom}</h3>
            
            ${competences}
            
            ${tp.lien ? `<a class="lien-carte" href="${tp.lien}" target="_blank" rel="noopener">Voir le TP </a>` : ""}

            ${etapes}
        </div>`;

    /* Si l'image est introuvable, on affiche le numéro du TP à la place */
    const img = carte.querySelector("img");
    if (img) {
        img.addEventListener("error", () => {
            const n = document.createElement("span");
            n.className = "initiale";
            n.textContent = tp.id;
            img.replaceWith(n);
        });
    }
    return carte;
}

function afficher(tableau) {
    const grille = document.getElementById("grille");
    if (!grille) return;
    grille.replaceChildren(...tableau.map(creerCarte));
}

afficher(TPs);

/* Navigation et animation*/

if ("IntersectionObserver" in window) {
    const apparition = new IntersectionObserver((entrees) => {
        entrees.forEach((e) => {
            if (e.isIntersecting) {
                e.target.classList.add("visible");
                apparition.unobserve(e.target);
            }
        });
    }, { rootMargin: "0px 0px -10% 0px" });

    document.querySelectorAll("main > section, article").forEach((el) => {
        el.classList.add("reveal");
        apparition.observe(el);
    });

    /* Mise en évidence de la section que l'utilisateur est en train de lire. */
    const liens = document.querySelectorAll("nav a");
    const suivi = new IntersectionObserver((entrees) => {
        entrees.forEach((e) => {
            if (e.isIntersecting) {
                liens.forEach((l) => l.classList.toggle("actif", l.getAttribute("href") === "#" + e.target.id));
            }
        });
    }, { rootMargin: "-40% 0px -55% 0px" });

    document.querySelectorAll("main > section").forEach((s) => suivi.observe(s));
}

/* Confort de navigation : barre de progression et bouton retour en haut */

const barre = document.createElement("div");
barre.className = "progression";

const haut = document.createElement("button");
haut.type = "button";
haut.className = "remonter";
haut.setAttribute("aria-label", "Retour en haut de la page");
haut.textContent = "↑";
haut.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

document.body.append(barre, haut);

function majDefilement() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    barre.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + "%";
    haut.classList.toggle("visible", window.scrollY > 500); /* visible après 500 px de défilement */
}

window.addEventListener("scroll", majDefilement, { passive: true });
majDefilement();