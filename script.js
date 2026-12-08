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
        nom: "TP 1 : Virtualisation",
        annee: "Première année",
        photo: "images/logo_VirtualBox.png",
        description: "Mise en place d'une machine virtuelle et création de comptes et permissions utilisateur.",
        specialite: "Réseau",
        competences: ["Virtualisation", "Gestion utilisateurs", "Gestion permissions utilisateurs"],
        etapes: []
    },
    {
        id: 2,
        nom: "TP 2 : Paramétrage",
        annee: "Première année",
        photo: "images/logo_windows.png",
        description: "Optimisation de la machine virtuelle, gestion des permissions et interdictions par groupe d'utilisateurs.",
        specialite: "Réseau",
        competences: ["Optimisation", "Sécurisation", "Maintenance système"],
        etapes: []
    },
    {
        id: 3,
        nom: "TP 3 : Mise en réseau",
        annee: "Première année",
        photo: "images/logo_reseau.png",
        description: "Apprentissage de la mise en réseau à l'aide d'un outil de simulation (Simulateur réseau 3), routage.",
        specialite: "Réseau",
        competences: ["Adressage IP", "Configuration réseau", "Routage", "Diagnostic réseau"],
        etapes: []
    },
    {
        id: 4,
        nom: "TP 4 : Routage (en cours)",
        annee: "Première année",
        photo: "images/logo_routeur.png",
        description: "Création de sous-réseaux et remplissage de tables de routage.",
        specialite: "Réseau",
        competences: ["Routage", ""],
        etapes: []
    }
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
            
            <p>${tp.description}</p>
            ${competences}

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

/* Formulaire de contact (Netlify Forms) : envoi sans recharger la page */
const formContact = document.getElementById("form-contact");
if (formContact) {
    const statut = document.getElementById("form-statut");
    const bouton = formContact.querySelector('button[type="submit"]');

    formContact.addEventListener("submit", (e) => {
        e.preventDefault();
        statut.className = "form-statut";
        statut.textContent = "Envoi en cours…";
        bouton.disabled = true;

        const donnees = new FormData(formContact);
        if (!donnees.has("form-name")) donnees.append("form-name", formContact.getAttribute("name"));

        fetch("/", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams(donnees).toString()
        })
            .then((rep) => {
                if (!rep.ok) throw new Error(rep.status);
                formContact.reset();
                statut.classList.add("succes");
                statut.textContent = "Merci ! Votre message a bien été envoyé, je vous répondrai rapidement.";
            })
            .catch(() => {
                statut.classList.add("erreur");
                statut.textContent = "Une erreur est survenue. Vous pouvez m'écrire directement à nohanleroy@gmail.com.";
            })
            .finally(() => { bouton.disabled = false; });
    });
}
