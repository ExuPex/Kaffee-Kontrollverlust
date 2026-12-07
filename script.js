// --- Daten laden und speichern ---
let fehlerhafteDaten = [];

function laden(schluessel) {
  let daten;
  try {
    const gespeicherterWert = localStorage.getItem(schluessel);
    if (gespeicherterWert === null) return [];
    daten = JSON.parse(gespeicherterWert);
  } catch (fehler) {
    fehlerhafteDaten.push(schluessel);
    return [];
  }

  const gueltig = Array.isArray(daten) && daten.every((eintrag) => {
    if (!eintrag || typeof eintrag !== "object") return false;
    return schluessel === "bohnen"
      ? typeof eintrag.id === "number" && typeof eintrag.name === "string"
      : typeof eintrag.id === "number" && typeof eintrag.bohnenId === "number";
  });
  if (!gueltig) {
    fehlerhafteDaten.push(schluessel);
    return [];
  }
  return daten;
}

function speichern(schluessel, daten) {
  localStorage.setItem(schluessel, JSON.stringify(daten));
}

let bohnen = laden("bohnen");
let rezepte = laden("rezepte");

// --- Elemente der Seite holen ---
const bohnenForm = document.querySelector("#bohnen-form");
const bohnenListe = document.querySelector("#bohnen-liste");
const rezeptForm = document.querySelector("#rezept-form");
const bohnenAuswahl = document.querySelector("#bohnen-auswahl");
const liste = document.querySelector("#rezept-liste");
const filter = document.querySelector("#filter");
const artFilter = document.querySelector("#art-filter");
const plus = document.querySelector("#plus");
const bereich = document.querySelector("#rezept-bereich");
const bohnenBereich = document.querySelector("#bohnen-bereich");
const bohneSpeichern = document.querySelector("#bohne-speichern");
const bohneAbbrechen = document.querySelector("#bohne-abbrechen");
const rezeptSpeichern = document.querySelector("#rezept-speichern");
const rezeptAbbrechen = document.querySelector("#rezept-abbrechen");
const wassertemperaturEingabe = rezeptForm.elements.namedItem("wassertemperatur");
const wassertemperaturUnbekannt = rezeptForm.elements.namedItem("wassertemperaturUnbekannt");
const backupErstellen = document.querySelector("#backup-erstellen");
const backupEinspielen = document.querySelector("#backup-einspielen");
const backupDatei = document.querySelector("#backup-datei");
const backupStatus = document.querySelector("#backup-status");
const datenFehlerBereich = document.querySelector("#daten-fehler");
const datenFehlerText = document.querySelector("#daten-fehler-text");
const fehlerBackupEinspielen = document.querySelector("#fehler-backup-einspielen");

function aktualisiereDatenSchutz() {
  const fehlerVorhanden = fehlerhafteDaten.length > 0;
  datenFehlerBereich.hidden = !fehlerVorhanden;

  if (fehlerVorhanden) {
    const betroffeneDaten = fehlerhafteDaten.map((schluessel) =>
      schluessel === "bohnen" ? "Bohnen" : "Rezepte",
    );
    datenFehlerText.textContent =
      `Gespeicherte ${betroffeneDaten.join(" und ")} konnten nicht gelesen werden. ` +
      "Sie wurden nicht überschrieben. Stelle ein Backup wieder her, um weiterzubearbeiten.";
  }

  const schreibbareElemente = document.querySelectorAll(
    "#bohnen-form input, #bohnen-form button, #rezept-form input, #rezept-form select, " +
    "#rezept-form button, #plus, #backup-erstellen, #bohnen-liste button, #rezept-liste button",
  );
  for (const element of schreibbareElemente) {
    element.disabled = fehlerVorhanden;
  }
  if (!fehlerVorhanden) aktualisiereWassertemperatur();
}

// --- Plus-Button: Formular ein- und ausklappen ---
plus.addEventListener("click", () => {
  if (bereich.hidden) oeffneRezeptFormular();
  else schliesseRezeptFormular();
});

rezeptAbbrechen.addEventListener("click", schliesseRezeptFormular);
bohneAbbrechen.addEventListener("click", schliesseBohnenFormular);
wassertemperaturUnbekannt.addEventListener("change", aktualisiereWassertemperatur);
fehlerBackupEinspielen.addEventListener("click", () => backupDatei.click());

// --- Backup ---
backupErstellen.addEventListener("click", async () => {
  const backup = {
    app: "Dial-In",
    version: 1,
    erstelltAm: new Date().toISOString(),
    bohnen,
    rezepte,
  };
  const inhalt = JSON.stringify(backup, null, 2);
  const dateiname = `dial-in-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const datei = new File([inhalt], dateiname, { type: "application/json" });

  if (navigator.canShare?.({ files: [datei] }) && navigator.share) {
    try {
      await navigator.share({ title: "Dial-In Backup", files: [datei] });
      backupStatus.textContent = "Teilen-Menü geöffnet. Speichere die Backup-Datei an einem sicheren Ort.";
    } catch (fehler) {
      if (fehler.name === "AbortError") {
        backupStatus.textContent = "Teilen abgebrochen.";
        return;
      }
      ladeBackupHerunter(inhalt, dateiname);
    }
    return;
  }

  ladeBackupHerunter(inhalt, dateiname);
});

backupEinspielen.addEventListener("click", () => backupDatei.click());

backupDatei.addEventListener("change", async () => {
  const datei = backupDatei.files[0];
  if (!datei) return;

  try {
    const backup = JSON.parse(await datei.text());
    if (!istGueltigesBackup(backup)) {
      throw new Error("Die Datei ist kein gültiges Dial-In-Backup.");
    }

    if (!confirm("Das Backup ersetzt die aktuell gespeicherten Bohnen und Rezepte. Möchtest du fortfahren?")) {
      backupStatus.textContent = "Wiederherstellung abgebrochen.";
      return;
    }

    speichern("bohnen", backup.bohnen);
    speichern("rezepte", backup.rezepte);
    bohnen = backup.bohnen;
    rezepte = backup.rezepte;
    fehlerhafteDaten = [];
    schliesseRezeptFormular();
    zeigeBohnen();
    aktualisiereDatenSchutz();
    backupStatus.textContent = `Backup wiederhergestellt: ${bohnen.length} Bohnen und ${rezepte.length} Rezepte.`;
  } catch (fehler) {
    backupStatus.textContent = fehler instanceof SyntaxError
      ? "Die Datei enthält kein gültiges JSON-Backup."
      : fehler.message;
  } finally {
    backupDatei.value = "";
  }
});

function ladeBackupHerunter(inhalt, dateiname) {
  const url = URL.createObjectURL(new Blob([inhalt], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = dateiname;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  backupStatus.textContent = "Backup-Datei wurde erstellt und heruntergeladen.";
}

function istGueltigesBackup(backup) {
  return backup !== null &&
    typeof backup === "object" &&
    backup.app === "Dial-In" &&
    backup.version === 1 &&
    Array.isArray(backup.bohnen) &&
    backup.bohnen.every((bohne) => bohne && typeof bohne.id === "number" && typeof bohne.name === "string") &&
    Array.isArray(backup.rezepte) &&
    backup.rezepte.every((rezept) => rezept && typeof rezept.id === "number" && typeof rezept.bohnenId === "number");
}

// --- Filter ---
filter.addEventListener("change", zeigeRezepte);
artFilter.addEventListener("change", zeigeRezepte);

// --- Bohne hinzufügen ---
bohnenForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const daten = new FormData(bohnenForm);
  const bohnenDaten = {
    name: daten.get("name"),
    roester: daten.get("roester"),
    roestdatum: daten.get("roestdatum"),
  };

  if (bearbeiteteBohneId === null) {
    bohnen.push({ id: Date.now(), ...bohnenDaten });
  } else {
    const index = bohnen.findIndex((bohne) => bohne.id === bearbeiteteBohneId);
    if (index !== -1) bohnen[index] = { ...bohnen[index], ...bohnenDaten };
  }

  speichern("bohnen", bohnen);
  schliesseBohnenFormular();
  zeigeBohnen();
});

let bearbeiteteBohneId = null;

function oeffneBohnenFormular(bohne) {
  bearbeiteteBohneId = bohne.id;
  bohnenForm.elements.namedItem("name").value = bohne.name;
  bohnenForm.elements.namedItem("roester").value = bohne.roester || "";
  bohnenForm.elements.namedItem("roestdatum").value = bohne.roestdatum || "";
  bohneSpeichern.textContent = "Änderungen speichern";
  bohneAbbrechen.hidden = false;
  bohnenBereich.querySelector("summary").textContent = "Bohne bearbeiten";
  bohnenBereich.open = true;
  bohnenBereich.scrollIntoView({ behavior: "smooth" });
}

function schliesseBohnenFormular() {
  bohnenForm.reset();
  bearbeiteteBohneId = null;
  bohneSpeichern.textContent = "Bohne hinzufügen";
  bohneAbbrechen.hidden = true;
  bohnenBereich.querySelector("summary").textContent = "Neue Bohne anlegen";
  bohnenBereich.open = false;
}

// --- Rezept speichern ---
rezeptForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const daten = new FormData(rezeptForm);

  const rezeptDaten = {
    bohnenId: Number(daten.get("bohne")),
    art: daten.get("art"),
    zubereitung: daten.get("zubereitung"),
    kaffee: Number(daten.get("kaffee")),
    wasser: Number(daten.get("wassermenge")),
    wassertemperatur: daten.has("wassertemperaturUnbekannt")
      ? null
      : Number(daten.get("wassertemperatur")),
    mahlgrad: Number(daten.get("mahlgrad")),
    zeit: daten.get("zeit") === "" ? null : Number(daten.get("zeit")),
    wasserart: daten.get("wasserart"),
    bewertung: Number(daten.get("bewertung")),
    eindruecke: daten.getAll("eindruecke"),
    besterShot: daten.has("besterShot"),
  };

  if (rezeptDaten.besterShot) {
    rezepte = rezepte.map((rezept) => {
      const gleicheBohneUndArt = rezept.bohnenId === rezeptDaten.bohnenId &&
        (rezept.art || "kaffee") === rezeptDaten.art;
      return gleicheBohneUndArt ? { ...rezept, besterShot: false } : rezept;
    });
  }

  if (bearbeitetesRezeptId === null) {
    rezepte.push({ id: Date.now(), erstelltAm: new Date().toISOString(), ...rezeptDaten });
  } else {
    const index = rezepte.findIndex((rezept) => rezept.id === bearbeitetesRezeptId);
    if (index !== -1) rezepte[index] = { ...rezepte[index], ...rezeptDaten };
  }

  speichern("rezepte", rezepte);
  schliesseRezeptFormular();
  zeigeRezepte();
});

let bearbeitetesRezeptId = null;

function aktualisiereWassertemperatur() {
  wassertemperaturEingabe.disabled = wassertemperaturUnbekannt.checked;
  wassertemperaturEingabe.required = !wassertemperaturUnbekannt.checked;
  if (wassertemperaturUnbekannt.checked) wassertemperaturEingabe.value = "";
}

function oeffneRezeptFormular(rezept = null) {
  schliesseBohnenFormular();
  rezeptForm.reset();
  bearbeitetesRezeptId = rezept ? rezept.id : null;

  if (rezept) {
    const bohne = bohnen.find((eintrag) => eintrag.id === rezept.bohnenId);
    const aktuellsteBohne = bohne && ermittleAktuellsteBohnen()
      .find((eintrag) => schluesselFuerBohne(eintrag) === schluesselFuerBohne(bohne));
    if (aktuellsteBohne) {
      bohnenAuswahl.value = String(aktuellsteBohne.id);
    } else {
      const option = new Option(
        bohne ? bohne.name : "Unbekannte Bohne",
        String(rezept.bohnenId),
      );
      bohnenAuswahl.append(option);
      bohnenAuswahl.value = option.value;
    }
    rezeptForm.elements.namedItem("art").value = rezept.art || "kaffee";
    rezeptForm.elements.namedItem("zubereitung").value = rezept.zubereitung;
    rezeptForm.elements.namedItem("kaffee").value = rezept.kaffee ?? "";
    rezeptForm.elements.namedItem("wassermenge").value = rezept.wasser ?? "";
    rezeptForm.elements.namedItem("mahlgrad").value = rezept.mahlgrad ?? "";
    rezeptForm.elements.namedItem("zeit").value =
      Number.isFinite(rezept.zeit) && rezept.zeit > 0 ? rezept.zeit : "";
    if (Number.isFinite(rezept.wassertemperatur)) {
      wassertemperaturUnbekannt.checked = false;
      wassertemperaturEingabe.value = rezept.wassertemperatur;
    }

    for (const radio of rezeptForm.querySelectorAll('input[name="wasserart"], input[name="bewertung"]')) {
      radio.checked = radio.value === String(rezept[radio.name]);
    }
    rezeptForm.elements.namedItem("besterShot").checked = rezept.besterShot === true;

    const eindruecke = new Set(rezept.eindruecke || []);
    for (const checkbox of rezeptForm.querySelectorAll('input[name="eindruecke"]')) {
      checkbox.checked = eindruecke.has(checkbox.value);
    }
  }

  aktualisiereWassertemperatur();
  rezeptSpeichern.textContent = rezept ? "Änderungen speichern" : "Speichern";
  rezeptAbbrechen.hidden = !rezept;
  bereich.hidden = false;
  bohnenBereich.hidden = true;
  bohnenBereich.open = false;
  plus.classList.add("offen");
  bereich.scrollIntoView({ behavior: "smooth" });
}

function schliesseRezeptFormular() {
  rezeptForm.reset();
  aktualisiereWassertemperatur();
  bearbeitetesRezeptId = null;
  rezeptSpeichern.textContent = "Speichern";
  rezeptAbbrechen.hidden = true;
  bereich.hidden = true;
  bohnenBereich.hidden = false;
  plus.classList.remove("offen");
}

function schluesselFuerBohne(bohne) {
  return bohne.name.trim().toLocaleLowerCase("de-DE");
}

function ermittleAktuellsteBohnen() {
  const aktuellsteBohnen = new Map();
  for (const bohne of bohnen) {
    const schluessel = schluesselFuerBohne(bohne);
    const bisherigeBohne = aktuellsteBohnen.get(schluessel);
    const roestdatum = bohne.roestdatum || "";
    const bisherigesRoestdatum = bisherigeBohne ? bisherigeBohne.roestdatum || "" : "";

    if (!bisherigeBohne ||
      roestdatum > bisherigesRoestdatum ||
      (roestdatum === bisherigesRoestdatum && Number(bohne.id) > Number(bisherigeBohne.id))) {
      aktuellsteBohnen.set(schluessel, bohne);
    }
  }
  return [...aktuellsteBohnen.values()];
}

// --- Anzeige ---
function zeigeBohnen() {
  const gewaehlt = filter.value || "alle";
  const aktuellsteBohnen = ermittleAktuellsteBohnen();

  bohnenListe.replaceChildren();
  bohnenAuswahl.replaceChildren();
  filter.replaceChildren(new Option("Alle Bohnen", "alle"));

  if (bohnen.length === 0) {
    bohnenListe.textContent = "Noch keine Bohnen hinterlegt.";
  }

  if (bohnen.length === 0) {
    bohnenAuswahl.append(new Option("Erst eine Bohne anlegen", ""));
  }

  for (const bohne of aktuellsteBohnen) {
    bohnenAuswahl.append(new Option(bohne.name, bohne.id));
    filter.append(new Option(bohne.name, schluesselFuerBohne(bohne)));
  }

  for (const bohne of bohnen) {
    const karte = document.createElement("div");
    karte.className = "karte bohnen-karte";

    const titel = document.createElement("strong");
    titel.textContent = bohne.name;
    karte.append(titel);

    if (bohne.roester) {
      const roester = document.createElement("p");
      roester.textContent = `Röster · ${bohne.roester}`;
      karte.append(roester);
    }

    if (bohne.roestdatum) {
      const roestdatum = document.createElement("p");
      roestdatum.className = "karte-roestdatum";
      roestdatum.textContent = `Röstdatum · ${formatiereDatum(new Date(`${bohne.roestdatum}T12:00:00`), true)}`;
      karte.append(roestdatum);
    }

    const aktionen = document.createElement("div");
    aktionen.className = "karte-aktionen";
    const bearbeiten = document.createElement("button");
    bearbeiten.type = "button";
    bearbeiten.textContent = "Bearbeiten";
    bearbeiten.addEventListener("click", () => oeffneBohnenFormular(bohne));
    aktionen.append(bearbeiten);
    karte.append(aktionen);
    bohnenListe.append(karte);
  }

  filter.value = aktuellsteBohnen.some((bohne) => schluesselFuerBohne(bohne) === gewaehlt)
    ? gewaehlt
    : "alle";
  zeigeRezepte();
}

function zeigeRezepte() {
  liste.replaceChildren();

  let sichtbar = rezepte;
  if (filter.value && filter.value !== "alle") {
    sichtbar = rezepte.filter((rezept) => {
      const bohne = bohnen.find((eintrag) => eintrag.id === rezept.bohnenId);
      return bohne && schluesselFuerBohne(bohne) === filter.value;
    });
  }
  if (artFilter.value !== "alle") {
    sichtbar = sichtbar.filter((r) => (r.art || "kaffee") === artFilter.value);
  }

  if (sichtbar.length === 0) {
    liste.textContent = rezepte.length === 0
      ? "Noch keine Rezepte. Tipp aufs Plus, um dein erstes anzulegen!"
      : "Keine Rezepte für diese Auswahl.";
    return;
  }

  // neueste zuerst
  for (const rezept of [...sichtbar].reverse()) {
    const bohne = bohnen.find((b) => b.id === rezept.bohnenId);

    const karte = document.createElement("div");
    karte.className = "karte";

    const titel = document.createElement("strong");
    const art = rezept.art || "kaffee";
    titel.textContent = `${bohne ? bohne.name : "Unbekannte Bohne"} · ${art === "espresso" ? "Espresso" : "Kaffee"} · ${rezept.zubereitung}`;

    karte.append(titel);
    if (rezept.besterShot) {
      const besterShot = document.createElement("span");
      besterShot.className = "karte-bester-shot";
      besterShot.textContent = "Bester Shot";
      karte.append(besterShot);
    }

    const zeitpunkt = rezept.erstelltAm ? new Date(rezept.erstelltAm) : new Date(Number(rezept.id));
    const verlauf = document.createElement("p");
    verlauf.className = "karte-datum";
    verlauf.textContent = `Versuch · ${formatiereDatum(zeitpunkt)}`;

    const details = document.createElement("p");
    const bruehzeit = Number.isFinite(rezept.zeit) && rezept.zeit > 0
      ? `${rezept.zeit} s`
      : "Brühzeit unbekannt";
    details.textContent =
      `${rezept.kaffee} g Kaffee, ${rezept.wasser} g Wasser, ` +
      `${rezept.mahlgrad} Klicks, ${bruehzeit}, ${rezept.wasserart}`;

    const wassertemperatur = document.createElement("p");
    wassertemperatur.textContent = `Wassertemperatur · ${
      Number.isFinite(rezept.wassertemperatur) ? `${rezept.wassertemperatur} °C` : "Unbekannt"
    }`;

    const sterne = document.createElement("div");
    sterne.className = "karte-bewertung";
    sterne.innerHTML = '<svg width="22" height="22" fill="currentColor"><use href="#aeropress"/></svg>'.repeat(rezept.bewertung);

    karte.append(verlauf, details, wassertemperatur, sterne);
    if (bohne && bohne.roestdatum) {
      const roestdatum = document.createElement("p");
      roestdatum.className = "karte-roestdatum";
      roestdatum.textContent = `Röstdatum · ${formatiereDatum(new Date(`${bohne.roestdatum}T12:00:00`), true)}`;
      karte.append(roestdatum);
    }
    if (rezept.eindruecke && rezept.eindruecke.length > 0) {
      const eindruecke = document.createElement("div");
      eindruecke.className = "karte-eindruecke";
      for (const eindruck of rezept.eindruecke) {
        const tag = document.createElement("span");
        tag.textContent = eindruck;
        eindruecke.append(tag);
      }
      karte.append(eindruecke);
    }

    const aktionen = document.createElement("div");
    aktionen.className = "karte-aktionen";

    const bearbeiten = document.createElement("button");
    bearbeiten.type = "button";
    bearbeiten.textContent = "Bearbeiten";
    bearbeiten.addEventListener("click", () => oeffneRezeptFormular(rezept));

    const loeschen = document.createElement("button");
    loeschen.type = "button";
    loeschen.className = "karte-loeschen";
    loeschen.textContent = "Löschen";
    loeschen.addEventListener("click", () => {
      const bohnenName = bohne ? bohne.name : "Unbekannte Bohne";
      if (!confirm(`Rezept für „${bohnenName}“ wirklich löschen?`)) return;
      rezepte = rezepte.filter((eintrag) => eintrag.id !== rezept.id);
      speichern("rezepte", rezepte);
      if (bearbeitetesRezeptId === rezept.id) schliesseRezeptFormular();
      zeigeRezepte();
    });

    aktionen.append(bearbeiten, loeschen);
    karte.append(aktionen);
    liste.append(karte);
  }
}

function formatiereDatum(datum, nurDatum = false) {
  if (Number.isNaN(datum.getTime())) return "Datum unbekannt";
  const optionen = nurDatum
    ? { dateStyle: "medium" }
    : { dateStyle: "medium", timeStyle: "short" };
  return new Intl.DateTimeFormat("de-DE", optionen).format(datum);
}

// --- Beim Start ---
zeigeBohnen();
aktualisiereDatenSchutz();

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("./sw.js").catch((fehler) => {
    console.error("Der Offline-Modus konnte nicht aktiviert werden:", fehler);
  });
}