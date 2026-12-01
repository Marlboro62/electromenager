/*
 * Cartes Électroménager pour Home Assistant, au style des cartes MyElectricalData new et des
 * Cartes Serveur HA.
 *
 *   custom:electromenager-robot-card   aspirateur robot : état, batterie, commandes, puissance
 *                                      d'aspiration, carte du logement, nettoyage par pièce,
 *                                      consommables et statistiques
 *
 *   custom:electromenager-chauffe-eau-card   chauffe-eau (cumulus) sur relais : état, eau chaude
 *                                      estimée, dernière et prochaine chauffe, nuits, coût Tempo
 *
 *   custom:electromenager-seche-linge-card   sèche-linge sur prise connectée : état (chauffe, rotation,
 *                                      terminé), courbe du cycle, dernier cycle, jours, coût Tempo
 *
 *   custom:electromenager-lave-linge-card    machine à laver sur prise connectée : même carte que le
 *                                      sèche-linge (chauffe de l'eau, lavage, terminé, cycles)
 *
 * Toutes les intégrations d'aspirateur (entités vacuum) : Roborock, Dreame, Ecovacs, Xiaomi,
 * iRobot, Valetudo… Les entités de l'appareil sont trouvées automatiquement (voir le README).
 */

(() => {
const CARD_VERSION = "0.3.1";

/* ------------------------------------------------------------- affichage */

const fmt = (n, digits = 0) =>
  n === null || n === undefined || !Number.isFinite(Number(n))
    ? "—"
    : Number(n).toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const themeClass = (theme, hass) => {
  const light = hass?.themes?.darkMode === false;
  if (theme === "ha") return `th-ha${light ? " light" : ""}`;
  if (theme === "auto") return `th-v2${light ? " light" : ""}`;
  return "th-v2";
};
/** Durée en secondes → « 2 h 05 min », « 12 min », « 3 j 4 h ». */
const dur = (s) => {
  if (s === null || !Number.isFinite(s) || s < 0) return null;
  const m = Math.round(s / 60), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mn = m % 60;
  return d ? `${d} j ${h} h` : h ? `${h} h ${String(mn).padStart(2, "0")} min` : `${mn} min`;
};
/** « 496h 34m 42s » (Moonraker) → secondes. */
const parseHms = (v) => {
  const m = /(?:(\d+)\s*d)?\s*(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?\s*(?:(\d+)\s*s)?/i.exec(String(v || "").trim());
  if (!m || !m[0].trim()) return null;
  return (Number(m[1] || 0) * 86400) + (Number(m[2] || 0) * 3600) + (Number(m[3] || 0) * 60) + Number(m[4] || 0);
};
const hm = (d) => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const when = (d) => (d.toDateString() === new Date().toDateString() ? hm(d)
  : `${d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" })} ${hm(d)}`);

/* ------------------------------------------------------------------ style */

const STYLE = `<style>
:host {
  --med-bg: #1a2434; --med-surface: #212d40; --med-line: #2f3d55;
  --med-text: #e7edf5; --med-muted: #8fa0b8;
  --med-green: #96d21f; --med-blue: #1d93e3; --t-red: #ee4a4a; --med-down: #5fcf8a; --pc-warn: #f0a33a; --pc-hot: #f08a4b; --pc-light: #f7c948;
}
ha-card { display: block; background: var(--med-bg); color: var(--med-text); border: 1px solid var(--med-line); border-radius: 18px; overflow: hidden;
  padding-bottom: 12px; font-variant-numeric: tabular-nums; container-type: inline-size; }
ha-card.pc-alert { border-color: var(--t-red); }
header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 18px 8px; }
.brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
.pc-icon { --mdc-icon-size: 34px; width: 34px; height: 34px; flex: none; }
.title { font-size: 1.15rem; font-weight: 700; }
.sub { font-size: .78rem; color: var(--med-muted); }
.pc-tabs { display: flex; gap: 6px; padding: 2px 12px 0; overflow-x: auto; scrollbar-width: none; }
.pc-tab { all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; white-space: nowrap;
  border: 1px solid var(--med-line); background: var(--med-surface); font-size: .82rem; font-weight: 600; }
.pc-tab small { color: var(--med-muted); font-weight: 500; }
.pc-tab.on { border-color: var(--med-blue); box-shadow: inset 0 -2px 0 var(--med-blue); }
.pc-tab:focus-visible { outline: 2px solid var(--med-blue); }
.pc-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; background: var(--med-muted); flex: none; }
.pc-dot.ok { background: var(--med-down); } .pc-dot.print { background: var(--med-blue); } .pc-dot.warn { background: var(--pc-warn); } .pc-dot.bad { background: var(--t-red); }
.pc-sec { margin: 12px 12px 0; }
.pc-h { display: flex; align-items: center; gap: 6px; font-size: .86rem; font-weight: 600; margin: 0 2px 8px; }
.pc-h ha-icon { --mdc-icon-size: 18px; color: var(--med-blue); }
.pc-state { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--med-line); background: var(--med-surface); cursor: pointer; }
.pc-state ha-icon { --mdc-icon-size: 26px; color: var(--med-muted); flex: none; }
.pc-state div { display: grid; min-width: 0; }
.pc-state b { font-size: .95rem; }
.pc-state span { font-size: .76rem; color: var(--med-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pc-state.ok ha-icon, .pc-state.ok b { color: var(--med-down); }
.pc-state.print { border-color: color-mix(in srgb, var(--med-blue) 55%, transparent); background: color-mix(in srgb, var(--med-blue) 10%, var(--med-surface)); }
.pc-state.print ha-icon, .pc-state.print b { color: var(--med-blue); }
.pc-state.warn { border-color: var(--pc-warn); } .pc-state.warn ha-icon, .pc-state.warn b { color: var(--pc-warn); }
.pc-state.bad { border-color: var(--t-red); background: color-mix(in srgb, var(--t-red) 12%, var(--med-surface)); } .pc-state.bad ha-icon, .pc-state.bad b { color: var(--t-red); }
.pc-job { display: flex; gap: 12px; padding: 10px; border-radius: 12px; border: 1px solid var(--med-line); background: var(--med-surface); cursor: pointer; }
.pc-thumb { width: 92px; height: 92px; border-radius: 10px; object-fit: contain; background: color-mix(in srgb, var(--med-text) 6%, transparent); flex: none; }
.pc-thumb.none { display: flex; align-items: center; justify-content: center; } .pc-thumb.none ha-icon { --mdc-icon-size: 40px; color: var(--med-muted); }
.pc-jb { flex: 1; min-width: 0; display: grid; gap: 6px; align-content: start; }
.pc-file { font-weight: 700; font-size: .9rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pc-prog { display: flex; align-items: center; gap: 8px; }
.pc-prog b { font-size: 1.05rem; white-space: nowrap; }
.pc-bar { flex: 1; height: 9px; border-radius: 6px; background: var(--med-line); overflow: hidden; }
.pc-bar i { display: block; height: 100%; border-radius: 6px; background: linear-gradient(90deg, var(--med-blue), var(--med-green)); }
.pc-bar.warn i { background: var(--pc-warn); } .pc-bar.bad i { background: var(--t-red); } .pc-bar.ok i { background: var(--med-down); }
.pc-kvs { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 2px 12px; }
.pc-kv { display: flex; justify-content: space-between; gap: 6px; font-size: .76rem; color: var(--med-muted); }
.pc-kv b { color: var(--med-text); font-weight: 600; white-space: nowrap; }
.pc-camw { border-radius: 12px; overflow: hidden; border: 1px solid var(--med-line); background: #000; cursor: pointer; }
.pc-cam { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; }
.pc-ts { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; }
.pc-t { padding: 10px 12px; border-radius: 12px; border: 1px solid var(--med-line); background: var(--med-surface); cursor: pointer; }
.pc-tt { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: .82rem; }
.pc-tt span { display: inline-flex; align-items: center; gap: 6px; color: var(--med-muted); }
.pc-tt ha-icon { --mdc-icon-size: 18px; color: var(--med-muted); }
.pc-t.hot .pc-tt ha-icon { color: var(--pc-hot); }
.pc-tt b { font-size: 1.15rem; } .pc-tt small { font-size: .74rem; color: var(--med-muted); font-weight: 500; }
.pc-tbar { height: 6px; border-radius: 6px; background: var(--med-line); margin: 8px 0 4px; overflow: hidden; }
.pc-tbar i { display: block; height: 100%; background: linear-gradient(90deg, #f7c948, var(--pc-hot)); border-radius: 6px; }
.pc-tn { font-size: .72rem; color: var(--med-muted); }
.pc-xs { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.pc-x { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--med-line); font-size: .74rem; color: var(--med-muted); cursor: pointer; }
.pc-x ha-icon { --mdc-icon-size: 15px; } .pc-x b { color: var(--med-text); }
.pc-btns { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 6px; }
.pc-btn { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; padding: 6px 10px;
  border-radius: 12px; border: 1px solid var(--med-line); background: var(--med-surface); font-size: .8rem; font-weight: 600; text-align: center; }
.pc-btn ha-icon { --mdc-icon-size: 18px; flex: none; }
.pc-btn span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pc-outs { margin-top: 6px; }
.pc-btn:hover { border-color: var(--med-blue); } .pc-btn:focus-visible { outline: 2px solid var(--med-blue); }
.pc-btn.go { color: var(--med-down); border-color: color-mix(in srgb, var(--med-down) 45%, transparent); }
.pc-btn.warn { color: var(--pc-warn); border-color: color-mix(in srgb, var(--pc-warn) 45%, transparent); }
.pc-btn.bad { color: var(--t-red); border-color: color-mix(in srgb, var(--t-red) 40%, transparent); }
.pc-btn.tog.on { color: var(--pc-light); border-color: color-mix(in srgb, var(--pc-light) 45%, transparent); background: color-mix(in srgb, var(--pc-light) 10%, var(--med-surface)); }
.pc-btn.armed { color: var(--pc-warn); border-color: var(--pc-warn); background: color-mix(in srgb, var(--pc-warn) 18%, transparent); animation: pc-pulse 1s ease-in-out infinite; }
@keyframes pc-pulse { 50% { box-shadow: 0 0 0 3px color-mix(in srgb, var(--pc-warn) 30%, transparent); } }
.pc-ss { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 6px; }
.pc-s { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 10px 6px; border-radius: 12px; border: 1px solid var(--med-line); cursor: pointer; text-align: center; }
.pc-s ha-icon { --mdc-icon-size: 18px; color: var(--med-blue); } .pc-s b { font-size: .95rem; } .pc-s span { font-size: .72rem; color: var(--med-muted); }
a.po-link { text-decoration: none; color: var(--med-muted); }
a.po-link:hover { border-color: var(--med-blue); } a.po-link:focus-visible { outline: 2px solid var(--med-blue); }
.po-ext { --mdc-icon-size: 13px !important; opacity: .7; }
.pc-x.po-upd { color: var(--pc-warn); border-color: color-mix(in srgb, var(--pc-warn) 50%, transparent); }
.pc-x.po-upd b { color: var(--pc-warn); }
.empty { padding: 18px; display: flex; flex-direction: column; gap: 6px; font-size: .9rem; } .empty span { color: var(--med-muted); }
ha-card.th-ha {
  --med-bg: var(--ha-card-background, var(--card-background-color, #fff));
  --med-surface: color-mix(in srgb, var(--primary-text-color, #000) 5%, transparent);
  --med-line: var(--divider-color, rgba(127, 127, 127, .25));
  --med-text: var(--primary-text-color, #1f2937); --med-muted: var(--secondary-text-color, #6b7280);
  /* icônes, sélections et contours : couleur principale du thème */
  --med-blue: var(--primary-color, #1d93e3); --med-on-blue: var(--text-primary-color, #fff);
  border-radius: var(--ha-card-border-radius, 12px);
  border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color, #e0e0e0));
}
ha-card.th-ha.light, ha-card.th-v2.light { --med-down: #1d8a4b; --med-green: #4c8a0b; --pc-warn: #b0640a; --pc-light: #8a6500; --t-red: #c62f2f; }
ha-card.th-v2.light { --med-bg: #ffffff; --med-surface: #f2f5f9; --med-line: #dbe2ec; --med-text: #1a2434; --med-muted: #5b6b82; --med-blue: #1673b8;
  box-shadow: 0 1px 3px rgba(26, 36, 52, .08); }
@media (prefers-reduced-motion: reduce) { .pc-btn.armed { animation: none; } }
@container (max-width: 360px) { .pc-job { flex-direction: column; } .pc-thumb { width: 100%; height: 140px; } }
</style>`;

/* ----------------------------------------------------------------- éditeur */

const THEME_SELECT = {
  name: "theme",
  selector: {
    select: {
      mode: "dropdown",
      options: [
        { value: "v2", label: "Style MyElectricalData (bleu nuit)" },
        { value: "auto", label: "Style MyElectricalData, clair ou sombre selon Home Assistant" },
        { value: "ha", label: "Thème Home Assistant (clair ou sombre)" },
      ],
    },
  },
};

/** Éditeur visuel : formulaire Home Assistant construit à partir du schéma. */
function makeEditor(schema, labels, defaults) {
  const hasDays = schema.some((s) => s.name === "days");
  return class extends HTMLElement {
    setConfig(config) {
      this._config = { ...config };
      this._draw();
    }

    set hass(hass) {
      this._hass = hass;
      if (this._form) this._form.hass = hass;
      else this._draw();
    }

    _draw() {
      if (!this._hass || !this._config) return;
      if (!this._form) {
        this._form = document.createElement("ha-form");
        this._form.computeLabel = (s) => labels[s.name] || s.name;
        this._form.addEventListener("value-changed", (ev) => {
          const v = { ...ev.detail.value };
          if (hasDays && v.days !== undefined) v.days = Number(v.days);
          this._config = v;
          this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: v }, bubbles: true, composed: true }));
        });
        this.appendChild(this._form);
      }
      this._form.hass = this._hass;
      this._form.schema = schema;
      this._form.data = hasDays
        ? { ...defaults, ...this._config, days: String(this._config.days || defaults.days) }
        : { ...defaults, ...this._config };
    }
  };
}


/* ------------------------------------------------------- aspirateur robot */

/** Fonctions de l'entité vacuum (VacuumEntityFeature). */
const VF = { PAUSE: 4, STOP: 8, RETURN: 16, FAN: 32, LOCATE: 512, SPOT: 1024, START: 8192 };
/** État de l'aspirateur : libellé, icône, classe. */
const RB_STATE = {
  cleaning: ["Nettoyage en cours", "mdi:robot-vacuum", "print"],
  returning: ["Retour à la base", "mdi:home-import-outline", "print"],
  paused: ["En pause", "mdi:pause-circle-outline", "warn"],
  docked: ["Sur sa base", "mdi:home-battery-outline", "ok"],
  idle: ["À l'arrêt", "mdi:robot-vacuum-variant", "ok"],
  error: ["Erreur", "mdi:robot-vacuum-alert", "bad"],
  offline: ["Hors ligne", "mdi:lan-disconnect", "off"],
};
const rbNorm = (s) => {
  const t = String(s ?? "").toLowerCase();
  if (!t || t === "unavailable" || t === "unknown") return "offline";
  if (/clean|segment|zone|spot|mopping|washing|room/.test(t)) return "cleaning";
  if (/return|going_home|back/.test(t)) return "returning";
  if (/pause/.test(t)) return "paused";
  if (/dock|charg|emptying|drying/.test(t)) return "docked";
  if (/error|stuck/.test(t)) return "error";
  return "idle";
};
/** Messages d'état des intégrations (Roborock, Dreame, Ecovacs…) traduits quand c'est possible. */
const RB_STATUS = [
  [/charging_completed|charge_complete|full/, "Batterie pleine"], [/charging|charg/, "En charge"],
  [/emptying|dust_collect|auto_empty|evacuat/, "Vidage du bac"], [/washing.*mop|mop.*wash/, "Lavage des serpillières"],
  [/drying/, "Séchage des serpillières"], [/segment|room/, "Nettoyage par pièce"], [/zone/, "Nettoyage de zone"],
  [/spot/, "Nettoyage ciblé"], [/mopping/, "Lavage du sol"], [/going_to_target|go_to/, "Déplacement"],
  [/returning|going_home|back_to_dock/, "Retour à la base"], [/updating|upgrade|ota/, "Mise à jour"],
  [/sleep/, "En veille"], [/idle|waiting|standby/, "En attente"], [/paused/, "En pause"], [/cleaning/, "Nettoyage"],
];
const rbStatus = (s) => {
  const t = String(s ?? "").toLowerCase().replace(/\s+/g, "_");
  if (!t || /^(unknown|unavailable|none|ok)$/.test(t)) return null;
  const m = RB_STATUS.find(([re]) => re.test(t));
  return m ? m[1] : String(s).replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
};
/** Puissances d'aspiration courantes, en français. */
const FAN_FR = {
  off: "Arrêt", silent: "Silencieux", quiet: "Silencieux", gentle: "Doux", eco: "Éco", low: "Faible", standard: "Standard",
  balanced: "Équilibré", normal: "Normal", medium: "Moyen", strong: "Fort", high: "Fort", turbo: "Turbo", max: "Max", max_plus: "Max+",
  maxplus: "Max+", custom: "Personnalisé", smart: "Intelligent", auto: "Auto",
  // modes et réglages courants (Dreame, Roborock, Ecovacs…)
  sweeping: "Balayage", mopping: "Lavage", sweeping_and_mopping: "Balayage et lavage", mopping_after_sweeping: "Lavage après balayage",
  vacuum: "Aspiration", vacuum_and_mop: "Aspiration et lavage", mop: "Lavage", vacuuming: "Aspiration",
  slightly_dry: "Légèrement sec", moist: "Humide", wet: "Mouillé", dry: "Sec",
  quick: "Rapide", deep: "Approfondi", deep_plus: "Approfondi+", fast: "Rapide",
  medium_high: "Moyen-élevé", very_high: "Très élevé", ultra: "Ultra", none: "Aucun", on: "Activé",
};
const fanFr = (f) => FAN_FR[String(f).toLowerCase().replace(/[\s-]+/g, "_")] || String(f).replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
/** Consommables : mot-clé, libellé, icône. */
const CONSUMABLES = [
  [/main_brush|brosse_principale|roller_brush|rolling_brush/, "Brosse principale", "mdi:brush"],
  [/side_brush|brosse_laterale/, "Brosse latérale", "mdi:brush-variant"],
  [/filter|filtre/, "Filtre", "mdi:air-filter"],
  [/sensor|capteur|sensor_dirty/, "Capteurs", "mdi:eye-outline"],
  [/mop|serpill|pad|lingette/, "Serpillière", "mdi:water-outline"],
  [/dust_bag|sac/, "Sac à poussière", "mdi:delete-outline"],
  [/strainer|detergent|cleaning_solution|cleaning_fluid/, "Produit nettoyant", "mdi:spray-bottle"],
  [/silver_ion|ion/, "Module ions argent", "mdi:shield-sun-outline"],
];
/** Statistiques : mot-clé, libellé, icône, type. */
const RB_STATS = [
  [/(total|cumul)[a-z_]*(area|surface)/, "Surface totale", "mdi:texture-box", "area"],
  [/(total|cumul)[a-z_]*(time|duration|duree)/, "Temps total", "mdi:timer-outline", "dur"],
  [/(total|cumul)?[a-z_]*(clean(ing)?_count|count|nombre)/, "Nettoyages", "mdi:counter", "num"],
  [/(area|surface)/, "Dernière surface", "mdi:texture-box", "area"],
  [/(clean(ing)?_time|duration|duree|cleaning_duration)/, "Dernière durée", "mdi:timer-sand", "dur"],
  [/last_clean_(end|start)|last_cleaning|dernier/, "Dernier nettoyage", "mdi:calendar-check", "date"],
];
/** Rotation de la carte : point affiché (fractions 0..1) ↔ point de l'image. */
const unrot = (X, Y, rot) => (rot === 90 ? [Y, 1 - X] : rot === 180 ? [1 - X, 1 - Y] : rot === 270 ? [1 - Y, X] : [X, Y]);
const dorot = (u, v, rot) => (rot === 90 ? [1 - v, u] : rot === 180 ? [1 - u, 1 - v] : rot === 270 ? [v, 1 - u] : [u, v]);
const bbox = (pts) => [Math.floor(Math.min(...pts.map((p) => p[0]))), Math.floor(Math.min(...pts.map((p) => p[1]))),
  Math.ceil(Math.max(...pts.map((p) => p[0]))), Math.ceil(Math.max(...pts.map((p) => p[1])))];
const area = (pts) => { const [a, b, c, d] = bbox(pts); return (c - a) * (d - b); };
const near = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 48;
/** Point dans un polygone (lancer de rayon). */
const inPoly = (x, y, pts) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const toSecs = (v, unit) => {
  if (v === null || !Number.isFinite(v)) return null;
  const u = String(unit || "s").toLowerCase();
  return v * (u === "d" ? 86400 : u === "h" ? 3600 : u === "min" ? 60 : u === "ms" ? 0.001 : 1);
};

const RB_DEFAULTS = {
  title: "",
  icon: "mdi:robot-vacuum",
  icon_color: "",
  show_map: true, show_rooms: true, show_controls: true, show_consumables: true, show_stats: true,
  expanded: ["map"], // sections dépliées au départ : settings, map, rooms, consumables, stats
  rotate: 0, // rotation de la carte du logement : 0, 90, 180, 270
  room_labels: true, show_zones: true,
  plan: "", // plan du logement superposé : /local/plan.png ou media-source://media_source/local/plan.png
  plan_opacity: 0.6,
  theme: "v2",
};

class RobotCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement("electromenager-robot-card-editor");
  }

  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    this._config = { ...RB_DEFAULTS, ...(config || {}) };
    this._map = null;
    this._sig = null;
    this._sel ||= {};
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    if (!this._clicks) {
      this.shadowRoot.addEventListener("click", (this._clicks = (ev) => this._onClick(ev)));
      this.shadowRoot.addEventListener("input", (ev) => {
      const o = ev.target.closest?.("[data-opacity]");
      if (!o) return;
      this._planOp = Number(o.value) / 100;
      try { localStorage.setItem("electromenager-robot:plan-opacity", String(this._planOp)); } catch (e) { /* stockage indisponible */ }
      if (this._mb?.plan) this._mb.plan.style.opacity = this._planOp;
    });
    this.shadowRoot.addEventListener("change", (ev) => {
        const sel = ev.target.closest?.("[data-select]");
        if (sel) this._hass?.callService("select", "select_option", { entity_id: sel.dataset.select, option: sel.value });
      });
    }
    this._render();
  }

  set hass(hass) {
    if (this._hass?.entities !== hass.entities || this._hass?.devices !== hass.devices) this._map = null;
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return 8;
  }

  _st(id) {
    return id ? this._hass?.states?.[id] : undefined;
  }

  _num(id) {
    const s = this._st(id);
    if (!s || s.state === "unavailable" || s.state === "unknown" || s.state === "") return null;
    const v = Number(s.state);
    return Number.isFinite(v) ? v : null;
  }

  /** Robots et entités de leur appareil, rangées par rôle. */
  _resolve() {
    if (this._map) return this._map;
    const hass = this._hass, c = this._config, reg = hass.entities || {};
    const want = (Array.isArray(c.robots) ? c.robots : c.robots ? [c.robots] : []).map((x) => (typeof x === "object" ? x : { entity: x }));
    const ids = want.length ? want.map((w) => w.entity).filter((id) => hass.states[id])
      : Object.keys(hass.states).filter((id) => id.startsWith("vacuum.") && !reg[id]?.hidden).sort();
    const list = ids.map((vac) => {
      const w = want.find((x) => x.entity === vac) || {};
      const dev = reg[vac]?.device_id;
      const mine = dev ? Object.keys(reg).filter((id) => reg[id].device_id === dev && id !== vac && !reg[id].hidden && hass.states[id]) : [];
      const r = { vac, dev, platform: reg[vac]?.platform, name: w.name || null, battery: null, status: null, error: null, dock: null,
        map: w.map || null, cons: [], resets: [], stats: [], selects: [], roomsCfg: w.rooms || c.rooms || null };
      const obj = (id) => id.split(".")[1];
      for (const id of mine) {
        const dom = id.split(".")[0], o = obj(id), a = hass.states[id].attributes || {};
        if (dom === "sensor") {
          if (!r.battery && (a.device_class === "battery" || /_battery(_level)?$|_batterie$/.test(o))) { r.battery = id; continue; }
          if (/(vacuum_)?error$|erreur$/.test(o) && !/dock/.test(o)) { r.error ||= id; continue; }
          if (/dock.*(status|error|state)|station/.test(o)) { r.dock ||= id; continue; }
          if (/_(status|statut|state|etat)$/.test(o) && !Number.isFinite(Number(hass.states[id].state))) { r.status ||= id; continue; }
          const cons = CONSUMABLES.find(([re]) => re.test(o));
          if (cons && (a.unit_of_measurement === "%" || a.device_class === "duration" || /^(h|min|s|d)$/.test(a.unit_of_measurement || ""))
            && /(left|remaining|life|restant|time|percent|lifespan|_level)/.test(o)) { r.cons.push({ id, cons }); continue; }
          const st = RB_STATS.find(([re]) => re.test(o));
          if (st) { if (!r.stats.some((x) => x.st[1] === st[1])) r.stats.push({ id, st }); continue; }
        } else if (dom === "button" && /reset|reinit/.test(o)) r.resets.push(id);
        else if (dom === "select") {
          // Dreame & co créent un réglage par pièce (aspiration, serpillière…) et un choix de carte : ignorés
          const fn = String(hass.states[id].attributes?.friendly_name || "");
          if (!/room_?\d|_piece_|segment|selected_map|map_|carte|_floor/.test(o) && !/\b(chambre|couloir|cuisine|salon|salle|bureau|entrée|room)\b/i.test(fn.replace(/^\S+\s/, ""))) r.selects.push(id);
        }
        else if ((dom === "image" || dom === "camera") && !w.map) {
          if (!r.map || /map|carte/.test(o)) r.map = id;
        }
      }
      // un consommable : la valeur en % d'abord, la durée restante en second
      const byName = {};
      for (const x of r.cons) {
        const k = x.cons[1], a = hass.states[x.id].attributes || {};
        const e = (byName[k] ||= { label: k, icon: x.cons[2], pct: null, time: null, reset: null });
        if (a.unit_of_measurement === "%") e.pct ||= x.id; else e.time ||= x.id;
      }
      for (const e of Object.values(byName)) {
        const re = CONSUMABLES.find(([, l]) => l === e.label)[0];
        e.reset = r.resets.find((b) => re.test(obj(b))) || null;
      }
      r.consumables = Object.values(byName);
      const d = hass.devices?.[dev] || {};
      r.devName = d.name_by_user || d.name || hass.states[vac].attributes?.friendly_name || "Aspirateur";
      r.name ||= r.devName;
      r.model = [d.manufacturer, d.model].filter(Boolean).join(" ");
      return r;
    });
    this._map = list;
    return list;
  }

  _status(r) {
    const s = this._st(r.vac);
    if (!s) return "offline";
    const err = this._st(r.error)?.state;
    if (err && !/^(none|ok|no_error|0|unknown|unavailable|aucune)$/i.test(err)) return "error";
    return rbNorm(s.state);
  }

  /** Pièces : configurées (rooms), sinon lues sur l'aspirateur (Dreame…) ou demandées à Roborock. */
  _rooms(r) {
    if (Array.isArray(r.roomsCfg)) return r.roomsCfg.map((x, i) => ({ id: x.id ?? x.segment ?? x.segments ?? i, name: x.name || `Pièce ${i + 1}`, icon: x.icon, service: x.service, data: x.data }));
    const a = this._st(r.vac)?.attributes || {};
    let rooms = a.rooms;
    if (rooms && !Array.isArray(rooms) && typeof rooms === "object") {
      const vals = Object.values(rooms);
      if (vals.every(Array.isArray)) {
        // une liste par carte : celle de la carte en cours (selected_map), sinon la première
        const cur = a.selected_map != null ? rooms[a.selected_map] : null;
        rooms = cur || vals[0] || [];
      } else rooms = Object.entries(rooms).map(([id, v]) => (typeof v === "object" ? { id, ...v } : { id, name: v }));
    }
    if (Array.isArray(rooms) && rooms.length) return rooms.filter((x) => x && typeof x === "object").map((x) => ({ id: x.id ?? x.segment_id ?? x.room_id, name: x.name || x.custom_name || `Pièce ${x.id}`, icon: x.icon }));
    if (r.platform === "roborock" && this._hass?.callService) {
      this._rbRooms ||= {};
      if (this._rbRooms[r.vac] === undefined) {
        this._rbRooms[r.vac] = null;
        Promise.resolve(this._hass.callService("roborock", "get_maps", {}, { entity_id: r.vac }, false, true)).then((res) => {
          const maps = res?.response?.[r.vac]?.maps || [];
          const m = maps.find((x) => x.flag === 0) || maps[0];
          this._rbRooms[r.vac] = m?.rooms ? Object.entries(m.rooms).map(([id, name]) => ({ id: Number(id), name })) : [];
          this._sig = null;
          this._render();
        }).catch(() => { this._rbRooms[r.vac] = []; });
      }
      return this._rbRooms[r.vac] || [];
    }
    return [];
  }

  /** Lance le nettoyage des pièces choisies, avec le service de l'intégration. */
  _cleanRooms(r, rooms) {
    const ids = rooms.map((x) => x.id).flat().map((x) => (Number.isFinite(Number(x)) ? Number(x) : x));
    const custom = rooms.find((x) => x.service);
    if (custom) {
      for (const x of rooms) {
        const [d, s] = String(x.service).split(".");
        this._hass.callService(d, s, { entity_id: r.vac, ...(x.data || {}) });
      }
      return;
    }
    const p = r.platform;
    if (p === "dreame_vacuum") this._hass.callService("dreame_vacuum", "vacuum_clean_segment", { entity_id: r.vac, segments: ids });
    else if (p === "xiaomi_miio") this._hass.callService("xiaomi_miio", "vacuum_clean_segment", { entity_id: r.vac, segments: ids });
    else if (p === "ecovacs") this._hass.callService("vacuum", "send_command", { entity_id: r.vac, command: "spot_area", params: { rooms: ids.join(","), cleanings: 1 } });
    else this._hass.callService("vacuum", "send_command", { entity_id: r.vac, command: "app_segment_clean", params: [{ segments: ids, repeat: 1 }] });
  }

  _onClick(ev) {
    const t = ev.target;
    const fold = t.closest?.("[data-fold]");
    if (fold) {
      this._open[fold.dataset.fold] = !this._open[fold.dataset.fold];
      try { localStorage.setItem("electromenager-robot:open", JSON.stringify(this._open)); } catch (e) { /* stockage indisponible */ }
      this._sig = null; this._render(); return;
    }
    const tab = t.closest?.("[data-tab]");
    if (tab) {
      this._tab = tab.dataset.tab;
      try { localStorage.setItem("electromenager-robot:tab", JSON.stringify(this._tab)); } catch (e) { /* stockage indisponible */ }
      this._sig = null; this._render(); return;
    }
    const list = this._resolve();
    const r = list.find((x) => x.vac === this._cur) || list[0];
    const act = t.closest?.("[data-act]");
    if (act && r) {
      const a = act.dataset.act;
      if (a === "fan") this._hass.callService("vacuum", "set_fan_speed", { entity_id: r.vac, fan_speed: act.dataset.v });
      else if (a === "mode") { (this._mode ||= {})[r.vac] = act.dataset.v; }
      else if (a === "plancal") { this._cal = { vac: r.vac, pairs: [], phase: "map" }; }
      else if (a === "plancancel") { this._cal = null; }
      else if (a === "planreset") { this._planStore(r.vac, null); this._cal = null; }
      else if (a === "plancopy") { try { navigator.clipboard?.writeText(act.dataset.v); act.querySelector("span").textContent = "Copié ✓"; return; } catch (e) { /* presse-papiers indisponible */ } }
      else if (a === "zclear") { if (this._zone) delete this._zone[r.vac]; if (this._pt) delete this._pt[r.vac]; }
      else if (a === "zone" && this._zone?.[r.vac]) {
        const [[x1, y1], [x2, y2]] = this._zone[r.vac];
        const z = [Math.round(Math.min(x1, x2)), Math.round(Math.min(y1, y2)), Math.round(Math.max(x1, x2)), Math.round(Math.max(y1, y2))];
        if (r.platform === "dreame_vacuum") this._hass.callService("dreame_vacuum", "vacuum_clean_zone", { entity_id: r.vac, zone: z, repeats: 1 });
        else if (r.platform === "xiaomi_miio") this._hass.callService("xiaomi_miio", "vacuum_clean_zone", { entity_id: r.vac, zone: [z], repeats: 1 });
        else this._hass.callService("vacuum", "send_command", { entity_id: r.vac, command: "app_zoned_clean", params: [[...z, 1]] });
        delete this._zone[r.vac];
      } else if (a === "goto" && this._pt?.[r.vac]) {
        const [x, y] = this._pt[r.vac].map(Math.round);
        if (r.platform === "dreame_vacuum") this._hass.callService("dreame_vacuum", "vacuum_goto", { entity_id: r.vac, x, y });
        else if (r.platform === "xiaomi_miio") this._hass.callService("xiaomi_miio", "vacuum_goto", { entity_id: r.vac, x_coord: x, y_coord: y });
        else this._hass.callService("vacuum", "send_command", { entity_id: r.vac, command: "app_goto_target", params: [x, y] });
        delete this._pt[r.vac];
      }
      else if (a === "rooms") {
        const sel = this._rooms(r).filter((x) => (this._sel[r.vac] || []).includes(String(x.id)));
        if (sel.length) { this._cleanRooms(r, sel); this._sel[r.vac] = []; }
      } else if (a === "reset") {
        // remise à zéro d'un consommable : premier clic arme, second dans les 5 s confirme
        const key = `reset:${act.dataset.v}`;
        if (this._armed !== key) {
          this._armed = key;
          clearTimeout(this._armTimer);
          this._armTimer = setTimeout(() => { this._armed = null; this._sig = null; this._render(); }, 5000);
        } else { this._armed = null; this._hass.callService("button", "press", { entity_id: act.dataset.v }); }
      } else this._hass.callService("vacuum", a, { entity_id: r.vac });
      this._sig = null; this._render(); return;
    }
    const room = t.closest?.("[data-room]");
    if (room && r) {
      const cur = new Set(this._sel[r.vac] || []);
      cur.has(room.dataset.room) ? cur.delete(room.dataset.room) : cur.add(room.dataset.room);
      this._sel[r.vac] = [...cur];
      this._sig = null; this._render(); return;
    }
    const el = t.closest?.("[data-entity]");
    if (el?.dataset.entity) {
      const e = new Event("hass-more-info", { bubbles: true, composed: true });
      e.detail = { entityId: el.dataset.entity };
      this.dispatchEvent(e);
    }
  }

  /** Section repliable : en-tête cliquable avec résumé, contenu affiché seulement si dépliée. */
  _fold(key, icon, title, summary, body) {
    if (!this._open) {
      try { this._open = JSON.parse(localStorage.getItem("electromenager-robot:open") || "null"); } catch (e) { this._open = null; }
      const def = Array.isArray(this._config.expanded) ? this._config.expanded : ["map"];
      this._open ||= Object.fromEntries(["settings", "map", "rooms", "consumables", "stats"].map((k) => [k, def.includes(k)]));
    }
    const open = !!this._open[key];
    return `<div class="pc-sec rb-fold ${open ? "open" : ""}"><button class="pc-h rb-fh" data-fold="${key}" aria-expanded="${open}"><ha-icon icon="${icon}"></ha-icon>${title}
      ${!open && summary ? `<span class="rb-fs">${summary}</span>` : ""}<ha-icon class="rb-chev" icon="mdi:chevron-down"></ha-icon></button>${open ? body : ""}</div>`;
  }

  _render() {
    if (!this._config || !this._hass || !this.shadowRoot) return;
    const c = this._config, list = this._resolve();
    if (this._tab === undefined) { try { this._tab = JSON.parse(localStorage.getItem("electromenager-robot:tab") || "null"); } catch (e) { this._tab = null; } }
    const r = list.find((x) => x.vac === this._tab) || list.find((x) => ["cleaning", "returning", "paused", "error"].includes(this._status(x))) || list[0];
    this._cur = r?.vac;
    const ids = list.flatMap((x) => [x.vac, x.battery, x.status, x.error, x.dock, x.map, ...x.selects, ...x.stats.map((s) => s.id),
      ...x.consumables.flatMap((e) => [e.pct, e.time])]).filter(Boolean);
    const sig = `${c.theme}|${this._hass.themes?.darkMode}|${r?.vac}|${this._armed}|${JSON.stringify(this._sel)}|${JSON.stringify(this._open)}|${JSON.stringify(this._rbRooms || {})}|${Math.floor(Date.now() / 60000)}|`
      + ids.map((id) => this._st(id)?.state ?? "-").join("|") + JSON.stringify(this._st(r?.vac)?.attributes || {}) + (this._st(r?.map)?.attributes?.entity_picture || "");
    if (sig === this._sig) return;
    this._sig = sig;

    const statuses = list.map((x) => this._status(x));
    let body = "";
    if (!r) {
      body = `<div class="empty">Aucun aspirateur robot trouvé<span>Ajoutez l'intégration de votre robot (Roborock, Dreame, Ecovacs, Xiaomi, iRobot…) : la carte affiche toutes les entités vacuum.</span></div>`;
    } else {
      const s = this._st(r.vac), a = s?.attributes || {}, status = this._status(r), feat = Number(a.supported_features) || 0;
      const [stLabel, stIcon, stCls] = RB_STATE[status];
      const tabs = list.length > 1 ? `<div class="pc-tabs" role="tablist">${list.map((x, i) => `<button class="pc-tab ${x.vac === r.vac ? "on" : ""}" role="tab" aria-selected="${x.vac === r.vac}" data-tab="${esc(x.vac)}">
          <i class="pc-dot ${RB_STATE[statuses[i]][2]}"></i>${esc(x.name)}</button>`).join("")}</div>` : "";

      // --- état, batterie
      const bat = this._num(r.battery) ?? (Number.isFinite(Number(a.battery_level)) ? Number(a.battery_level) : null);
      const stTxt = `${this._st(r.status)?.state || ""} ${a.status || ""}`;
      const charging = !/complet|full|pleine/i.test(stTxt) && (/charg/i.test(stTxt) || (status === "docked" && bat !== null && bat < 100));
      const errTxt = status === "error" ? rbStatus(this._st(r.error)?.state) : null;
      const msg = errTxt || rbStatus(this._st(r.status)?.state ?? a.status);
      const showMsg = msg && msg.toLowerCase() !== stLabel.toLowerCase();
      const batIcon = bat === null ? "mdi:battery-unknown" : charging ? `mdi:battery-charging${bat >= 95 ? "-100" : bat >= 10 ? `-${Math.max(10, Math.round(bat / 10) * 10)}` : "-outline"}`
        : bat >= 95 ? "mdi:battery" : bat < 10 ? "mdi:battery-alert-variant-outline" : `mdi:battery-${Math.max(10, Math.round(bat / 10) * 10)}`;
      const batCls = bat === null ? "" : bat <= 15 ? "bad" : bat <= 30 ? "warn" : "ok";
      const state = `<div class="rb-top">
        <div class="pc-state ${stCls}" data-entity="${esc(r.vac)}"><ha-icon icon="${stIcon}"></ha-icon>
          <div><b>${stLabel}</b>${showMsg ? `<span>${esc(msg)}</span>` : r.model ? `<span>${esc(r.model)}</span>` : ""}</div></div>
        ${bat !== null ? `<div class="rb-bat ${batCls}" data-entity="${esc(r.battery || r.vac)}"><ha-icon icon="${batIcon}"></ha-icon><b>${fmt(bat)} %</b><span>${charging ? "En charge" : "Batterie"}</span>
          <div class="rb-bbar"><i style="width:${Math.max(0, Math.min(100, bat))}%"></i></div></div>` : ""}
      </div>${r.dock && rbStatus(this._st(r.dock)?.state) ? `<div class="pc-xs"><span class="pc-x" data-entity="${esc(r.dock)}"><ha-icon icon="mdi:home-outline"></ha-icon>Station <b>${esc(rbStatus(this._st(r.dock).state))}</b></span></div>` : ""}`;

      // --- commandes
      const btn = (act, icon, label, cls = "") => `<button class="pc-btn ${cls}" data-act="${act}" title="${esc(label)}"><ha-icon icon="${icon}"></ha-icon><span>${label}</span></button>`;
      const has = (f) => !feat || (feat & f) === f;
      const busy = status === "cleaning" || status === "returning";
      const ctl = c.show_controls === false || status === "offline" ? [] : [
        !busy ? btn("start", "mdi:play", status === "paused" ? "Reprendre" : "Nettoyer", "go") : "",
        busy && has(VF.PAUSE) ? btn("pause", "mdi:pause", "Pause", "warn") : "",
        (busy || status === "paused") && has(VF.STOP) ? btn("stop", "mdi:stop", "Arrêter", "bad") : "",
        status !== "docked" && status !== "returning" && has(VF.RETURN) ? btn("return_to_base", "mdi:home-import-outline", "Retour base") : "",
        feat & VF.SPOT && !busy ? btn("clean_spot", "mdi:target", "Ciblé") : "",
        feat & VF.LOCATE ? btn("locate", "mdi:map-marker-question-outline", "Localiser") : "",
      ].filter(Boolean);
      const fans = Array.isArray(a.fan_speed_list) && a.fan_speed_list.length && (feat & VF.FAN || !feat) && c.show_controls !== false && status !== "offline"
        ? `<div class="rb-fans" role="radiogroup" aria-label="Puissance d'aspiration">${a.fan_speed_list.map((f) => `<button class="rb-chip ${f === a.fan_speed ? "on" : ""}" data-act="fan" data-v="${esc(f)}" role="radio" aria-checked="${f === a.fan_speed}">${esc(fanFr(f))}</button>`).join("")}</div>` : "";
      const name = (id) => String(this._st(id)?.attributes?.friendly_name || id).replace(new RegExp(`^${r.devName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*`, "i"), "");
      const selects = c.show_controls === false ? "" : r.selects.map((id) => {
        const st = this._st(id), opts = st?.attributes?.options || [];
        if (!opts.length || st.state === "unavailable") return "";
        return `<label class="rb-sel"><span>${esc(name(id))}</span><select data-select="${esc(id)}">${opts.map((o) => `<option value="${esc(o)}" ${o === st.state ? "selected" : ""}>${esc(fanFr(o))}</option>`).join("")}</select></label>`;
      }).filter(Boolean).join("");
      const setSum = [a.fan_speed ? esc(fanFr(a.fan_speed)) : "", ...r.selects.filter((id) => { const v = this._st(id)?.state; return v && !/^(unavailable|unknown)$/.test(v); }).slice(0, 1).map((id) => esc(fanFr(this._st(id).state)))].filter(Boolean).join(" · ");
      const ctlHtml = (ctl.length ? `<div class="pc-sec"><div class="pc-btns">${ctl.join("")}</div></div>` : "")
        + (fans || selects ? this._fold("settings", "mdi:tune-variant", "Réglages", setSum,
          `${fans ? `<div class="rb-sub">Aspiration</div>${fans}` : ""}${selects ? `<div class="rb-sels">${selects}</div>` : ""}`) : "");

      // --- carte du logement
      const mapSt = this._st(r.map);
      const mapPic = mapSt?.attributes?.entity_picture;
      const mapOn = c.show_map !== false && mapPic && mapSt.state !== "unavailable";
      this._mapSrc = mapOn ? `${mapPic}${r.map.startsWith("camera.") ? `${mapPic.includes("?") ? "&" : "?"}t=${Math.floor(Date.now() / (busy ? 10000 : 60000))}` : ""}` : null;
      const geo = mapOn ? this._geo(r) : null;
      const mode = this._mode?.[r.vac] || "rooms";
      const zone = this._zone?.[r.vac], pt = this._pt?.[r.vac];
      const tools = geo?.cal && status !== "offline" && c.show_controls !== false ? `<div class="rb-modes" role="radiogroup" aria-label="Action sur la carte">
          ${geo.rooms.length ? `<button class="rb-chip ${mode === "rooms" ? "on" : ""}" data-act="mode" data-v="rooms" role="radio" aria-checked="${mode === "rooms"}"><ha-icon icon="mdi:floor-plan"></ha-icon>Pièces</button>` : ""}
          ${this._can(r, "zone") ? `<button class="rb-chip ${mode === "zone" ? "on" : ""}" data-act="mode" data-v="zone" role="radio" aria-checked="${mode === "zone"}"><ha-icon icon="mdi:selection-drag"></ha-icon>Zone</button>` : ""}
          ${this._can(r, "goto") ? `<button class="rb-chip ${mode === "goto" ? "on" : ""}" data-act="mode" data-v="goto" role="radio" aria-checked="${mode === "goto"}"><ha-icon icon="mdi:map-marker-radius-outline"></ha-icon>Aller ici</button>` : ""}
        </div>
        ${mode === "zone" ? `<div class="rb-hint">${zone ? "" : "Tracez un rectangle sur la carte."}</div>${zone ? `<div class="rb-zact"><button class="pc-btn go" data-act="zone"><ha-icon icon="mdi:play"></ha-icon><span>Nettoyer la zone</span></button><button class="pc-btn" data-act="zclear"><ha-icon icon="mdi:close"></ha-icon><span>Effacer</span></button></div>` : ""}` : ""}
        ${mode === "goto" ? `<div class="rb-hint">${pt ? "" : "Touchez un point de la carte."}</div>${pt ? `<div class="rb-zact"><button class="pc-btn go" data-act="goto"><ha-icon icon="mdi:map-marker-right-outline"></ha-icon><span>Aller ici</span></button><button class="pc-btn" data-act="zclear"><ha-icon icon="mdi:close"></ha-icon><span>Effacer</span></button></div>` : ""}` : ""}
        ${mode === "rooms" && geo.rooms.length ? ((this._sel[r.vac] || []).length
          ? `<button class="pc-btn go rb-go" data-act="rooms"><ha-icon icon="mdi:play"></ha-icon><span>Nettoyer ${(this._sel[r.vac] || []).length} pièce${(this._sel[r.vac] || []).length > 1 ? "s" : ""}</span></button>`
          : `<div class="rb-hint">Touchez les pièces à nettoyer sur la carte.</div>`) : ""}` : "";
      const planTools = mapOn && c.plan ? this._planTools(r) : "";
      const mapHtml = mapOn ? this._fold("map", "mdi:map-outline", "Carte", "", `<div class="rb-mapslot"></div>${tools}${planTools}`) : "";
      this._mapR = mapOn && this._open?.map ? r : null;

      // --- nettoyage par pièce
      const rooms = c.show_rooms !== false && status !== "offline" ? this._rooms(r) : [];
      const sel = this._sel[r.vac] || [];
      const roomsHtml = rooms.length ? this._fold("rooms", "mdi:floor-plan", "Pièces", sel.length ? `${sel.length} choisie${sel.length > 1 ? "s" : ""}` : `${rooms.length}`, `
        <div class="rb-rooms">${rooms.map((x) => `<button class="rb-chip ${sel.includes(String(x.id)) ? "on" : ""}" data-room="${esc(String(x.id))}" aria-pressed="${sel.includes(String(x.id))}">${x.icon ? `<ha-icon icon="${esc(x.icon)}"></ha-icon>` : ""}${esc(x.name)}</button>`).join("")}</div>
        <button class="pc-btn go rb-go" data-act="rooms" ${sel.length ? "" : "disabled"}><ha-icon icon="mdi:play"></ha-icon><span>${sel.length ? `Nettoyer ${sel.length} pièce${sel.length > 1 ? "s" : ""}` : "Choisissez les pièces"}</span></button>`) : "";

      // --- consommables
      const cons = c.show_consumables !== false ? r.consumables.map((e) => {
        const pct = this._num(e.pct), tSt = this._st(e.time), tv = this._num(e.time);
        const secs = tv === null ? null : toSecs(tv, tSt?.attributes?.unit_of_measurement);
        if (pct === null && secs === null) return "";
        const lv = pct !== null ? (pct <= 10 ? "bad" : pct <= 25 ? "warn" : "ok") : secs !== null ? (secs <= 0 ? "bad" : secs <= 10 * 3600 ? "warn" : "") : null;
        const left = secs === null ? null : secs <= 0 ? "À remplacer" : `${fmt(Math.round(secs / 3600))} h restantes`;
        const armed = this._armed === `reset:${e.reset}`;
        return `<div class="rb-cons ${lv || ""}" data-entity="${esc(e.pct || e.time)}"><ha-icon icon="${e.icon}"></ha-icon>
          <div class="rb-cn"><b>${e.label}</b><span>${left || (pct !== null && pct <= 10 ? "À remplacer" : "")}</span>
          ${pct !== null ? `<div class="pc-bar ${lv}"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>` : ""}</div>
          ${pct !== null ? `<b class="rb-cp">${fmt(pct)} %</b>` : ""}
          ${e.reset ? `<button class="rb-reset ${armed ? "armed" : ""}" data-act="reset" data-v="${esc(e.reset)}" title="${armed ? "Remettre à zéro : cliquez encore pour confirmer" : `Remettre à zéro (${e.label} remplacé)`}"><ha-icon icon="${armed ? "mdi:check-bold" : "mdi:restore"}"></ha-icon></button>` : ""}</div>`;
      }).filter(Boolean) : [];
      const worst = r.consumables.map((e) => ({ e, p: this._num(e.pct), h: this._num(e.time) === null ? null : toSecs(this._num(e.time), this._st(e.time)?.attributes?.unit_of_measurement) / 3600 }))
        .map((x) => ({ ...x, k: x.p ?? (x.h === null ? 999 : Math.min(100, x.h)) })).sort((x, y) => x.k - y.k)[0];
      const consSum = !worst ? "" : worst.k <= 25 ? `<b class="${worst.k <= 10 ? "bad" : "warn"}">${esc(worst.e.label)} ${worst.p !== null ? `${fmt(worst.p)} %` : `${fmt(Math.max(0, worst.h))} h`}</b>` : "Tout est en bon état";
      const consHtml = cons.length ? this._fold("consumables", "mdi:tools", "Consommables", consSum, `<div class="rb-conss">${cons.join("")}</div>`) : "";

      // --- statistiques
      const SHOW = ["Dernière surface", "Dernière durée", "Dernier nettoyage", "Surface totale", "Temps total", "Nettoyages"];
      const order = (x) => SHOW.indexOf(x.st[1]);
      const stats = c.show_stats !== false ? [...r.stats].sort((x, y) => order(x) - order(y)).map(({ id, st }) => {
        const S = this._st(id), v = this._num(id), u = S?.attributes?.unit_of_measurement;
        if (v === 0 && /^Dernière/.test(st[1])) return "";
        let txt = null;
        if (st[3] === "area" && v !== null) txt = `${fmt(v, v < 100 ? 1 : 0)} m²`;
        else if (st[3] === "dur" && v !== null) txt = dur(toSecs(v, u));
        else if (st[3] === "num" && v !== null) txt = fmt(v);
        else if (st[3] === "date" && S && !/unknown|unavailable/.test(S.state)) { const d = new Date(S.state); txt = isNaN(d) ? null : when(d); }
        return txt ? `<div class="pc-s" data-entity="${esc(id)}"><ha-icon icon="${st[2]}"></ha-icon><b>${esc(txt)}</b><span>${st[1]}</span></div>` : "";
      }).filter(Boolean) : [];
      const sv = (label) => { const x = r.stats.find((y) => y.st[1] === label); return x ? this._num(x.id) : null; };
      const statSum = [sv("Nettoyages") !== null ? `${fmt(sv("Nettoyages"))} nettoyages` : "", sv("Surface totale") !== null ? `${fmt(sv("Surface totale"))} m²` : ""].filter(Boolean).join(" · ");
      const statsHtml = stats.length ? this._fold("stats", "mdi:chart-box-outline", "Statistiques", statSum, `<div class="pc-ss">${stats.join("")}</div>`) : "";

      body = tabs + `<div class="pc-sec">${state}</div>` + ctlHtml + mapHtml + roomsHtml + consHtml + statsHtml;
    }
    const title = c.title || (list.length === 1 ? list[0].name : "Aspirateurs robots");
    const sub = !list.length ? "" : list.length === 1 ? RB_STATE[statuses[0]][0] : `${list.length} robots · ${statuses.filter((x) => x === "cleaning").length ? "nettoyage en cours" : "au repos"}`;
    this.shadowRoot.innerHTML = `${STYLE}${RB_STYLE}<ha-card class="${themeClass(c.theme, this._hass)} ${statuses.includes("error") ? "pc-alert" : ""}">
      <header><div class="brand"><ha-icon class="pc-icon" icon="${esc(c.icon || "mdi:robot-vacuum")}" style="color:${esc(c.icon_color || "var(--med-blue)")}"></ha-icon>
        <div><div class="title">${esc(title)}</div><div class="sub">${esc(sub)}</div></div></div></header>
      ${body}
    </ha-card>`;
    const slot = this.shadowRoot.querySelector(".rb-mapslot");
    if (slot && this._mapR) { slot.appendChild(this._mapBox(this._mapR)); this._mapDraw(); }
  }

  /* ------------------------------------------------ carte interactive */

  /** Transformation affine (coordonnées du robot → pixels de l'image) à partir de 3 points. */
  static affine(pts) {
    const [p1, p2, p3] = pts;
    const solve = (k) => {
      const [x1, y1, x2, y2, x3, y3] = [p1.vacuum.x, p1.vacuum.y, p2.vacuum.x, p2.vacuum.y, p3.vacuum.x, p3.vacuum.y];
      const d = x1 * (y2 - y3) - y1 * (x2 - x3) + (x2 * y3 - x3 * y2);
      if (!d) return null;
      const [m1, m2, m3] = [p1.map[k], p2.map[k], p3.map[k]];
      return [(m1 * (y2 - y3) - y1 * (m2 - m3) + (m2 * y3 - m3 * y2)) / d,
        (x1 * (m2 - m3) - m1 * (x2 - x3) + (x2 * m3 - x3 * m2)) / d,
        (x1 * (y2 * m3 - y3 * m2) - y1 * (x2 * m3 - x3 * m2) + m1 * (x2 * y3 - x3 * y2)) / d];
    };
    const X = solve("x"), Y = solve("y");
    if (!X || !Y) return null;
    const det = X[0] * Y[1] - X[1] * Y[0];
    if (!det) return null;
    return {
      X, Y,
      to: (x, y) => [X[0] * x + X[1] * y + X[2], Y[0] * x + Y[1] * y + Y[2]],
      from: (mx, my) => { const u = mx - X[2], v = my - Y[2]; return [(Y[1] * u - X[1] * v) / det, (-Y[0] * u + X[0] * v) / det]; },
    };
  }

  /** Géométrie de la carte : calibration, pièces, robot et base (attributs de l'entité image ou camera). */
  _geo(r) {
    const a = this._st(r.map)?.attributes || {}, v = this._st(r.vac)?.attributes || {};
    let cal = null;
    const pts = a.calibration_points || v.calibration_points;
    if (Array.isArray(pts) && pts.length >= 3 && pts.every((p) => p?.vacuum && p?.map)) cal = RobotCard.affine(pts);
    const names = new Map(this._rooms(r).map((x) => [String(x.id), x.name]));
    let raw = a.rooms || null;
    if (raw && !Array.isArray(raw)) {
      const vals = Object.values(raw);
      raw = vals.every(Array.isArray) ? (raw[a.selected_map ?? v.selected_map] || vals[0] || []) : Object.entries(raw).map(([id, x]) => (typeof x === "object" ? { id, ...x } : null)).filter(Boolean);
    }
    const rooms = cal && Array.isArray(raw) ? raw.map((x) => {
      const id = String(x.room_id ?? x.id ?? x.segment_id ?? "");
      let poly = null;
      const ol = x.outline || x.polygon;
      if (Array.isArray(ol) && ol.length > 2) poly = ol.map((p) => (Array.isArray(p) ? p : [p.x, p.y]));
      else if ([x.x0, x.y0, x.x1, x.y1].every((n) => Number.isFinite(Number(n)))) poly = [[x.x0, x.y0], [x.x1, x.y0], [x.x1, x.y1], [x.x0, x.y1]];
      if (!poly || !id) return null;
      return { id, name: names.get(id) || x.name || `Pièce ${id}`, pts: poly.map(([px, py]) => cal.to(Number(px), Number(py))) };
    }).filter(Boolean) : [];
    const pos = (p) => (p && Number.isFinite(Number(p.x)) && cal ? cal.to(Number(p.x), Number(p.y)) : null);
    // zones : [x0,y0,x1,y1] (rectangle), [x0,y0,…,x3,y3] (quadrilatère) ou { x0, y0, x1, y1 } ; murs : deux points
    const nums = (z) => (Array.isArray(z) ? z.flat(2).map(Number) : z && typeof z === "object" ? [z.x0, z.y0, z.x1, z.y1, z.x2, z.y2, z.x3, z.y3].filter((n) => n !== undefined).map(Number) : []);
    const area4 = (n) => (n.length >= 8 ? [[n[0], n[1]], [n[2], n[3]], [n[4], n[5]], [n[6], n[7]]] : n.length >= 4 ? [[n[0], n[1]], [n[2], n[1]], [n[2], n[3]], [n[0], n[3]]] : null);
    const pick = (...keys) => keys.map((k) => a[k] ?? v[k]).find((x) => Array.isArray(x) && x.length) || [];
    const nogo = !cal ? [] : [
      ...pick("no_go_areas", "no_go_zones", "forbidden_zones", "restricted_zones").map((z) => ({ kind: "go", n: nums(z) })),
      ...pick("no_mopping_areas", "no_mop_areas", "no_mop_zones").map((z) => ({ kind: "mop", n: nums(z) })),
    ].map((z) => { const q = area4(z.n); return q && q.every((p) => p.every(Number.isFinite)) ? { kind: z.kind, pts: q.map(([x, y]) => cal.to(x, y)) } : null; }).filter(Boolean);
    const walls = !cal ? [] : pick("virtual_walls", "virtual_thresholds").map(nums).filter((n) => n.length >= 4 && n.slice(0, 4).every(Number.isFinite))
      .map((n) => [cal.to(n[0], n[1]), cal.to(n[2], n[3])]);
    return { cal, rooms, nogo, walls, robot: pos(a.vacuum_position || v.vacuum_position), dock: pos(a.charger_position || v.charger_position), angle: Number((a.vacuum_position || {}).a) || 0 };
  }

  /** Zone et « aller ici » : seulement pour les intégrations dont le service est connu. */
  _can(r, what) {
    return ["dreame_vacuum", "xiaomi_miio", "roborock"].includes(r.platform) && !!this._geo(r).cal && (what === "zone" || what === "goto");
  }

  /** Bloc de la carte, gardé d'un affichage à l'autre (zoom, déplacement et image conservés). */
  _mapBox(r) {
    if (this._mb && this._mb.vac === r.vac) return this._mb.el;
    const el = document.createElement("div");
    el.className = "rb-mapv";
    el.innerHTML = `<div class="rb-mw"><div class="rb-rot"><img alt="Carte du logement" draggable="false"><div class="rb-planbox"><img class="rb-plan" alt="" draggable="false"></div><canvas class="rb-hl"></canvas><svg class="rb-ov" preserveAspectRatio="none"></svg></div><div class="rb-labels"></div></div><div class="rb-calv" hidden><img alt="Plan du logement" draggable="false"><i class="rb-calpt"></i></div>
      <div class="rb-mtools"><button data-z="in" title="Zoomer" aria-label="Zoomer"><ha-icon icon="mdi:plus"></ha-icon></button><button data-z="out" title="Dézoomer" aria-label="Dézoomer"><ha-icon icon="mdi:minus"></ha-icon></button>
      <button data-z="fit" title="Recentrer" aria-label="Recentrer"><ha-icon icon="mdi:fit-to-screen-outline"></ha-icon></button><button data-z="full" title="Plein écran" aria-label="Plein écran"><ha-icon icon="mdi:fullscreen"></ha-icon></button></div>`;
    const mb = { vac: r.vac, el, w: el.querySelector(".rb-mw"), rot: el.querySelector(".rb-rot"), lab: el.querySelector(".rb-labels"), img: el.querySelector(".rb-rot > img"),
      svg: el.querySelector("svg"), hl: el.querySelector("canvas"), pbox: el.querySelector(".rb-planbox"), plan: el.querySelector(".rb-plan"),
      calv: el.querySelector(".rb-calv"), s: 1, x: 0, y: 0 };
    mb.img.alt = "Carte du logement";
    mb.plan.addEventListener("load", () => { mb.pw = mb.plan.naturalWidth || 1000; mb.ph = mb.plan.naturalHeight || 700; this._mapDraw(); });
    new ResizeObserver(() => this._planPlace()).observe(mb.rot);
    this._mb = mb;
    mb.img.addEventListener("load", () => { mb.nw = mb.img.naturalWidth || mb.img.width || 400; mb.nh = mb.img.naturalHeight || mb.img.height || 300;
      // pixels de l'image (même origine : carte servie par Home Assistant) pour retrouver la vraie forme des pièces
      mb.px = null; mb.colors = {}; mb.centers = {};
      try {
        const cv = document.createElement("canvas"); cv.width = mb.nw; cv.height = mb.nh;
        const cx = cv.getContext("2d", { willReadFrequently: true }); cx.drawImage(mb.img, 0, 0, mb.nw, mb.nh);
        mb.px = cx.getImageData(0, 0, mb.nw, mb.nh).data;
      } catch (e) { mb.px = null; /* image d'une autre origine : rectangles seulement */ }
      this._mapFit(mb); this._mapDraw(); });
    const apply = () => { mb.w.style.transform = `translate(${mb.x}px, ${mb.y}px) scale(${mb.s})`; };
    const zoomAt = (f, cx, cy) => {
      const ns = Math.max(1, Math.min(6, mb.s * f));
      const b = el.getBoundingClientRect(), px = cx - b.left, py = cy - b.top;
      mb.x = px - ((px - mb.x) * ns) / mb.s; mb.y = py - ((py - mb.y) * ns) / mb.s; mb.s = ns;
      if (ns === 1) { mb.x = 0; mb.y = 0; }
      apply();
    };
    el.querySelector(".rb-mtools").addEventListener("click", (ev) => {
      ev.stopPropagation();
      const z = ev.target.closest("[data-z]")?.dataset.z, b = el.getBoundingClientRect();
      if (z === "in") zoomAt(1.5, b.left + b.width / 2, b.top + b.height / 2);
      else if (z === "out") zoomAt(1 / 1.5, b.left + b.width / 2, b.top + b.height / 2);
      else if (z === "fit") { mb.s = 1; mb.x = 0; mb.y = 0; apply(); }
      else if (z === "full") { if (document.fullscreenElement) document.exitFullscreen?.(); else el.requestFullscreen?.(); }
    });
    el.addEventListener("wheel", (ev) => { ev.preventDefault(); zoomAt(ev.deltaY < 0 ? 1.2 : 1 / 1.2, ev.clientX, ev.clientY); }, { passive: false });
    // pointeurs : un doigt déplace (ou trace la zone), deux doigts zooment, un simple toucher agit
    const ptrs = new Map();
    let start = null, pinch = null;
    const imgPt = (cx, cy) => {
      const b = mb.w.getBoundingClientRect();
      const [u, v] = unrot((cx - b.left) / b.width, (cy - b.top) / b.height, this._rotation());
      return [u * (mb.nw || 1), v * (mb.nh || 1)];
    };
    el.addEventListener("pointerdown", (ev) => {
      if (ev.target.closest(".rb-mtools")) return;
      el.setPointerCapture(ev.pointerId);
      ptrs.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: mb.s }; start = null; return; }
      start = { cx: ev.clientX, cy: ev.clientY, x: mb.x, y: mb.y, moved: false, p0: imgPt(ev.clientX, ev.clientY) };
    });
    el.addEventListener("pointermove", (ev) => {
      if (!ptrs.has(ev.pointerId)) return;
      ptrs.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (pinch && ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        zoomAt((pinch.s * Math.hypot(a[0] - b[0], a[1] - b[1])) / pinch.d / mb.s, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        return;
      }
      if (!start) return;
      const dx = ev.clientX - start.cx, dy = ev.clientY - start.cy;
      if (Math.hypot(dx, dy) > 6) start.moved = true;
      if (!start.moved) return;
      if ((this._mode?.[mb.vac] || "rooms") === "zone") { this._drag = [start.p0, imgPt(ev.clientX, ev.clientY)]; this._mapDraw(); }
      else if (mb.s > 1) { mb.x = start.x + dx; mb.y = start.y + dy; apply(); }
    });
    const end = (ev) => {
      if (!ptrs.has(ev.pointerId)) return;
      ptrs.delete(ev.pointerId);
      if (ptrs.size < 2) pinch = null;
      if (!start) return;
      const mode = this._mode?.[mb.vac] || "rooms", rr = this._resolve().find((x) => x.vac === mb.vac), g = rr ? this._geo(rr) : null;
      if (start.moved && mode === "zone" && this._drag && g?.cal) {
        const [[ax, ay], [bx, by]] = this._drag;
        if (Math.abs(ax - bx) > 4 && Math.abs(ay - by) > 4) (this._zone ||= {})[mb.vac] = [g.cal.from(ax, ay), g.cal.from(bx, by)];
        this._drag = null; this._sig = null; this._render();
      } else if (!start.moved && this._cal?.vac === mb.vac) {
        this._calTap(mb, ev.clientX, ev.clientY, imgPt);
      } else if (!start.moved && g) {
        const [px, py] = imgPt(ev.clientX, ev.clientY);
        if (mode === "goto" && g.cal) { (this._pt ||= {})[mb.vac] = g.cal.from(px, py); this._sig = null; this._render(); }
        else if (mode === "rooms") {
          const hits = g.rooms.filter((x) => inPoly(px, py, x.pts));
          const pc = this._pix(mb, px, py);
          const hit = (pc && hits.find((x) => { const c = this._roomColor(mb, x); return c && near(c, pc); }))
            || hits.sort((u, v) => area(u.pts) - area(v.pts))[0];
          if (hit) {
            const cur = new Set(this._sel[mb.vac] || []);
            cur.has(hit.id) ? cur.delete(hit.id) : cur.add(hit.id);
            this._sel[mb.vac] = [...cur];
            this._sig = null; this._render();
          }
        }
      }
      start = null;
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener("click", (ev) => ev.stopPropagation()); // pas de fiche d'entité au toucher de la carte
    return el;
  }

  /* ------------------------------------------------ plan du logement superposé */

  /** Calage enregistré : configuration (plan_points), sinon celui fait dans ce navigateur. */
  _planPoints(vac) {
    const c = this._config;
    if (Array.isArray(c.plan_points) && c.plan_points.length >= 3) return c.plan_points;
    try { return JSON.parse(localStorage.getItem(`electromenager-robot:plan:${vac}`) || "null"); } catch (e) { return null; }
  }

  _planStore(vac, pts) {
    try { pts ? localStorage.setItem(`electromenager-robot:plan:${vac}`, JSON.stringify(pts)) : localStorage.removeItem(`electromenager-robot:plan:${vac}`); } catch (e) { /* stockage indisponible */ }
  }

  /** Adresse du plan : fichier (/local/…) ou média de Home Assistant (media-source://…, lien signé). */
  _planUrl() {
    const src = String(this._config.plan || "");
    if (!src.startsWith("media-source://")) return src;
    if (this._planRes?.src === src) return this._planRes.url;
    if (!this._planRes || this._planRes.src !== src) {
      this._planRes = { src, url: null };
      this._hass?.callWS?.({ type: "media_source/resolve_media", media_content_id: src }).then((res) => {
        this._planRes = { src, url: res?.url || null };
        this._mapDraw();
      }).catch(() => { this._planRes = { src, url: null }; });
    }
    return null;
  }

  /** Transformation plan → pixels de la carte du robot, à partir des 3 points calés. */
  _planAffine(r, geo) {
    const pts = this._planPoints(r.vac);
    if (!Array.isArray(pts) || pts.length < 3) return null;
    // [x_plan, y_plan, x_robot, y_robot] : coordonnées du robot si la carte est calibrée, sinon pixels de la carte
    const toMap = (x, y) => (geo?.cal && this._config.plan_ref !== "map" ? geo.cal.to(x, y) : [x, y]);
    return RobotCard.affine(pts.slice(0, 3).map(([px, py, rx, ry]) => { const [mx, my] = toMap(Number(rx), Number(ry)); return { vacuum: { x: Number(px), y: Number(py) }, map: { x: mx, y: my } }; }));
  }

  /** Place le plan sur la carte (matrice CSS dans les pixels de l'image, mise à l'échelle de l'affichage). */
  _planPlace() {
    const mb = this._mb, r = this._mapR;
    if (!mb || !r || !mb.nw) return;
    const url = this._config.plan ? this._planUrl() : null;
    const aff = url ? this._planAffine(r, this._geo(r)) : null;
    if (url && mb.plan.dataset.src !== url) { mb.plan.dataset.src = url; mb.plan.src = url; }
    const show = !!(url && aff && mb.pw && !this._cal);
    mb.pbox.hidden = !show;
    if (!show) return;
    const k = mb.rot.offsetWidth / mb.nw;
    mb.pbox.style.width = `${mb.nw}px`; mb.pbox.style.height = `${mb.nh}px`; mb.pbox.style.transform = `scale(${k})`;
    mb.plan.style.width = `${mb.pw}px`; mb.plan.style.height = `${mb.ph}px`;
    mb.plan.style.transform = `matrix(${aff.X[0]}, ${aff.Y[0]}, ${aff.X[1]}, ${aff.Y[1]}, ${aff.X[2]}, ${aff.Y[2]})`;
    mb.plan.style.opacity = this._planOp ?? (() => { try { const v = localStorage.getItem("electromenager-robot:plan-opacity"); return v === null ? null : Number(v); } catch (e) { return null; } })() ?? (Number(this._config.plan_opacity) || 0.6);
  }

  /** Outils du plan sous la carte : transparence, calage en 3 points, YAML à copier. */
  _planTools(r) {
    const cal = this._cal?.vac === r.vac ? this._cal : null;
    const pts = this._planPoints(r.vac), fromCfg = Array.isArray(this._config.plan_points) && this._config.plan_points.length >= 3;
    if (cal) {
      const n = cal.pairs.length + 1;
      return `<div class="rb-cal"><b>Calage du plan · point ${Math.min(n, 3)} sur 3</b><span>${cal.phase === "map"
        ? "Touchez un repère net sur la carte du robot (coin de mur, porte, angle d'une pièce)."
        : "Touchez maintenant le même repère sur votre plan."}</span>
        <button class="pc-btn" data-act="plancancel"><ha-icon icon="mdi:close"></ha-icon><span>Annuler</span></button></div>`;
    }
    const op = Math.round((this._planOp ?? Number(this._config.plan_opacity ?? 0.6)) * 100);
    const yaml = pts && !fromCfg ? `plan_points:\n${pts.map((p) => `  - [${p.map((n) => Math.round(n)).join(", ")}]`).join("\n")}` : "";
    return `<div class="rb-plant">
      ${pts ? `<label class="rb-op"><ha-icon icon="mdi:layers-outline"></ha-icon><span>Plan</span><input type="range" min="0" max="100" step="5" value="${op}" data-opacity aria-label="Transparence du plan"></label>` : ""}
      <button class="pc-btn" data-act="plancal"><ha-icon icon="mdi:vector-point"></ha-icon><span>${pts ? "Recaler le plan" : "Caler mon plan"}</span></button>
      ${pts && !fromCfg ? `<button class="pc-btn" data-act="planreset"><ha-icon icon="mdi:restore"></ha-icon><span>Effacer le calage</span></button>` : ""}
    </div>
    ${yaml ? `<div class="rb-hint">Calage gardé dans ce navigateur. Pour l'avoir partout, ajoutez à la carte :</div><pre class="rb-yaml">${esc(yaml.replace(/\\n/g, "\n"))}</pre>
      <button class="pc-btn rb-copy" data-act="plancopy" data-v="${esc(yaml.replace(/\\n/g, "\n"))}"><ha-icon icon="mdi:content-copy"></ha-icon><span>Copier</span></button>` : ""}`;
  }

  /** Toucher pendant le calage : un point sur la carte du robot, puis le même sur le plan (×3). */
  _calTap(mb, cx, cy, imgPt) {
    const cal = this._cal, r = this._mapR;
    if (!cal || !r) return;
    if (cal.phase === "map") {
      const [mx, my] = imgPt(cx, cy), g = this._geo(r);
      cal.cur = g.cal && this._config.plan_ref !== "map" ? g.cal.from(mx, my) : [mx, my];
      cal.phase = "plan";
    } else {
      const im = mb.calv.querySelector("img"), b = im.getBoundingClientRect();
      const W = im.naturalWidth || 1, H = im.naturalHeight || 1, k = Math.min(b.width / W, b.height / H);
      const ox = b.left + (b.width - W * k) / 2, oy = b.top + (b.height - H * k) / 2;
      const px = (cx - ox) / k, py = (cy - oy) / k;
      if (px < 0 || py < 0 || px > W || py > H) return;
      cal.pairs.push([px, py, cal.cur[0], cal.cur[1]]);
      cal.phase = "map";
      if (cal.pairs.length >= 3) {
        const aff = RobotCard.affine(cal.pairs.map(([a, b2, c2, d]) => ({ vacuum: { x: a, y: b2 }, map: { x: c2, y: d } })));
        if (aff) this._planStore(r.vac, cal.pairs.map((p) => p.map((n) => Math.round(n * 10) / 10)));
        this._cal = null;
      }
    }
    this._sig = null; this._render();
  }

  _rotation() {
    const d = ((Math.round(Number(this._config.rotate) / 90) * 90) % 360 + 360) % 360;
    return Number.isFinite(d) ? d : 0;
  }

  /** Cadre aux proportions de l'image (tournée), calque tourné pour remplir le cadre. */
  _mapFit(mb) {
    if (!mb.nw) return;
    const rot = this._rotation(), side = rot === 90 || rot === 270;
    const W = side ? mb.nh : mb.nw, H = side ? mb.nw : mb.nh;
    mb.w.style.aspectRatio = `${W} / ${H}`;
    // largeur ajustée à l'image : calques, toucher et image restent alignés même quand la hauteur est limitée
    mb.w.style.width = `min(100%, ${Math.round((420 * W) / H)}px)`;
    mb.rot.style.width = side ? `${(H / W) * 100}%` : "100%";
    mb.rot.style.height = side ? `${(W / H) * 100}%` : "100%";
    mb.rot.style.transform = { 0: "none", 90: "rotate(90deg) translateY(-100%)", 180: "rotate(180deg) translate(-100%, -100%)", 270: "rotate(270deg) translateX(-100%)" }[rot];
    mb.rotNow = rot;
  }

  _pix(mb, x, y) {
    if (!mb.px) return null;
    const i = (Math.round(y) * mb.nw + Math.round(x)) * 4;
    if (i < 0 || i >= mb.px.length || mb.px[i + 3] < 128) return null;
    return [mb.px[i], mb.px[i + 1], mb.px[i + 2]];
  }

  /** Centre d'une pièce : moyenne des pixels de sa couleur, sinon centre de son rectangle. */
  _roomCenter(mb, room) {
    mb.centers ||= {};
    if (mb.centers[room.id]) return mb.centers[room.id];
    const [x0, y0, x1, y1] = bbox(room.pts), col = this._roomColor(mb, room);
    let sx = 0, sy = 0, n = 0;
    if (col) {
      const step = Math.max(1, Math.round(Math.min(x1 - x0, y1 - y0) / 50));
      for (let y = y0; y < y1; y += step) for (let x = x0; x < x1; x += step) { const c = this._pix(mb, x, y); if (c && near(c, col)) { sx += x; sy += y; n++; } }
    }
    mb.centers[room.id] = n ? [sx / n, sy / n] : [(x0 + x1) / 2, (y0 + y1) / 2];
    return mb.centers[room.id];
  }

  /** Couleur d'une pièce : la plus fréquente dans son rectangle (fond, murs et gris ignorés). */
  _roomColor(mb, room) {
    if (!mb.px) return null;
    if (mb.colors[room.id] !== undefined) return mb.colors[room.id];
    const [x0, y0, x1, y1] = bbox(room.pts), count = new Map();
    const step = Math.max(1, Math.round(Math.min(x1 - x0, y1 - y0) / 40));
    for (let y = y0; y < y1; y += step) for (let x = x0; x < x1; x += step) {
      const c = this._pix(mb, x, y);
      if (!c) continue;
      const mx = Math.max(...c), mn = Math.min(...c);
      if (mx - mn < 24 || mx < 90) continue; // gris, blanc, noir et sol sombre : fond, murs, obstacles
      const key = c.map((v) => v >> 4).join(",");
      count.set(key, (count.get(key) || 0) + 1);
    }
    let best = null, n = 0;
    for (const [k, v] of count) if (v > n) { best = k; n = v; }
    mb.colors[room.id] = best ? best.split(",").map((v) => (Number(v) << 4) + 8) : null;
    return mb.colors[room.id];
  }

  /** Surligne la vraie forme des pièces choisies (pixels de leur couleur dans leur rectangle). */
  _mapMask(mb, rooms) {
    const cv = mb.hl;
    if (!mb.px || !rooms.length) { cv.width = 1; cv.height = 1; cv.dataset.on = ""; return false; }
    cv.width = mb.nw; cv.height = mb.nh;
    const cx = cv.getContext("2d"), out = cx.createImageData(mb.nw, mb.nh), d = out.data;
    const blue = [29, 147, 227];
    for (const room of rooms) {
      const col = this._roomColor(mb, room);
      if (!col) continue;
      const [x0, y0, x1, y1] = bbox(room.pts);
      for (let y = Math.max(0, y0); y < Math.min(mb.nh, y1); y++) for (let x = Math.max(0, x0); x < Math.min(mb.nw, x1); x++) {
        const c = this._pix(mb, x, y);
        if (!c || !near(c, col)) continue;
        const i = (y * mb.nw + x) * 4;
        d[i] = blue[0]; d[i + 1] = blue[1]; d[i + 2] = blue[2]; d[i + 3] = 1; // marqué « choisi » : laissé tel quel
      }
    }
    // les autres pièces sont assombries pour bien voir la sélection
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] || mb.px[i + 3] < 128) continue;
      const mx = Math.max(mb.px[i], mb.px[i + 1], mb.px[i + 2]), mn = Math.min(mb.px[i], mb.px[i + 1], mb.px[i + 2]);
      if (mx - mn >= 24 && mx >= 90) { d[i] = 8; d[i + 1] = 12; d[i + 2] = 20; d[i + 3] = 150; }
    }
    for (let i = 3; i < d.length; i += 4) if (d[i] === 1) d[i] = 0;
    cx.putImageData(out, 0, 0);
    cv.dataset.on = "1";
    return true;
  }

  /** Image et calques : pièces choisies, zone, point, robot et base. */
  _mapDraw() {
    const mb = this._mb, r = this._mapR;
    if (!mb || !r || mb.vac !== r.vac) return;
    if (this._mapSrc && mb.src !== this._mapSrc) { mb.src = this._mapSrc; mb.img.src = this._mapSrc; }
    if (!mb.nw) return;
    if (mb.rotNow !== this._rotation()) this._mapFit(mb);
    // vue de calage : le plan seul, pour toucher le point correspondant
    const calPlan = this._cal?.vac === r.vac && this._cal.phase === "plan";
    mb.calv.hidden = !calPlan;
    if (calPlan) { const u = this._planUrl(); const im = mb.calv.querySelector("img"); if (u && im.dataset.src !== u) { im.dataset.src = u; im.src = u; } }
    this._planPlace();
    const g = this._geo(r), sel = new Set(this._sel[r.vac] || []);
    mb.svg.setAttribute("viewBox", `0 0 ${mb.nw} ${mb.nh}`);
    const k = Math.max(mb.nw, mb.nh) / 400; // épaisseurs proportionnelles à la taille de l'image
    const P = (pts) => pts.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ");
    // forme exacte si l'image se lit, sinon le rectangle de la pièce
    const masked = this._mapMask(mb, g.rooms.filter((x) => sel.has(x.id)));
    let out = g.rooms.map((x) => `<polygon class="rb-room ${sel.has(x.id) && !masked ? "on" : ""}" points="${P(x.pts)}" stroke-width="${2 * k}"><title>${esc(x.name)}</title></polygon>`).join("");
    const box = (a, b, cls) => `<rect class="${cls}" x="${Math.min(a[0], b[0])}" y="${Math.min(a[1], b[1])}" width="${Math.abs(a[0] - b[0])}" height="${Math.abs(a[1] - b[1])}" stroke-width="${2 * k}"></rect>`;
    const zone = this._zone?.[r.vac];
    if (this._drag) out += box(this._drag[0], this._drag[1], "rb-zone");
    else if (zone && g.cal && (this._mode?.[r.vac] === "zone")) out += box(g.cal.to(...zone[0]), g.cal.to(...zone[1]), "rb-zone");
    const pt = this._pt?.[r.vac];
    if (pt && g.cal && this._mode?.[r.vac] === "goto") { const [x, y] = g.cal.to(...pt); out += `<circle class="rb-pt" cx="${x}" cy="${y}" r="${6 * k}" stroke-width="${2 * k}"></circle>`; }
    // zones interdites, sans serpillière et murs virtuels de l'application du robot
    if (this._config.show_zones !== false) {
      for (const z of g.nogo) out += `<polygon class="rb-nogo ${z.kind}" points="${P(z.pts)}" stroke-width="${1.5 * k}"></polygon>`;
      for (const w of g.walls) out += `<line class="rb-wall" x1="${w[0][0]}" y1="${w[0][1]}" x2="${w[1][0]}" y2="${w[1][1]}" stroke-width="${3 * k}"></line>`;
    }
    if (g.robot) out += `<circle class="rb-bot" cx="${g.robot[0]}" cy="${g.robot[1]}" r="${5 * k}" stroke-width="${1.5 * k}"></circle>`;
    mb.svg.innerHTML = out;
    // noms des pièces, droits quelle que soit la rotation
    const rot = this._rotation();
    mb.lab.innerHTML = this._config.room_labels === false ? "" : g.rooms.map((x) => {
      const c = this._roomCenter(mb, x);
      const [X, Y] = dorot(c[0] / mb.nw, c[1] / mb.nh, rot);
      return `<span class="rb-lab ${sel.has(x.id) ? "on" : ""}" style="left:${(X * 100).toFixed(2)}%;top:${(Y * 100).toFixed(2)}%">${esc(x.name)}</span>`;
    }).join("");
  }
}

const RB_STYLE = `<style>
.rb-top { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
.rb-bat { display: grid; grid-template-columns: auto auto; align-items: center; column-gap: 6px; padding: 8px 12px; border-radius: 12px;
  border: 1px solid var(--med-line); background: var(--med-surface); cursor: pointer; min-width: 92px; }
.rb-bat ha-icon { --mdc-icon-size: 22px; grid-row: span 2; color: var(--med-muted); }
.rb-bat b { font-size: 1rem; } .rb-bat span { font-size: .7rem; color: var(--med-muted); }
.rb-bbar { grid-column: 1 / -1; height: 5px; border-radius: 4px; background: var(--med-line); margin-top: 6px; overflow: hidden; }
.rb-bbar i { display: block; height: 100%; background: var(--med-down); border-radius: 4px; }
.rb-bat.ok ha-icon { color: var(--med-down); } .rb-bat.warn ha-icon, .rb-bat.warn b { color: var(--pc-warn); } .rb-bat.warn .rb-bbar i { background: var(--pc-warn); }
.rb-bat.bad { border-color: var(--t-red); } .rb-bat.bad ha-icon, .rb-bat.bad b { color: var(--t-red); } .rb-bat.bad .rb-bbar i { background: var(--t-red); }
.rb-fh { all: unset; box-sizing: border-box; cursor: pointer; display: flex; width: 100%; align-items: center; gap: 6px; padding: 8px 10px; margin: 0;
  border-radius: 12px; border: 1px solid var(--med-line); background: var(--med-surface); font-size: .86rem; font-weight: 600; }
.rb-fh:hover { border-color: var(--med-blue); } .rb-fh:focus-visible { outline: 2px solid var(--med-blue); }
.rb-fs { margin-left: auto; font-size: .74rem; font-weight: 500; color: var(--med-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.rb-fs b.warn { color: var(--pc-warn); } .rb-fs b.bad { color: var(--t-red); }
.rb-chev { --mdc-icon-size: 20px !important; color: var(--med-muted) !important; margin-left: auto; transition: transform .2s; flex: none; }
.rb-fs + .rb-chev { margin-left: 4px; }
.rb-fold.open .rb-fh { border-color: transparent; background: none; padding: 0 2px; margin-bottom: 8px; }
.rb-fold.open .rb-chev { transform: rotate(180deg); }
@media (prefers-reduced-motion: reduce) { .rb-chev { transition: none; } }
.rb-sub { font-size: .74rem; color: var(--med-muted); margin: 10px 2px 6px; }
.rb-fans, .rb-rooms { display: flex; flex-wrap: wrap; gap: 6px; }
.rb-chip { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; padding: 6px 12px; border-radius: 999px;
  border: 1px solid var(--med-line); background: var(--med-surface); font-size: .78rem; font-weight: 600; }
.rb-chip ha-icon { --mdc-icon-size: 16px; }
.rb-chip:hover { border-color: var(--med-blue); } .rb-chip:focus-visible { outline: 2px solid var(--med-blue); }
.rb-chip.on { border-color: var(--med-blue); background: color-mix(in srgb, var(--med-blue) 18%, var(--med-surface)); color: var(--med-text); }
.rb-go { margin-top: 8px; width: 100%; }
.rb-go[disabled] { opacity: .5; cursor: default; color: var(--med-muted); border-color: var(--med-line); }
.rb-sels { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 6px; margin-top: 8px; }
.rb-sel { display: grid; gap: 3px; font-size: .72rem; color: var(--med-muted); }
.rb-sel select { font: inherit; font-size: .8rem; color: var(--med-text); background: var(--med-surface); border: 1px solid var(--med-line); border-radius: 10px; padding: 7px 8px; }
.rb-mapv { position: relative; border-radius: 12px; overflow: hidden; border: 1px solid var(--med-line); background: var(--med-surface);
  touch-action: none; user-select: none; -webkit-user-select: none; cursor: grab; }
.rb-mapv:fullscreen { display: flex; align-items: center; justify-content: center; background: var(--med-bg); border-radius: 0; }
.rb-mw { position: relative; width: 100%; max-height: 420px; transform-origin: 0 0; }
.rb-mapv { display: flex; justify-content: center; }
.rb-mapv:fullscreen .rb-mw { max-height: 100vh; width: auto !important; height: 100vh; }
.rb-rot { position: absolute; top: 0; left: 0; width: 100%; height: 100%; transform-origin: 0 0; }
.rb-planbox { position: absolute; top: 0; left: 0; transform-origin: 0 0; pointer-events: none; overflow: hidden; mix-blend-mode: multiply; }
.rb-planbox .rb-plan { position: absolute; top: 0; left: 0; transform-origin: 0 0; max-width: none; }
.rb-calv { position: absolute; inset: 0; z-index: 2; background: #fff; display: flex; align-items: center; justify-content: center; }
.rb-calv[hidden] { display: none; }
.rb-calv img { width: 100%; height: 100%; object-fit: contain; pointer-events: none; }
.rb-plant { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 8px; }
.rb-plant .pc-btn { flex: 1 1 140px; }
.rb-op { display: inline-flex; align-items: center; gap: 6px; font-size: .78rem; color: var(--med-muted); flex: 1 1 160px; }
.rb-op ha-icon { --mdc-icon-size: 18px; color: var(--med-blue); }
.rb-op input { flex: 1; accent-color: var(--med-blue); }
.rb-cal { display: grid; gap: 6px; margin-top: 8px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--med-blue);
  background: color-mix(in srgb, var(--med-blue) 10%, var(--med-surface)); font-size: .8rem; }
.rb-cal span { color: var(--med-muted); }
.rb-yaml { margin: 6px 0 0; padding: 8px 10px; border-radius: 10px; background: var(--med-surface); border: 1px solid var(--med-line);
  font: .74rem/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; white-space: pre; overflow-x: auto; }
.rb-copy { margin-top: 6px; width: 100%; }
.rb-mw img { display: block; width: 100%; height: 100%; object-fit: contain; pointer-events: none; }
.rb-labels { position: absolute; inset: 0; pointer-events: none; }
.rb-lab { position: absolute; transform: translate(-50%, -50%); padding: 2px 8px; border-radius: 999px; white-space: nowrap; font-size: .68rem; font-weight: 600;
  background: color-mix(in srgb, var(--med-bg) 82%, transparent); color: var(--med-text); border: 1px solid var(--med-line); }
.rb-lab.on { background: var(--med-blue); border-color: var(--med-blue); color: var(--med-on-blue, #fff); }
.rb-nogo.go { fill: color-mix(in srgb, var(--t-red) 22%, transparent); stroke: var(--t-red); }
.rb-nogo.mop { fill: color-mix(in srgb, #a78bfa 22%, transparent); stroke: #a78bfa; stroke-dasharray: 5 3; }
.rb-wall { stroke: var(--t-red); stroke-linecap: round; }
.rb-ov, .rb-hl { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.rb-hl { image-rendering: pixelated; }
.rb-room { fill: transparent; stroke: transparent; }
.rb-room.on { fill: color-mix(in srgb, var(--med-blue) 35%, transparent); stroke: var(--med-blue); }
.rb-zone { fill: color-mix(in srgb, var(--med-green) 25%, transparent); stroke: var(--med-green); stroke-dasharray: 6 4; }
.rb-pt { fill: var(--pc-warn); stroke: #fff; }
.rb-bot { fill: var(--med-blue); stroke: #fff; }
.rb-mtools { position: absolute; top: 8px; right: 8px; display: flex; flex-direction: column; gap: 4px; }
.rb-mtools button { all: unset; cursor: pointer; display: inline-flex; padding: 6px; border-radius: 9px; background: color-mix(in srgb, var(--med-bg) 80%, transparent);
  border: 1px solid var(--med-line); color: var(--med-text); }
.rb-mtools button:hover { border-color: var(--med-blue); } .rb-mtools button:focus-visible { outline: 2px solid var(--med-blue); }
.rb-mtools ha-icon { --mdc-icon-size: 18px; }
.rb-modes { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.rb-hint { font-size: .72rem; color: var(--med-muted); margin: 6px 2px 0; }
.rb-hint:empty { display: none; }
.rb-zact { display: grid; grid-template-columns: 2fr 1fr; gap: 6px; margin-top: 6px; }
.rb-conss { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 6px; }
.rb-cons { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto auto; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 12px;
  border: 1px solid var(--med-line); background: var(--med-surface); cursor: pointer; }
.rb-cons > ha-icon { --mdc-icon-size: 20px; color: var(--med-blue); }
.rb-cn { display: grid; gap: 3px; min-width: 0; } .rb-cn b { font-size: .8rem; } .rb-cn span { font-size: .7rem; color: var(--med-muted); }
.rb-cn span:empty { display: none; }
.rb-cn .pc-bar { height: 6px; }
.rb-cp { font-size: .9rem; }
.rb-cons.warn { border-color: color-mix(in srgb, var(--pc-warn) 60%, transparent); } .rb-cons.warn .rb-cp { color: var(--pc-warn); }
.rb-cons.bad { border-color: var(--t-red); } .rb-cons.bad .rb-cp, .rb-cons.bad .rb-cn span { color: var(--t-red); }
.rb-reset { all: unset; cursor: pointer; display: inline-flex; padding: 5px; border-radius: 8px; border: 1px solid var(--med-line); color: var(--med-muted); }
.rb-reset ha-icon { --mdc-icon-size: 16px; }
.rb-reset:hover { border-color: var(--med-blue); color: var(--med-text); } .rb-reset:focus-visible { outline: 2px solid var(--med-blue); }
.rb-reset.armed { color: var(--pc-warn); border-color: var(--pc-warn); background: color-mix(in srgb, var(--pc-warn) 18%, transparent); }
@container (max-width: 340px) { .rb-top { grid-template-columns: 1fr; } }
</style>`;

const RB_SCHEMA = [
  { name: "title", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  { name: "icon_color", selector: { text: {} } },
  { name: "robots", selector: { entity: { domain: "vacuum", multiple: true } } },
  { name: "expanded", selector: { select: { multiple: true, mode: "list", options: [
    { value: "settings", label: "Réglages" }, { value: "map", label: "Carte" }, { value: "rooms", label: "Pièces" },
    { value: "consumables", label: "Consommables" }, { value: "stats", label: "Statistiques" }] } } },
  { name: "rotate", selector: { select: { mode: "dropdown", options: [
    { value: 0, label: "Aucune" }, { value: 90, label: "Quart de tour à droite (90°)" }, { value: 180, label: "Demi-tour (180°)" }, { value: 270, label: "Quart de tour à gauche (270°)" }] } } },
  { name: "plan", selector: { text: {} } },
  { name: "plan_opacity", selector: { number: { min: 0, max: 1, step: 0.05, mode: "slider" } } },
  { name: "room_labels", selector: { boolean: {} } },
  { name: "show_zones", selector: { boolean: {} } },
  { name: "show_controls", selector: { boolean: {} } },
  { name: "show_map", selector: { boolean: {} } },
  { name: "show_rooms", selector: { boolean: {} } },
  { name: "show_consumables", selector: { boolean: {} } },
  { name: "show_stats", selector: { boolean: {} } },
  THEME_SELECT,
];
const RB_LABELS = {
  title: "Titre (vide = nom du robot, ou Aspirateurs robots)",
  icon: "Icône",
  icon_color: "Couleur de l'icône",
  robots: "Robots affichés, dans cet ordre (vide = tous)",
  expanded: "Sections dépliées à l'ouverture (ensuite, chaque section garde votre choix)",
  rotate: "Rotation de la carte du logement",
  plan: "Plan du logement à superposer (media-source://media_source/local/plan.png conseillé, ou /local/plan.png)",
  plan_opacity: "Opacité du plan au départ",
  room_labels: "Noms des pièces sur la carte",
  show_zones: "Zones interdites et murs virtuels sur la carte",
  show_controls: "Commandes (nettoyer, pause, retour base, aspiration, réglages)",
  show_map: "Carte du logement",
  show_rooms: "Nettoyage par pièce",
  show_consumables: "Consommables (brosses, filtre, capteurs, serpillière)",
  show_stats: "Statistiques",
  theme: "Couleurs de la carte",
};
const RobotCardEditor = makeEditor(RB_SCHEMA, RB_LABELS, RB_DEFAULTS);


/* ------------------------------------------------------------ chauffe-eau */

const WH_DEFAULTS = {
  title: "",
  switch: "", power: "", energy: "", forced: "", tempo: "", price: "",
  threshold: 500,     // W : au-delà, le chauffe-eau chauffe vraiment
  autonomy: 46,       // h d'eau chaude après une chauffe complète
  alert_after: 48,    // h sans chauffe avant l'alerte
  cycle: 2,           // une nuit sur N (1 = chaque nuit)
  cycle_offset: 0,    // nuit de chauffe quand (jour - 6 h) en jours depuis l'an 1 % cycle == cycle_offset
  start: "22:00", end: "06:00",
  hc_start: "22:00", hc_end: "06:00", // heures creuses (prix HC), le reste au prix HP
  days: 7,
  show_controls: true,
  theme: "v2",
};
/** Couleurs et libellés Tempo. */
const WH_TEMPO = { blue: ["Bleu", "#1d93e3"], white: ["Blanc", "#dfe6ef"], red: ["Rouge", "#ee4a4a"] };
const whColor = (s) => {
  const t = String(s ?? "").toLowerCase();
  return /blue|bleu/.test(t) ? "blue" : /white|blanc/.test(t) ? "white" : /red|rouge/.test(t) ? "red" : null;
};
const WH_BAD = new Set(["unavailable", "unknown", "", "none"]);
/** Jours depuis l'an 1, comme date.toordinal() de Python (1970-01-01 = 719163). */
const ordinal = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) + 719163;
const hmTo = (s, d) => { const [h, m] = String(s || "0:0").split(":").map(Number); const x = new Date(d); x.setHours(h || 0, m || 0, 0, 0); return x; };

/** Séances de chauffe à partir de l'historique de puissance : au-dessus du seuil, coupures de moins de 30 min recousues
 *  (le thermostat coupe et relance la résistance). « on » : temps réellement passé au-dessus du seuil, en ms. */
function whSessions(points, threshold, now, gap = 30 * 60000, minLen = 5 * 60000) {
  const out = [];
  let cur = null;
  for (const p of points) {
    if (WH_BAD.has(String(p.s).toLowerCase())) continue; // coupure MQTT ou redémarrage : on ignore
    const on = Number(p.s) > threshold;
    if (on && !cur) {
      const last = out[out.length - 1];
      if (last && p.t - last.end < gap) { cur = out.pop(); } else cur = { start: p.t, on: 0 };
      cur.onFrom = p.t;
    } else if (!on && cur) { cur.on += p.t - cur.onFrom; cur.end = p.t; out.push(cur); cur = null; }
  }
  if (cur) { cur.on += now - cur.onFrom; cur.end = now; cur.live = true; out.push(cur); }
  return out.filter((x) => x.end - x.start >= minLen || x.live);
}
/** Relevés d'énergie sans les vieilles valeurs : au redémarrage de Home Assistant, le capteur reprend un instant un
 *  ancien relevé avant de revenir au bon, et la remontée serait comptée une deuxième fois. Un relevé plus bas que le
 *  précédent est ignoré si le compteur retrouve sa valeur en moins de 2 h ; une vraie remise à zéro est gardée. */
function cleanEnergy(points) {
  const pts = points.filter((p) => !WH_BAD.has(String(p.s).toLowerCase()) && Number.isFinite(Number(p.s)));
  const out = [];
  let top = null;
  for (let i = 0; i < pts.length; i++) {
    const v = Number(pts[i].s);
    if (top !== null && v < top) {
      let back = false;
      for (let j = i + 1; j < pts.length && pts[j].t - pts[i].t < 2 * 3600000; j++) if (Number(pts[j].s) >= top) { back = true; break; }
      if (back) continue;
    }
    top = v;
    out.push(pts[i]);
  }
  return out;
}
/** Valeur d'un compteur à une date (dernier relevé valable avant). */
const atTime = (points, t) => {
  let v = null;
  for (const p of points) { if (p.t > t) break; const n = Number(p.s); if (Number.isFinite(n)) v = n; }
  return v;
};
const stateAt = (points, t) => {
  let v = null;
  for (const p of points) { if (p.t > t) break; if (!WH_BAD.has(String(p.s).toLowerCase())) v = p.s; }
  return v;
};

class ChauffeEauCard extends HTMLElement {
  static getConfigElement() { return document.createElement("electromenager-chauffe-eau-card-editor"); }
  static getStubConfig(hass) {
    const sw = Object.keys(hass?.states || {}).find((e) => e.startsWith("switch.") && /cumulus|chauffe|ballon|ecs/.test(e));
    return sw ? { switch: sw } : {};
  }
  getCardSize() { return 6; }
  static get DEFAULTS() { return WH_DEFAULTS; }

  setConfig(config) {
    this._config = { ...this.constructor.DEFAULTS, ...(config || {}) };
    this._hist = null; this._fetched = 0; this._sig = null;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    if (!this._clicks) this.shadowRoot.addEventListener("click", (this._clicks = (ev) => this._onClick(ev)));
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._load();
    this._render();
  }

  /** Entités : celles de la configuration, sinon trouvées à partir du relais (même appareil ou même nom). */
  _ents() {
    const c = this._config, h = this._hass, st = h?.states || {}, reg = h?.entities || {};
    const sw = c.switch || Object.keys(st).find((e) => e.startsWith("switch.") && /cumulus|chauffe|ballon|ecs/.test(e)) || "";
    const dev = reg[sw]?.device_id, base = sw.split(".")[1] || "\u0000";
    const mine = (e) => (dev && reg[e]?.device_id === dev) || e.split(".")[1]?.startsWith(base + "_");
    const find = (re, cls) => Object.keys(st).find((e) => e.startsWith("sensor.") && mine(e) && (re.test(e) || st[e].attributes?.device_class === cls));
    return {
      sw,
      power: c.power || find(/_power$/, "power") || "",
      energy: c.energy || find(/_energy$/, "energy") || "",
      forced: c.forced || Object.keys(st).find((e) => e.startsWith("input_boolean.") && /forc/.test(e) && /cumulus|chauffe|ballon|ecs/.test(e)) || "",
      tempo: c.tempo || ["sensor.myelectricaldata_tempo_today", "sensor.rte_tempo_couleur_actuelle"].find((e) => st[e]) || "",
    };
  }

  /** Historique des jours affichés : puissance, énergie et couleur Tempo. Relu toutes les 10 minutes, ou quand la chauffe démarre ou s'arrête. */
  async _load() {
    const h = this._hass, E = this._ents();
    if (!h?.callApi || !E.power || this._loading) return;
    const p = Number(h.states[E.power]?.state), on = Number.isFinite(p) && p > Number(this._config.threshold);
    if (this._hist && this._on === on && Date.now() - this._fetched < 600000) return;
    this._on = on; this._loading = true;
    try {
      const start = new Date(Date.now() - (Number(this._config.days) + 1) * 86400000);
      const ids = [E.power, E.energy, E.tempo].filter(Boolean);
      // sans end_time, Home Assistant ne renvoie qu'une journée à partir de start
      const end = new Date(Date.now() + 60000);
      const res = await h.callApi("GET", `history/period/${start.toISOString()}?end_time=${encodeURIComponent(end.toISOString())}&filter_entity_id=${ids.join(",")}&minimal_response&no_attributes`);
      const by = {};
      for (const list of res || []) {
        const id = list[0]?.entity_id;
        if (id) by[id] = list.map((x) => ({ s: x.state ?? x.s, t: Date.parse(x.last_changed || x.last_updated) }));
      }
      this._hist = by; this._err = null;
    } catch (e) { this._hist = this._hist || {}; this._err = String(e?.message || e); }
    this._fetched = Date.now(); this._loading = false; this._sig = null; this._render();
  }

  /** Prix du kWh pour une couleur Tempo, en heures creuses ou pleines (capteurs MyElectricalData ou EDF),
   *  ou le prix fixe de l'option price (le même à toute heure). */
  _price(color, hp = false) {
    const c = this._config, st = this._hass?.states || {};
    const fixed = Number(c.price);
    if (c.price !== "" && Number.isFinite(fixed) && fixed > 0) return fixed;
    if (typeof c.price === "string" && st[c.price]) return Number(st[c.price].state) || null;
    if (!color) return null;
    for (const pre of ["sensor.myelectricaldata_tempo_price_", "sensor.edf_tempo_price_"]) {
      const v = Number(st[`${pre}${color}_${hp ? "hp" : "hc"}`]?.state);
      if (Number.isFinite(v) && v > 0) return v;
    }
    return null;
  }

  /** Couleur du jour Tempo en cours (de 6 h à 6 h) : entre minuit et 6 h, c'est encore celle de la veille, alors que
   *  le capteur du jour passe à la nouvelle couleur dès minuit. Lue dans l'historique à 13 h du jour Tempo. */
  _tempoNow(TP, fallback) {
    const d = new Date(Date.now() - 6 * 3600000);
    return whColor(stateAt(TP, new Date(d.getFullYear(), d.getMonth(), d.getDate(), 13).getTime())) || fallback;
  }

  /** Prochaine nuit de chauffe d'après le rythme (une nuit sur N), à partir de maintenant. */
  _next(now) {
    const c = this._config, n = Math.max(1, Number(c.cycle) || 1), off = Number(c.cycle_offset) || 0;
    for (let i = 0; i < 2 * n + 2; i++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const s = hmTo(c.start, day);
      let e = hmTo(c.end, day); if (e <= s) e = new Date(e.getTime() + 86400000);
      const ord = ordinal(new Date(s.getTime() - 6 * 3600000));
      if (((ord % n) + n) % n === off % n && e > now) return { start: s, end: e, now: s <= now };
    }
    return null;
  }

  _render() {
    if (!this._config || !this.shadowRoot) return;
    const c = this._config, h = this._hass;
    if (!h) { this.shadowRoot.innerHTML = `${STYLE}<ha-card class="th-v2"><div class="empty"><span>Chargement…</span></div></ha-card>`; return; }
    const E = this._ents(), st = h.states;
    const sw = st[E.sw];
    if (!sw) {
      this.shadowRoot.innerHTML = `${STYLE}<ha-card class="${themeClass(c.theme, h)}"><div class="empty"><b>Chauffe-eau introuvable</b>
        <span>Choisissez le relais du chauffe-eau (switch) dans l'éditeur de la carte.</span></div></ha-card>`;
      return;
    }
    const now = new Date();
    const pw = Number(st[E.power]?.state), heating = Number.isFinite(pw) && pw > Number(c.threshold);
    const forced = E.forced && st[E.forced]?.state === "on";
    const swOn = sw.state === "on", swBad = WH_BAD.has(String(sw.state).toLowerCase());
    const tempoToday = whColor(st[E.tempo]?.state);
    const hist = this._hist || {}, P = hist[E.power] || [], EN = hist[E.energy] || [], TP = hist[E.tempo] || [];
    const sessions = this._costed(E, P, EN, TP, tempoToday, now);
    const last = [...sessions].reverse().find((s) => !s.live) || null;
    const live = sessions.find((s) => s.live);
    const lastEnd = live ? now.getTime() : last?.end ?? null;
    const sinceH = lastEnd !== null ? (now.getTime() - lastEnd) / 3600000 : null;
    const autonomy = Math.max(1, Number(c.autonomy) || 46);
    const left = heating ? autonomy : sinceH !== null ? Math.max(0, autonomy - sinceH) : null;
    const pct = left !== null ? Math.round((left / autonomy) * 100) : null;
    const late = sinceH !== null && !heating && sinceH > Number(c.alert_after);
    const next = this._next(now);
    this._body(c, h, E, st, sw, now, pw, heating, forced, swOn, swBad, tempoToday, TP, sessions, last, live, sinceH, autonomy, left, pct, late, next);
  }

  /** Séances (au-dessus du seuil) avec leur énergie et leur coût : chaque relevé d'énergie compté au prix HC ou HP
   *  de son heure et de la couleur Tempo de son jour. gap : coupure recousue ; minLen : durée minimale. */
  _costed(E, P, rawEN, TP, tempoToday, now, gap, minLen) {
    const c = this._config, st = this._hass.states, EN = cleanEnergy(rawEN);
    // heures creuses : de hc_start à hc_end (passe minuit)
    const hcFrom = hmTo(c.hc_start, new Date(0)), hcTo = hmTo(c.hc_end, new Date(0));
    const mins = (t) => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
    const [h1, h2] = [hcFrom.getHours() * 60 + hcFrom.getMinutes(), hcTo.getHours() * 60 + hcTo.getMinutes()];
    const isHc = (t) => { const m = mins(t); return h1 <= h2 ? m >= h1 && m < h2 : m >= h1 || m < h2; };
    // couleur Tempo d'un instant : celle du jour Tempo (de 6 h à 6 h), lue à 13 h ce jour-là
    const colorAt = (t) => {
      const d = new Date(t - 6 * 3600000);
      return whColor(stateAt(TP, new Date(d.getFullYear(), d.getMonth(), d.getDate(), 13).getTime())) || tempoToday;
    };
    return whSessions(P, Number(c.threshold), now.getTime(), gap, minLen).map((s) => {
      const a = atTime(EN, s.start), b = s.live ? Number(st[E.energy]?.state) : atTime(EN, s.end);
      const kwh = a !== null && Number.isFinite(b) && b >= a ? b - a : null;
      const color = colorAt(s.start);
      // coût : chaque relevé d'énergie de la chauffe compté au prix HC ou HP de son heure et de sa couleur
      const pts = [{ t: s.start, v: a }, ...EN.filter((p) => p.t > s.start && p.t <= s.end).map((p) => ({ t: p.t, v: Number(p.s) })),
        ...(s.live ? [{ t: now.getTime(), v: b }] : [{ t: s.end, v: b }])].filter((p) => Number.isFinite(p.v));
      let cost = 0, kwhHp = 0, priced = 0;
      for (let i = 1; i < pts.length; i++) {
        const dv = pts[i].v - pts[i - 1].v;
        if (!(dv > 0)) continue;
        const hp = !isHc(pts[i].t), pr = this._price(colorAt(pts[i].t), hp);
        if (!pr) continue;
        cost += dv * pr; priced += dv; if (hp) kwhHp += dv;
      }
      // relevés trop rares : tout au prix HC de la nuit, comme avant
      if (kwh !== null && priced < kwh * 0.9) { const pr = this._price(color); cost = pr ? kwh * pr : null; kwhHp = 0; }
      return { ...s, kwh, color, kwhHp, cost: kwh !== null ? cost : null };
    });
  }

  _body(c, h, E, st, sw, now, pw, heating, forced, swOn, swBad, tempoCal, TP, sessions, last, live, sinceH, autonomy, left, pct, late, next) {
    const tempoToday = this._tempoNow(TP, tempoCal);
    const sig = JSON.stringify([c, sw.state, st[E.power]?.state, st[E.energy]?.state, forced, tempoToday, this._fetched, Math.floor(now / 60000)]);
    if (sig === this._sig) return;
    this._sig = sig;

    // état
    const [sLbl, sIcon, sCls] = swBad ? ["Relais indisponible", "mdi:lan-disconnect", "warn"]
      : heating ? [forced ? "Marche forcée · en chauffe" : "En chauffe", "mdi:water-boiler", "print"]
        : swOn ? ["Allumé · eau chaude atteinte", "mdi:water-boiler-auto", "ok"]
          : late ? ["Pas de chauffe depuis plus de " + Math.round(Number(c.alert_after)) + " h", "mdi:water-boiler-alert", "bad"]
            : ["En attente de la prochaine chauffe", "mdi:water-boiler-off", "ok"];
    const sSub = heating ? `${fmt(pw)} W${live?.start ? ` · depuis ${hm(new Date(live.start))}` : ""}${live?.kwh !== null && live?.kwh !== undefined ? ` · ${fmt(live.kwh, 2)} kWh` : ""}`
      : next ? `Prochaine chauffe ${next.now ? "en cours de plage" : when(next.start)}` : "";

    // autonomie
    const gCls = pct === null ? "" : pct <= 10 ? "bad" : pct <= 30 ? "warn" : "ok";
    const gauge = pct === null ? "" : `<div class="pc-sec"><div class="pc-h"><ha-icon icon="mdi:thermometer-water"></ha-icon>Eau chaude estimée</div>
      <div class="pc-prog"><div class="pc-bar ${gCls}"><i style="width:${pct}%"></i></div><b>${pct} %</b></div>
      <div class="pc-tn">${heating ? "Chauffe en cours" : `≈ ${dur(left * 3600) || "0 min"} d'autonomie`} · estimation sur ${fmt(autonomy)} h après une chauffe complète</div></div>`;

    // tuiles
    const tile = (icon, label, val, unit, notes, ent, cls = "") => `<div class="pc-t ${cls}"${ent ? ` data-entity="${esc(ent)}"` : ""}>
      <div class="pc-tt"><span><ha-icon icon="${icon}"></ha-icon>${esc(label)}</span><b>${val}${unit ? ` <small>${unit}</small>` : ""}</b></div>
      ${notes.filter(Boolean).map((n) => `<div class="pc-tn">${n}</div>`).join("")}</div>`;
    const dot = (col) => col ? `<i class="wh-dot" style="background:${WH_TEMPO[col][1]}" title="Tempo ${WH_TEMPO[col][0]}"></i>` : "";
    const tiles = [
      tile("mdi:history", "Dernière chauffe", last ? esc(when(new Date(last.start))) : "—", "",
        [last ? `${dur(last.on / 1000)}${last.on < (last.end - last.start) * 0.9 ? ` de chauffe sur ${dur((last.end - last.start) / 1000)}` : ""}${last.kwh !== null ? ` · ${fmt(last.kwh, 2)} kWh` : ""}${last.cost !== null ? ` · ${fmt(last.cost, 2)} €` : ""} ${dot(last.color)}${last.kwhHp > 0.05 ? `<br>dont ${fmt(last.kwhHp, 2)} kWh en heures pleines` : ""}` : "Aucune sur la période",
          sinceH !== null && !heating ? `il y a ${dur(sinceH * 3600)}` : ""], E.power, `wh-date${late ? " wh-late" : ""}`),
      tile("mdi:calendar-clock", "Prochaine chauffe", next ? esc(next.now ? "Cette nuit" : when(next.start)) : "—", "",
        [next ? `${esc(c.start)} → ${esc(c.end)} · une nuit sur ${Math.max(1, Number(c.cycle) || 1)}` : "", tempoToday ? `Tempo du jour ${dot(tempoToday)} ${WH_TEMPO[tempoToday][0]}` : ""], E.tempo, "wh-date"),
    ].join("");

    // nuits
    const days = Math.max(3, Math.min(14, Number(c.days) || 7));
    const nights = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const from = hmTo("12:00", d).getTime(), to = from + 86400000; // nuit = de midi à midi
      const ss = sessions.filter((s) => s.start >= from && s.start < to);
      const kwh = ss.reduce((a, s) => a + (s.kwh || 0), 0), cost = ss.reduce((a, s) => a + (s.cost || 0), 0);
      const hp = ss.reduce((a, s) => a + (s.kwhHp || 0), 0);
      nights.push({ d, kwh, cost, hp, n: ss.length, color: ss[0]?.color || whColor(stateAt(TP, from + 10 * 3600000)) });
    }
    const max = Math.max(1, ...nights.map((x) => x.kwh));
    const totK = nights.reduce((a, x) => a + x.kwh, 0), totC = nights.reduce((a, x) => a + x.cost, 0), totH = nights.reduce((a, x) => a + x.hp, 0);
    const bars = `<div class="pc-sec"><div class="pc-h"><ha-icon icon="mdi:chart-bar"></ha-icon>${days} dernières nuits
      <span class="wh-tot">${fmt(totK, 1)} kWh${totC ? ` · ${fmt(totC, 2)} €` : ""}${totH > 0.05 ? ` · ${fmt(totH, 1)} kWh en HP` : ""}</span></div>
      <div class="wh-bars" style="grid-template-columns:repeat(${days},1fr)">${nights.map((x) => `<div class="wh-n" title="${esc(x.d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }))} : ${x.n ? `${fmt(x.kwh, 2)} kWh${x.cost ? ` · ${fmt(x.cost, 2)} €` : ""}${x.hp > 0.05 ? ` (dont ${fmt(x.hp, 2)} kWh en heures pleines)` : ""}` : "pas de chauffe"}">
        <div class="wh-b"><i style="height:${x.n ? Math.max(6, (x.kwh / max) * 100) : 0}%;${x.color ? `--tc:${WH_TEMPO[x.color][1]}` : ""}"></i></div>
        <span>${esc(x.d.toLocaleDateString("fr-FR", { weekday: "narrow" }))}</span><b>${x.n ? fmt(x.kwh, 1) : "·"}</b></div>`).join("")}</div>
      ${this._err ? `<div class="pc-tn">Historique illisible : ${esc(this._err)}</div>` : ""}</div>`;

    // commandes
    const ctl = c.show_controls === false ? "" : `<div class="pc-sec"><div class="pc-btns">
      ${E.forced ? `<button class="pc-btn tog${forced ? " on" : ""}" data-act="forced"><ha-icon icon="mdi:fire"></ha-icon><span>${forced ? "Arrêter la marche forcée" : "Marche forcée"}</span></button>` : ""}
      <button class="pc-btn ${swOn ? "bad" : "go"}" data-act="switch"><ha-icon icon="${swOn ? "mdi:power-off" : "mdi:power"}"></ha-icon><span>${swOn ? "Couper" : "Allumer"}</span></button>
    </div>${E.forced ? "" : `<div class="pc-tn" style="margin-top:6px">Allumer à la main : une automatisation peut le recouper. Indiquez l'interrupteur de marche forcée (forced) si vous en avez un.</div>`}</div>`;

    const title = c.title || sw.attributes?.friendly_name || "Chauffe-eau";
    this.shadowRoot.innerHTML = `${STYLE}${WH_STYLE}<ha-card class="${themeClass(c.theme, h)}${late ? " pc-alert" : ""}">
      <header><div class="brand"><ha-icon class="pc-icon" icon="mdi:water-boiler" style="color:${heating ? "var(--pc-hot)" : "var(--med-blue)"}"></ha-icon>
        <div><div class="title">${esc(title)}</div><div class="sub">${tempoToday ? `${dot(tempoToday)} Tempo ${WH_TEMPO[tempoToday][0]}` : "Chauffe-eau"}</div></div></div></header>
      <div class="pc-sec"><div class="pc-state ${sCls}" data-entity="${esc(E.sw)}"><ha-icon icon="${sIcon}"></ha-icon><div><b>${esc(sLbl)}</b><span>${sSub}</span></div></div></div>
      ${gauge}
      <div class="pc-sec"><div class="pc-ts">${tiles}</div></div>
      ${E.power ? bars : `<div class="pc-sec pc-tn">Indiquez le capteur de puissance (power) pour l'historique des chauffes.</div>`}
      ${ctl}
    </ha-card>`;
  }

  _onClick(ev) {
    const h = this._hass, E = this._ents();
    const b = ev.target.closest("[data-act]");
    if (b) {
      if (b.dataset.act === "forced") h.callService("input_boolean", "toggle", { entity_id: E.forced });
      if (b.dataset.act === "switch") h.callService("switch", h.states[E.sw]?.state === "on" ? "turn_off" : "turn_on", { entity_id: E.sw });
      return;
    }
    const el = ev.target.closest("[data-entity]");
    if (el?.dataset.entity) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: el.dataset.entity }, bubbles: true, composed: true }));
  }
}

const WH_STYLE = `<style>
.wh-dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; vertical-align: middle; margin: 0 2px; border: 1px solid var(--med-line); }
.wh-tot { margin-left: auto; font-weight: 500; font-size: .76rem; color: var(--med-muted); }
.wh-bars { display: grid; gap: 6px; align-items: end; }
.wh-n { display: grid; justify-items: center; gap: 2px; font-size: .7rem; color: var(--med-muted); }
.wh-n b { color: var(--med-text); font-weight: 600; font-size: .72rem; }
.wh-b { width: 100%; height: 64px; display: flex; align-items: flex-end; border-radius: 6px; background: var(--med-surface); overflow: hidden; }
.wh-b i { display: block; width: 100%; border-radius: 6px 6px 0 0; background: var(--tc, var(--pc-hot)); opacity: .85; }
.pc-t.wh-late { border-color: var(--t-red); }
/* date sous l'intitulé : rien ne déborde dans une carte étroite */
.pc-t.wh-date { min-width: 0; }
.pc-t.wh-date .pc-tt { flex-direction: column; align-items: flex-start; gap: 4px; }
.pc-t.wh-date .pc-tt span { white-space: nowrap; }
.pc-t.wh-date .pc-tt b { font-size: .95rem; white-space: nowrap; }
</style>`;

const WH_SCHEMA = [
  { name: "title", selector: { text: {} } },
  { name: "switch", required: true, selector: { entity: { domain: ["switch", "input_boolean"] } } },
  { name: "power", selector: { entity: { domain: "sensor", device_class: "power" } } },
  { name: "energy", selector: { entity: { domain: "sensor", device_class: "energy" } } },
  { name: "forced", selector: { entity: { domain: "input_boolean" } } },
  { name: "tempo", selector: { entity: { domain: "sensor" } } },
  { name: "price", selector: { text: {} } },
  { type: "expandable", flatten: true, title: "Rythme et autonomie", schema: [{ type: "grid", name: "", schema: [
    { name: "cycle", selector: { number: { min: 1, max: 7, step: 1, mode: "box" } } },
    { name: "cycle_offset", selector: { number: { min: 0, max: 6, step: 1, mode: "box" } } },
    { name: "start", selector: { text: {} } },
    { name: "end", selector: { text: {} } },
    { name: "hc_start", selector: { text: {} } },
    { name: "hc_end", selector: { text: {} } },
    { name: "autonomy", selector: { number: { min: 6, max: 168, step: 1, mode: "box", unit_of_measurement: "h" } } },
    { name: "alert_after", selector: { number: { min: 6, max: 168, step: 1, mode: "box", unit_of_measurement: "h" } } },
    { name: "threshold", selector: { number: { min: 50, max: 5000, step: 50, mode: "box", unit_of_measurement: "W" } } },
    { name: "days", selector: { number: { min: 3, max: 14, step: 1, mode: "box" } } },
  ] }] },
  { name: "show_controls", selector: { boolean: {} } },
  THEME_SELECT,
];
const WH_LABELS = {
  title: "Titre (vide = nom du relais)",
  switch: "Relais du chauffe-eau",
  power: "Puissance (vide = trouvée sur le relais)",
  energy: "Énergie (vide = trouvée sur le relais)",
  forced: "Interrupteur de marche forcée (input_boolean)",
  tempo: "Couleur Tempo du jour (vide = MyElectricalData ou RTE trouvé)",
  price: "Prix du kWh fixe, ou capteur de prix (vide = prix Tempo HC ou HP de la couleur, selon l'heure)",
  cycle: "Une nuit sur",
  cycle_offset: "Décalage du rythme (0 à N-1)",
  start: "Début de la plage (HH:MM)",
  end: "Fin de la plage (HH:MM)",
  hc_start: "Début des heures creuses (HH:MM)",
  hc_end: "Fin des heures creuses (HH:MM)",
  autonomy: "Autonomie après une chauffe",
  alert_after: "Alerte sans chauffe depuis",
  threshold: "Seuil de chauffe",
  days: "Nuits dans le graphique",
  show_controls: "Boutons (marche forcée, allumer, couper)",
  theme: "Couleurs de la carte",
};
const ChauffeEauCardEditor = makeEditor(WH_SCHEMA, WH_LABELS, WH_DEFAULTS);

/* ------------------------------------------------------------- sèche-linge */

const DR_DEFAULTS = {
  title: "",
  switch: "", power: "", energy: "", tempo: "", price: "",
  threshold: 50,      // W : au-delà, le sèche-linge tourne (moteur ≈ 150 W)
  heat: 800,          // W : au-delà, la résistance chauffe
  done_for: 3,        // h pendant lesquelles « cycle terminé » reste affiché
  hc_start: "22:00", hc_end: "06:00",
  days: 7,
  show_curve: true,
  show_controls: true,
  theme: "v2",
};

/** Profil de chaque appareil : nom, icônes, reconnaissance de la prise, libellés des phases. */
const DR_PROFILE = {
  tag: "electromenager-seche-linge-card", name: "Sèche-linge", re: /seche|sechoir|dryer/,
  icon: "mdi:tumble-dryer", iconOff: "mdi:tumble-dryer-off", heatLbl: "chauffe", runLbl: "rotation",
  what: "la prise du sèche-linge",
};

/** Sèche-linge sur prise connectée : reprend l'historique, le coût Tempo et le style de la carte Chauffe-eau. */
class SecheLingeCard extends ChauffeEauCard {
  static get PROFILE() { return DR_PROFILE; }
  static getConfigElement() { return document.createElement(`${this.PROFILE.tag}-editor`); }
  static getStubConfig(hass) {
    const sw = Object.keys(hass?.states || {}).find((e) => e.startsWith("switch.") && this.PROFILE.re.test(e));
    return sw ? { switch: sw } : {};
  }
  static get DEFAULTS() { return DR_DEFAULTS; }
  getCardSize() { return 7; }

  /** Entités : celles de la configuration, sinon trouvées à partir de la prise (même appareil ou même nom). */
  _ents() {
    const c = this._config, h = this._hass, st = h?.states || {}, reg = h?.entities || {};
    const sw = c.switch || Object.keys(st).find((e) => e.startsWith("switch.") && this.constructor.PROFILE.re.test(e)) || "";
    const dev = reg[sw]?.device_id, base = sw.split(".")[1] || "\u0000";
    const mine = (e) => (dev && reg[e]?.device_id === dev) || e.split(".")[1]?.startsWith(base + "_");
    const find = (re, cls) => Object.keys(st).find((e) => e.startsWith("sensor.") && mine(e) && (re.test(e) || st[e].attributes?.device_class === cls));
    return {
      sw,
      power: c.power || find(/_(power|puissance)$/, "power") || "",
      energy: c.energy || find(/_(energy|energie)$/, "energy") || "",
      tempo: c.tempo || ["sensor.myelectricaldata_tempo_today", "sensor.rte_tempo_couleur_actuelle"].find((e) => st[e]) || "",
    };
  }

  _render() {
    if (!this._config || !this.shadowRoot) return;
    const c = this._config, h = this._hass;
    if (!h) { this.shadowRoot.innerHTML = `${STYLE}<ha-card class="th-v2"><div class="empty"><span>Chargement…</span></div></ha-card>`; return; }
    const E = this._ents(), st = h.states, PR = this.constructor.PROFILE;
    const sw = st[E.sw];
    if (!sw) {
      this.shadowRoot.innerHTML = `${STYLE}<ha-card class="${themeClass(c.theme, h)}"><div class="empty"><b>${esc(PR.name)} introuvable</b>
        <span>Choisissez ${esc(PR.what)} (switch) dans l'éditeur de la carte.</span></div></ha-card>`;
      return;
    }
    const now = new Date();
    const pw = Number(st[E.power]?.state), running = Number.isFinite(pw) && pw > Number(c.threshold);
    const heatW = Number(c.heat) || 800, heating = running && pw > heatW;
    const swOn = sw.state === "on", swBad = WH_BAD.has(String(sw.state).toLowerCase());
    const tempoCal = whColor(st[E.tempo]?.state);
    const hist = this._hist || {}, P = hist[E.power] || [], EN = hist[E.energy] || [], TP = hist[E.tempo] || [];
    const tempoToday = this._tempoNow(TP, tempoCal);
    // pauses de fin de cycle (anti-froissage) : moins de 10 min, recousues ; un cycle dure au moins 3 min
    const sessions = this._costed(E, P, EN, TP, tempoCal, now, 10 * 60000, 3 * 60000);
    const live = running ? sessions.find((s) => s.live) : null;
    const last = [...sessions].reverse().find((s) => !s.live) || null;
    const doneH = last ? (now.getTime() - last.end) / 3600000 : null;
    const done = !running && doneH !== null && doneH < (Number(c.done_for) || 3);

    const sig = JSON.stringify([c, sw.state, st[E.power]?.state, st[E.energy]?.state, tempoToday, this._fetched, this._armed, Math.floor(now / 60000)]);
    if (sig === this._sig) return;
    this._sig = sig;

    const dot = (col) => col ? `<i class="wh-dot" style="background:${WH_TEMPO[col][1]}" title="Tempo ${WH_TEMPO[col][0]}"></i>` : "";
    const money = (v) => (v !== null && v !== undefined ? ` · ${fmt(v, 2)} €` : "");
    const energy = (s) => (s?.kwh !== null && s?.kwh !== undefined ? ` · ${fmt(s.kwh, 2)} kWh` : "");

    // état
    const [sLbl, sIcon, sCls] = swBad ? ["Prise indisponible", "mdi:lan-disconnect", "warn"]
      : running ? [`En marche · ${heating ? PR.heatLbl : PR.runLbl}`, PR.icon, "print"]
        : !swOn ? ["Prise coupée", "mdi:power-plug-off", "warn"]
          : done ? [`Cycle terminé à ${hm(new Date(last.end))}`, "mdi:check-circle", "ok"]
            : ["À l'arrêt", PR.iconOff, "ok"];
    const sSub = running ? `${fmt(pw)} W${live?.start ? ` · depuis ${hm(new Date(live.start))} (${dur((now - live.start) / 1000)})` : ""}${energy(live)}${money(live?.cost)}`
      : done ? `${dur((last.end - last.start) / 1000)}${energy(last)}${money(last.cost)} · il y a ${dur(doneH * 3600)}`
        : swOn && Number.isFinite(pw) ? `Veille ${fmt(pw, pw < 10 ? 1 : 0)} W` : "";

    // courbe du cycle en cours, sinon du dernier cycle : chauffe (résistance) et rotation (moteur)
    let curve = "";
    const cyc = live || last;
    if (c.show_curve !== false && cyc) {
      const from = cyc.start - 60000, to = live ? now.getTime() : cyc.end + 60000;
      const pts = [];
      let prev = null;
      for (const p of P) {
        const v = Number(p.s);
        if (!Number.isFinite(v)) continue;
        if (p.t < from) { prev = v; continue; }
        if (p.t > to) break;
        if (!pts.length && prev !== null) pts.push({ t: from, v: prev });
        pts.push({ t: p.t, v });
      }
      if (live && Number.isFinite(pw)) pts.push({ t: to, v: pw });
      if (pts.length > 1) {
        const top = Math.max(heatW * 1.2, ...pts.map((p) => p.v)) * 1.08;
        const X = (t) => (((t - from) / (to - from)) * 100).toFixed(2), Y = (v) => (100 - (Math.max(0, v) / top) * 100).toFixed(2);
        // escalier : chaque relevé tenu jusqu'au suivant
        const line = pts.map((p, i) => (i ? `${X(p.t)},${Y(pts[i - 1].v)} ${X(p.t)},${Y(p.v)}` : `${X(p.t)},${Y(p.v)}`)).join(" ");
        const peak = Math.max(...pts.map((p) => p.v));
        let heatMs = 0;
        for (let i = 0; i + 1 < pts.length; i++) if (pts[i].v > heatW) heatMs += pts[i + 1].t - pts[i].t;
        curve = `<div class="pc-sec"><div class="pc-h"><ha-icon icon="mdi:chart-line"></ha-icon>${live ? "Cycle en cours" : "Dernier cycle"}
          <span class="wh-tot">pic ${fmt(peak)} W${heatMs ? ` · chauffe ${dur(heatMs / 1000)}` : ""}</span></div>
          <div class="dr-plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Puissance du cycle">
            <line class="dr-heat" x1="0" x2="100" y1="${Y(heatW)}" y2="${Y(heatW)}" vector-effect="non-scaling-stroke"/>
            <polygon class="dr-area" points="${X(pts[0].t)},100 ${line} ${X(pts[pts.length - 1].t)},100"/>
            <polyline class="dr-line" vector-effect="non-scaling-stroke" points="${line}"/></svg>
            ${live ? `<i class="dr-dot" style="left:${X(to)}%;top:${Y(pw)}%"></i>` : ""}</div>
          <div class="dr-x"><span>${hm(new Date(cyc.start))}</span><span>${live ? "maintenant" : hm(new Date(cyc.end))}</span></div></div>`;
      }
    }

    // tuiles
    const days = Math.max(3, Math.min(14, Number(c.days) || 7));
    const since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1).getTime();
    const recent = sessions.filter((s) => s.start >= since);
    const totK = recent.reduce((a, s) => a + (s.kwh || 0), 0), totC = recent.reduce((a, s) => a + (s.cost || 0), 0);
    const totH = recent.reduce((a, s) => a + (s.kwhHp || 0), 0);
    const tile = (icon, label, val, notes, ent, cls = "") => `<div class="pc-t ${cls}"${ent ? ` data-entity="${esc(ent)}"` : ""}>
      <div class="pc-tt"><span><ha-icon icon="${icon}"></ha-icon>${esc(label)}</span><b>${val}</b></div>
      ${notes.filter(Boolean).map((n) => `<div class="pc-tn">${n}</div>`).join("")}</div>`;
    const tiles = [
      tile("mdi:history", "Dernier cycle", last ? esc(when(new Date(last.start))) : "—",
        [last ? `${dur((last.end - last.start) / 1000)}${energy(last)}${money(last.cost)} ${dot(last.color)}${last.kwhHp > 0.05 ? `<br>dont ${fmt(last.kwhHp, 2)} kWh en heures pleines` : ""}` : "Aucun sur la période"],
        E.power, "wh-date"),
      tile("mdi:calendar-week", `${days} derniers jours`, `${recent.length} cycle${recent.length > 1 ? "s" : ""}`,
        [`${fmt(totK, 1)} kWh${totC ? ` · ${fmt(totC, 2)} €` : ""}`,
          recent.length ? `≈ ${fmt(totK / recent.length, 2)} kWh${totC ? ` · ${fmt(totC / recent.length, 2)} €` : ""} par cycle` : "",
          totH > 0.05 ? `dont ${fmt(totH, 1)} kWh en heures pleines` : ""], E.energy, "wh-date"),
    ].join("");

    // jours
    const bars = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const from = d.getTime(), to = from + 86400000;
      const ss = sessions.filter((s) => s.start >= from && s.start < to);
      bars.push({ d, kwh: ss.reduce((a, s) => a + (s.kwh || 0), 0), cost: ss.reduce((a, s) => a + (s.cost || 0), 0),
        hp: ss.reduce((a, s) => a + (s.kwhHp || 0), 0), n: ss.length, color: ss[0]?.color || null });
    }
    const max = Math.max(1, ...bars.map((x) => x.kwh));
    const chart = `<div class="pc-sec"><div class="pc-h"><ha-icon icon="mdi:chart-bar"></ha-icon>Cycles par jour
      <span class="wh-tot">${fmt(totK, 1)} kWh${totC ? ` · ${fmt(totC, 2)} €` : ""}</span></div>
      <div class="wh-bars" style="grid-template-columns:repeat(${days},1fr)">${bars.map((x) => `<div class="wh-n" title="${esc(x.d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }))} : ${x.n ? `${x.n} cycle${x.n > 1 ? "s" : ""} · ${fmt(x.kwh, 2)} kWh${x.cost ? ` · ${fmt(x.cost, 2)} €` : ""}${x.hp > 0.05 ? ` (dont ${fmt(x.hp, 2)} kWh en heures pleines)` : ""}` : "aucun cycle"}">
        <div class="wh-b"><i style="height:${x.n ? Math.max(6, (x.kwh / max) * 100) : 0}%;${x.color ? `--tc:${WH_TEMPO[x.color][1]}` : ""}"></i></div>
        <span>${esc(x.d.toLocaleDateString("fr-FR", { weekday: "narrow" }))}</span><b>${x.n ? fmt(x.kwh, 1) : "·"}</b></div>`).join("")}</div>
      ${this._err ? `<div class="pc-tn">Historique illisible : ${esc(this._err)}</div>` : ""}</div>`;

    // commande de la prise : couper pendant un cycle demande une confirmation
    const armed = this._armed === "switch";
    const ctl = c.show_controls === false ? "" : `<div class="pc-sec"><div class="pc-btns">
      <button class="pc-btn ${armed ? "armed" : swOn ? "bad" : "go"}" data-act="switch"><ha-icon icon="${armed ? "mdi:alert" : swOn ? "mdi:power-plug-off" : "mdi:power-plug"}"></ha-icon>
        <span>${armed ? "Cycle en cours : toucher encore pour couper" : swOn ? "Couper la prise" : "Allumer la prise"}</span></button>
    </div></div>`;

    const title = c.title || PR.name;
    this.shadowRoot.innerHTML = `${STYLE}${WH_STYLE}${DR_STYLE}<ha-card class="${themeClass(c.theme, h)}">
      <header><div class="brand"><ha-icon class="pc-icon${running ? " dr-spin" : ""}" icon="${PR.icon}" style="color:${heating ? "var(--pc-hot)" : running ? "var(--med-blue)" : "var(--med-muted)"}"></ha-icon>
        <div><div class="title">${esc(title)}</div><div class="sub">${tempoToday ? `${dot(tempoToday)} Tempo ${WH_TEMPO[tempoToday][0]}` : esc(PR.name)}</div></div></div></header>
      <div class="pc-sec"><div class="pc-state ${sCls}" data-entity="${esc(E.power || E.sw)}"><ha-icon icon="${sIcon}"></ha-icon><div><b>${esc(sLbl)}</b><span>${sSub}</span></div></div></div>
      ${curve}
      ${E.power ? `<div class="pc-sec"><div class="pc-ts">${tiles}</div></div>${chart}` : `<div class="pc-sec pc-tn">Indiquez le capteur de puissance (power) pour l'historique des cycles.</div>`}
      ${ctl}
    </ha-card>`;
  }

  _onClick(ev) {
    const h = this._hass, E = this._ents();
    const b = ev.target.closest("[data-act]");
    if (b?.dataset.act === "switch") {
      const on = h.states[E.sw]?.state === "on";
      const pw = Number(h.states[E.power]?.state), running = Number.isFinite(pw) && pw > Number(this._config.threshold);
      if (on && running && this._armed !== "switch") {
        this._armed = "switch";
        clearTimeout(this._armTimer);
        this._armTimer = setTimeout(() => { this._armed = null; this._sig = null; this._render(); }, 5000);
        this._sig = null; this._render();
        return;
      }
      this._armed = null;
      h.callService("switch", on ? "turn_off" : "turn_on", { entity_id: E.sw });
      return;
    }
    const el = ev.target.closest("[data-entity]");
    if (el?.dataset.entity) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: el.dataset.entity }, bubbles: true, composed: true }));
  }
}

const DR_STYLE = `<style>
.dr-plot { position: relative; height: 90px; border-radius: 10px; background: var(--med-surface); border: 1px solid var(--med-line); }
.dr-plot svg { display: block; width: 100%; height: 100%; }
.dr-line { fill: none; stroke: var(--pc-hot); stroke-width: 1.8; stroke-linejoin: round; }
.dr-area { fill: var(--pc-hot); opacity: .16; }
.dr-heat { stroke: var(--med-muted); stroke-width: 1; stroke-dasharray: 3 3; opacity: .6; }
.dr-dot { position: absolute; width: 8px; height: 8px; border-radius: 50%; background: var(--pc-hot); transform: translate(-50%, -50%);
  box-shadow: 0 0 8px 2px var(--pc-hot); animation: dr-beat 1.2s ease-in-out infinite; pointer-events: none; }
@keyframes dr-beat { 0%, 100% { transform: translate(-50%, -50%) scale(1); } 15% { transform: translate(-50%, -50%) scale(1.4); } 30% { transform: translate(-50%, -50%) scale(1); } }
.dr-x { display: flex; justify-content: space-between; font-size: .7rem; color: var(--med-muted); margin: 3px 2px 0; }
.pc-icon.dr-spin { animation: dr-spin 3s linear infinite; }
@keyframes dr-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .dr-dot, .pc-icon.dr-spin { animation: none; } }
</style>`;

const DR_SCHEMA = [
  { name: "title", selector: { text: {} } },
  { name: "switch", required: true, selector: { entity: { domain: ["switch", "input_boolean"] } } },
  { name: "power", selector: { entity: { domain: "sensor", device_class: "power" } } },
  { name: "energy", selector: { entity: { domain: "sensor", device_class: "energy" } } },
  { name: "tempo", selector: { entity: { domain: "sensor" } } },
  { name: "price", selector: { text: {} } },
  { type: "expandable", flatten: true, title: "Seuils et heures creuses", schema: [{ type: "grid", name: "", schema: [
    { name: "threshold", selector: { number: { min: 5, max: 1000, step: 5, mode: "box", unit_of_measurement: "W" } } },
    { name: "heat", selector: { number: { min: 200, max: 4000, step: 50, mode: "box", unit_of_measurement: "W" } } },
    { name: "done_for", selector: { number: { min: 0, max: 24, step: 1, mode: "box", unit_of_measurement: "h" } } },
    { name: "days", selector: { number: { min: 3, max: 14, step: 1, mode: "box" } } },
    { name: "hc_start", selector: { text: {} } },
    { name: "hc_end", selector: { text: {} } },
  ] }] },
  { name: "show_curve", selector: { boolean: {} } },
  { name: "show_controls", selector: { boolean: {} } },
  THEME_SELECT,
];
const DR_LABELS = {
  title: "Titre (vide = Sèche-linge)",
  switch: "Prise du sèche-linge",
  power: "Puissance (vide = trouvée sur la prise)",
  energy: "Énergie (vide = trouvée sur la prise)",
  tempo: "Couleur Tempo du jour (vide = MyElectricalData ou RTE trouvé)",
  price: "Prix du kWh fixe, ou capteur de prix (vide = prix Tempo HC ou HP de la couleur, selon l'heure)",
  threshold: "Seuil de marche",
  heat: "Seuil de chauffe (résistance)",
  done_for: "« Cycle terminé » affiché pendant",
  days: "Jours dans le graphique",
  hc_start: "Début des heures creuses (HH:MM)",
  hc_end: "Fin des heures creuses (HH:MM)",
  show_curve: "Courbe du cycle (en cours ou dernier)",
  show_controls: "Bouton de la prise (allumer, couper)",
  theme: "Couleurs de la carte",
};
const SecheLingeCardEditor = makeEditor(DR_SCHEMA, DR_LABELS, DR_DEFAULTS);

/* -------------------------------------------------------- machine à laver */

const LL_DEFAULTS = {
  ...DR_DEFAULTS,
  threshold: 5,       // W : au-delà, la machine tourne (veille ≈ 1 W, pompe et électronique ≈ 15 à 30 W)
  heat: 1000,         // W : au-delà, la résistance chauffe l'eau
};
const LL_PROFILE = {
  tag: "electromenager-lave-linge-card", name: "Machine à laver", re: /lave_linge|machine_a_laver|machine_laver|washer|washing/,
  icon: "mdi:washing-machine", iconOff: "mdi:washing-machine-off", heatLbl: "chauffe de l'eau", runLbl: "lavage",
  what: "la prise de la machine à laver",
};
/** Machine à laver sur prise connectée : la carte du sèche-linge, avec ses propres seuils et libellés. */
class LaveLingeCard extends SecheLingeCard {
  static get PROFILE() { return LL_PROFILE; }
  static get DEFAULTS() { return LL_DEFAULTS; }
}
const LL_LABELS = {
  ...DR_LABELS,
  title: "Titre (vide = Machine à laver)",
  switch: "Prise de la machine à laver",
  heat: "Seuil de chauffe de l'eau (résistance)",
};
const LaveLingeCardEditor = makeEditor(
  DR_SCHEMA.map((x) => (x.type === "expandable" ? { ...x, schema: x.schema.map((g) => ({ ...g, schema: g.schema.map((f) =>
    f.name === "threshold" ? { ...f, selector: { number: { ...f.selector.number, min: 1 } } } : f) })) } : x)),
  LL_LABELS, LL_DEFAULTS);


/* ---------------------------------------------------------- enregistrement */

if (typeof customElements !== "undefined") {
  if (!customElements.get("electromenager-robot-card")) customElements.define("electromenager-robot-card", RobotCard);
  if (!customElements.get("electromenager-robot-card-editor")) customElements.define("electromenager-robot-card-editor", RobotCardEditor);
  if (!customElements.get("electromenager-chauffe-eau-card")) customElements.define("electromenager-chauffe-eau-card", ChauffeEauCard);
  if (!customElements.get("electromenager-chauffe-eau-card-editor")) customElements.define("electromenager-chauffe-eau-card-editor", ChauffeEauCardEditor);
  if (!customElements.get("electromenager-seche-linge-card")) customElements.define("electromenager-seche-linge-card", SecheLingeCard);
  if (!customElements.get("electromenager-seche-linge-card-editor")) customElements.define("electromenager-seche-linge-card-editor", SecheLingeCardEditor);
  if (!customElements.get("electromenager-lave-linge-card")) customElements.define("electromenager-lave-linge-card", LaveLingeCard);
  if (!customElements.get("electromenager-lave-linge-card-editor")) customElements.define("electromenager-lave-linge-card-editor", LaveLingeCardEditor);
  window.customCards = window.customCards || [];
  if (!window.customCards.some((c) => c.type === "electromenager-chauffe-eau-card")) {
    window.customCards.push({
      type: "electromenager-chauffe-eau-card",
      name: "Chauffe-eau",
      description: "Cumulus sur relais : état, eau chaude estimée, dernière et prochaine chauffe, nuits de chauffe, coût au prix Tempo, marche forcée.",
      preview: true,
    });
  }
  if (!window.customCards.some((c) => c.type === "electromenager-seche-linge-card")) {
    window.customCards.push({
      type: "electromenager-seche-linge-card",
      name: "Sèche-linge",
      description: "Sèche-linge sur prise connectée : en marche (chauffe ou rotation), cycle terminé, courbe du cycle, dernier cycle, cycles par jour, coût au prix Tempo.",
      preview: true,
    });
  }
  if (!window.customCards.some((c) => c.type === "electromenager-lave-linge-card")) {
    window.customCards.push({
      type: "electromenager-lave-linge-card",
      name: "Machine à laver",
      description: "Machine à laver sur prise connectée : en marche (chauffe de l'eau ou lavage), cycle terminé, courbe du cycle, dernier cycle, cycles par jour, coût au prix Tempo.",
      preview: true,
    });
  }
  if (!window.customCards.some((c) => c.type === "electromenager-robot-card")) {
    window.customCards.push({
      type: "electromenager-robot-card",
      name: "Aspirateur robot",
      description: "État, batterie, commandes, puissance d'aspiration, carte du logement, nettoyage par pièce, consommables et statistiques.",
      preview: true,
    });
  }
  console.info(`%c ELECTROMENAGER %c ${CARD_VERSION} © Marlboro62 `, "background:#1a2434;color:#96d21f;font-weight:700", "background:#1d93e3;color:#fff");
}
})();
