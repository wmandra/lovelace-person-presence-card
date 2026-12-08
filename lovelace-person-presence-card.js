// person-presence-card
// A list of people showing whether each is home or away and, when home, which
// room they are in, with an optional room-detection confidence line.
//
//   type: custom:person-presence-card
//   title: Family Members                # optional heading
//   people:                              # a list, or `auto` for every person entity
//     - entity: person.alex              # required: person entity
//       room: sensor.room_presence_alex  # optional: sensor whose state is the room
//       name: Alex                       # optional name override
//       icon: mdi:account                # optional icon (avatar: icon, or no picture)
//   layout: vertical                     # vertical (list) | horizontal (avatars in a row)
//   only_home: false                     # list only people who are home
//   hide_when_empty: true                # with only_home: hide the card when nobody is home
//   empty_text: Nobody home              # shown instead when hide_when_empty is false
//   show_name: true                      # default: true vertical, false horizontal
//   show_room: true                      # default: true vertical, false horizontal
//   sort: config                         # config | home_first | name
//   capitalize_room: true                # "master_bedroom" -> "Master Bedroom"
//   room_attribute: null                 # read the room from this attribute instead
//   away:
//     show_since: true
//     labels: { not_home: Away }         # text per state, e.g. { work: At work }
//   avatar: picture                      # picture | icon | none
//   avatar_size: 40                      # px
//   ring: true                           # status ring around the avatar
//   confidence:
//     show: true                         # hidden per row when the attribute is missing
//     attribute: confidence              # 0-100
//     basis_attribute: basis
//     basis_labels: { sensor: Motion }   # replaces the label of a basis
//     thresholds: { high: 80, medium: 50 }
//   more_info_entity: person             # person | room: what a more-info action opens
//   tap_action: { action: more-info }    # also hold_action, double_tap_action
//   colors:                              # CSS colors, or bare theme names (red, primary)
//     ring: { home: ..., away: ..., zone: ..., unknown: ... }
//     confidence: { high: ..., medium: ..., low: ... }
//     name: null
//     room: null
//     secondary: null
//
// The room sensor may expose `confidence` (0-100) and `basis` attributes; both
// are optional. The bases of the UniFi Room Presence integration have short
// built-in labels (face, radio, sensor, claim, single, pruned, hints, context,
// habit, gate, night, occupied, loiter, fallback, order, no_match); any other
// basis is shown as it is. Colors default to theme variables, so the card follows the theme.

const DEFAULTS = {
  title: undefined,
  people: [],
  layout: "vertical",
  only_home: false,
  hide_when_empty: true,
  empty_text: "Nobody home",
  sort: "config",
  capitalize_room: true,
  room_attribute: null,
  avatar: "picture",
  avatar_size: 40,
  ring: true,
  more_info_entity: "person",
  tap_action: { action: "more-info" },
  hold_action: { action: "none" },
  double_tap_action: { action: "none" },
};

const DEFAULT_COLORS = {
  ring: {
    home: "var(--state-active-color, var(--success-color))",
    away: "var(--disabled-text-color)",
    zone: "var(--info-color, var(--primary-color))",
    unknown: "var(--disabled-text-color)",
  },
  confidence: {
    high: "var(--success-color)",
    medium: "var(--warning-color)",
    low: "var(--error-color)",
  },
  name: "var(--primary-text-color)",
  room: "var(--primary-text-color)",
  secondary: "var(--secondary-text-color)",
};

// Labels for the bases the UniFi Room Presence integration reports, where
// the plain name is not clear enough. Any other basis is shown with its
// underscores as spaces and a capital first letter (sensor -> Sensor,
// no_match -> No match, a configured source garage_cam -> Garage cam).
const DEFAULT_BASIS_LABELS = {
  claim: "Single occupancy",
  single: "Only option",
  pruned: "Narrowed",
  gate: "Blocked",
  hints: "Activity",
  context: "Occasion",
  loiter: "Lingering",
  fallback: "Guess",
  order: "Guess",
};

function prettyBasis(raw) {
  const text = String(raw).replace(/_/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const UNKNOWN_STATES = ["unknown", "unavailable", "", "none"];

class PersonPresenceCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = undefined;
    this._hass = undefined;
    this._snapshot = null;
  }

  // The people to show: the configured list, or every person entity for `auto`.
  _people() {
    const people = this._config.people;
    if (people !== "auto") return people;
    const states = this._hass ? this._hass.states : {};
    return Object.keys(states)
      .filter((id) => id.startsWith("person."))
      .sort()
      .map((entity) => ({ entity }));
  }

  setConfig(config) {
    const auto = config && config.people === "auto";
    if (!config || (!auto && (!Array.isArray(config.people) || config.people.length === 0))) {
      throw new Error("person-presence-card: 'people' must list at least one person, or be 'auto'.");
    }
    if (!auto) {
      config.people.forEach((p, i) => {
        if (!p || typeof p.entity !== "string" || !p.entity) {
          throw new Error(`person-presence-card: people[${i}] needs an 'entity'.`);
        }
      });
    }
    if (config.layout && !["vertical", "horizontal"].includes(config.layout)) {
      throw new Error("person-presence-card: 'layout' must be vertical or horizontal.");
    }
    if (config.sort && !["config", "home_first", "name"].includes(config.sort)) {
      throw new Error("person-presence-card: 'sort' must be config, home_first or name.");
    }
    if (config.more_info_entity && !["person", "room"].includes(config.more_info_entity)) {
      throw new Error("person-presence-card: 'more_info_entity' must be person or room.");
    }
    if (config.avatar && !["picture", "icon", "none"].includes(config.avatar)) {
      throw new Error("person-presence-card: 'avatar' must be picture, icon or none.");
    }

    const confidence = {
      show: true,
      attribute: "confidence",
      basis_attribute: "basis",
      ...(config.confidence || {}),
      basis_labels: { ...DEFAULT_BASIS_LABELS, ...((config.confidence || {}).basis_labels || {}) },
      thresholds: { high: 80, medium: 50, ...((config.confidence || {}).thresholds || {}) },
    };
    const colors = {
      ring: { ...DEFAULT_COLORS.ring, ...((config.colors || {}).ring || {}) },
      confidence: { ...DEFAULT_COLORS.confidence, ...((config.colors || {}).confidence || {}) },
      name: (config.colors || {}).name || DEFAULT_COLORS.name,
      room: (config.colors || {}).room || DEFAULT_COLORS.room,
      secondary: (config.colors || {}).secondary || DEFAULT_COLORS.secondary,
    };
    const away = {
      show_since: true,
      ...(config.away || {}),
      labels: { not_home: "Away", ...((config.away || {}).labels || {}) },
    };

    this._config = { ...DEFAULTS, ...config, confidence, colors, away };
    this._snapshot = null;
    this._build();
    if (this._hass) this._update();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config || !this.shadowRoot.querySelector("ha-card")) return;

    // hass changes on every state change in the system. Only redraw when one of
    // the entities this card shows (or a zone it may name) changed.
    const next = this._collect();
    if (
      this._snapshot &&
      next.length === this._snapshot.length &&
      next.every((s, i) => s === this._snapshot[i])
    ) {
      return;
    }
    this._update();
  }

  _horizontal() {
    return this._config?.layout === "horizontal";
  }

  _show(key) {
    const value = this._config[key];
    return value === undefined || value === null ? !this._horizontal() : value !== false;
  }

  _rowCount() {
    const title = this._config?.title ? 1 : 0;
    if (this._horizontal()) {
      return title + (this._show("show_name") || this._show("show_room") ? 2 : 1);
    }
    const n = this._config && this._hass ? this._people().length : Array.isArray(this._config?.people) ? this._config.people.length : 0;
    return (n || 1) + title;
  }

  getCardSize() {
    return this._rowCount();
  }

  getGridOptions() {
    const rows = this._rowCount();
    return { columns: 12, min_columns: 4, rows, min_rows: rows };
  }

  _collect() {
    const states = this._hass ? this._hass.states : {};
    const out = [];
    this._people().forEach((p) => {
      out.push(states[p.entity]);
      if (p.room) out.push(states[p.room]);
    });
    // Zone entities supply friendly names for people who are in a zone.
    this._people().forEach((p) => {
      const person = states[p.entity];
      out.push(person ? states[`zone.${person.state}`] : undefined);
    });
    return out;
  }

  // Bare color names from the UI color picker (red, primary, ...) map to the
  // theme variable. Anything else (var(...), hex, rgb, ...) is used as given.
  _color(value) {
    const passthrough = ["transparent", "inherit", "currentcolor", "initial", "unset"];
    if (
      typeof value === "string" &&
      /^[a-z]+(-[a-z]+)*$/i.test(value) &&
      !passthrough.includes(value.toLowerCase())
    ) {
      return `var(--${value}-color)`;
    }
    return value;
  }

  _build() {
    const c = this._config;
    const size = Number(c.avatar_size) > 0 ? Number(c.avatar_size) : 40;
    const gap = c.ring ? 3 : 0;
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; min-width: 0; }
        ha-card {
          box-sizing: border-box;
          height: 100%;
          padding: 8px 0;
          overflow: hidden;
        }
        .title {
          padding: 8px 16px 4px;
          font-size: var(--ha-card-header-font-size, 20px);
          font-weight: 500;
          line-height: 1.3;
          color: var(--ha-card-header-color, var(--primary-text-color));
        }
        .row {
          display: grid;
          grid-template-columns: auto minmax(0, 1fr) auto;
          align-items: center;
          column-gap: 14px;
          padding: 8px 16px;
          min-height: ${size + 2 * gap + 4}px;
          box-sizing: border-box;
          cursor: pointer;
          outline: none;
          -webkit-tap-highlight-color: transparent;
        }
        .row.none { cursor: default; }
        .row:focus-visible { background: var(--secondary-background-color); }
        .avatar {
          box-sizing: border-box;
          width: ${size + 2 * gap + (c.ring ? 4 : 0)}px;
          height: ${size + 2 * gap + (c.ring ? 4 : 0)}px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          border: ${c.ring ? "2px solid var(--ring)" : "0"};
          padding: ${gap}px;
          transition: border-color 0.3s;
        }
        .avatar.hidden { display: none; }
        .avatar .pic, .avatar ha-icon, .avatar .initial {
          width: ${size}px;
          height: ${size}px;
          border-radius: 50%;
          box-sizing: border-box;
        }
        .avatar .pic { object-fit: cover; display: block; }
        .avatar .initial, .avatar ha-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          background: var(--secondary-background-color);
          color: var(--secondary-text-color);
          font-size: ${Math.round(size * 0.45)}px;
          --mdc-icon-size: ${Math.round(size * 0.6)}px;
        }
        .row.away .pic { filter: grayscale(0.6); opacity: 0.8; }
        .name {
          min-width: 0;
          font-size: 16px;
          font-weight: 500;
          line-height: 1.25;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          color: ${this._color(c.colors.name)};
        }
        .status { text-align: right; min-width: 0; max-width: 100%; }
        .main {
          font-size: 16px;
          line-height: 1.25;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          color: ${this._color(c.colors.room)};
        }
        .row.away .main, .row.unknown .main { color: ${this._color(c.colors.secondary)}; }
        .sub {
          font-size: 12px;
          line-height: 1.3;
          margin-top: 1px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          color: ${this._color(c.colors.secondary)};
        }
        .sub:empty { display: none; }
        .empty { padding: 8px 16px; color: ${this._color(c.colors.secondary)}; }
        .empty[hidden] { display: none; }
        ${this._show("show_name") ? "" : ".name { display: none; }"}
        ${this._show("show_room") ? "" : ".status { display: none; }"}
        ${
          this._horizontal()
            ? `
        ha-card { padding: 10px 8px; }
        .list { display: flex; flex-wrap: wrap; justify-content: space-around; align-items: flex-start; gap: 4px 8px; }
        .row {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          padding: 4px 6px;
          min-height: 0;
          min-width: ${size + 2 * gap + 8}px;
          max-width: 120px;
          text-align: center;
        }
        .row .name { font-size: 14px; max-width: 100%; }
        .status { text-align: center; max-width: 100%; }
        .main { font-size: 13px; }
        .sub { font-size: 11px; }`
            : ""
        }
      </style>
      <ha-card>
        ${c.title ? `<div class="title"></div>` : ""}
        <div class="list"></div>
        <div class="empty" hidden></div>
      </ha-card>`;
    if (c.title) this.shadowRoot.querySelector(".title").textContent = c.title;
    this._rows = new Map();
  }

  _zoneName(stateValue) {
    const zone = this._hass.states[`zone.${stateValue}`];
    if (zone?.attributes?.friendly_name) return zone.attributes.friendly_name;
    return String(stateValue)
      .replace(/_/g, " ")
      .replace(/\b\w/g, (m) => m.toUpperCase());
  }

  _formatSince(isoString) {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "";
    const language = this._hass?.locale?.language || undefined;
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const time = new Intl.DateTimeFormat(language, { hour: "numeric", minute: "2-digit" }).format(d);
    if (sameDay) return time;
    const day = new Intl.DateTimeFormat(language, { weekday: "short" }).format(d);
    const ageDays = (now - d) / 86400000;
    if (ageDays < 7) return `${day} ${time}`;
    return `${new Intl.DateTimeFormat(language, { month: "short", day: "numeric" }).format(d)} ${time}`;
  }

  _prettyRoom(value) {
    const text = String(value);
    if (!this._config.capitalize_room) return text;
    // Only touch values that look like slugs; leave "Great Room" alone.
    if (text === text.toLowerCase() || text.includes("_")) {
      return text.replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
    }
    return text;
  }

  // Resolve everything a row shows from the current states.
  _describe(person) {
    const c = this._config;
    const states = this._hass.states;
    const pe = states[person.entity];
    const name = person.name || pe?.attributes?.friendly_name || person.entity;
    const result = {
      id: person.entity,
      name,
      kind: "unknown",
      main: "Unknown",
      since: "",
      conf: null,
      picture: pe?.attributes?.entity_picture || "",
      icon: person.icon || pe?.attributes?.icon || "mdi:account",
    };
    if (!pe || UNKNOWN_STATES.includes(String(pe.state).toLowerCase())) return result;

    const state = pe.state;
    const sinceText = c.away.show_since && pe.last_changed ? this._formatSince(pe.last_changed) : "";

    if (state === "home") {
      result.kind = "home";
      const re = person.room ? states[person.room] : undefined;
      let roomValue = re
        ? c.room_attribute
          ? re.attributes?.[c.room_attribute]
          : re.state
        : undefined;
      if (roomValue === undefined || roomValue === null || UNKNOWN_STATES.includes(String(roomValue).toLowerCase())) {
        result.main = person.room ? "Unknown" : "Home";
        result.roomUnknown = !!person.room;
      } else if (String(roomValue).toLowerCase() === "not_home") {
        result.main = "Home";
      } else {
        result.main = this._prettyRoom(roomValue);
      }
      if (re && c.confidence.show !== false && result.main !== "Unknown") {
        const raw = re.attributes?.[c.confidence.attribute];
        const value = Number(raw);
        if (raw !== undefined && raw !== null && raw !== "" && !isNaN(value)) {
          const t = c.confidence.thresholds;
          const tier = value >= t.high ? "high" : value >= t.medium ? "medium" : "low";
          const basisRaw = re.attributes?.[c.confidence.basis_attribute];
          let basis = "";
          if (basisRaw !== undefined && basisRaw !== null && basisRaw !== "") {
            basis = c.confidence.basis_labels[basisRaw] ?? prettyBasis(basisRaw);
          }
          result.conf = {
            text: `${Math.round(value)}%${basis ? ` · ${basis}` : ""}`,
            tier,
          };
        }
      }
      return result;
    }

    result.since = sinceText;
    if (state === "not_home") {
      result.kind = "away";
      result.main = c.away.labels.not_home;
    } else {
      result.kind = "zone";
      result.main = c.away.labels[state] ?? this._zoneName(state);
    }
    return result;
  }

  _ringColor(kind) {
    const ring = this._config.colors.ring;
    return this._color(kind === "home" ? ring.home : kind === "away" ? ring.away : kind === "zone" ? ring.zone : ring.unknown);
  }

  _sorted(items) {
    const sort = this._config.sort;
    if (sort === "name") {
      return [...items].sort((a, b) => a.name.localeCompare(b.name, this._hass?.locale?.language));
    }
    if (sort === "home_first") {
      const rank = (k) => (k === "home" ? 0 : k === "zone" ? 1 : k === "away" ? 2 : 3);
      return items
        .map((item, i) => [item, i])
        .sort((a, b) => rank(a[0].kind) - rank(b[0].kind) || a[1] - b[1])
        .map((x) => x[0]);
    }
    return items;
  }

  _update() {
    const c = this._config;
    const list = this.shadowRoot.querySelector(".list");
    let items = this._people().map((p) => this._describe(p));
    if (c.only_home) items = items.filter((item) => item.kind === "home");
    items = this._sorted(items);
    // A filtered-down card with nobody to show takes no space, unless
    // hide_when_empty is false: then it stays, with the empty text.
    const nobody = items.length === 0 && c.only_home;
    this.style.display = nobody && c.hide_when_empty !== false ? "none" : "";
    const empty = this.shadowRoot.querySelector(".empty");
    empty.textContent = c.empty_text ?? "";
    empty.hidden = !nobody;

    // Keep each row's element across updates; only reorder and refill.
    const seen = new Set();
    items.forEach((item, index) => {
      seen.add(item.id);
      let row = this._rows.get(item.id);
      if (!row) {
        row = this._createRow(item.id);
        this._rows.set(item.id, row.el);
        row = row.el;
      }
      this._fillRow(row, item);
      if (list.children[index] !== row) list.insertBefore(row, list.children[index] || null);
    });
    this._rows.forEach((el, id) => {
      if (!seen.has(id)) {
        el.remove();
        this._rows.delete(id);
      }
    });

    this._snapshot = this._collect();
  }

  _createRow(id) {
    const row = document.createElement("div");
    row.className = "row";
    row.setAttribute("role", "button");
    row.tabIndex = 0;
    row.dataset.entity = id;
    row.innerHTML = `
      <div class="avatar"></div>
      <div class="name"></div>
      <div class="status"><div class="main"></div><div class="sub"></div></div>`;
    this._bindActions(row, id);
    return { el: row };
  }

  _fillRow(row, item) {
    const c = this._config;
    row.className = `row ${item.kind}${this._actionFor(item.id, "tap").action === "none" ? " none" : ""}`;
    row.style.setProperty("--ring", this._ringColor(item.kind));
    row.setAttribute("aria-label", `${item.name}: ${item.main}${item.since ? ` since ${item.since}` : ""}`);

    const avatar = row.querySelector(".avatar");
    avatar.classList.toggle("hidden", c.avatar === "none");
    if (c.avatar !== "none") {
      const showPicture = c.avatar === "picture" && item.picture;
      const sig = showPicture ? `pic:${item.picture}` : `icon:${item.icon}`;
      if (avatar.dataset.sig !== sig) {
        avatar.dataset.sig = sig;
        avatar.textContent = "";
        if (showPicture) {
          const img = document.createElement("img");
          img.className = "pic";
          img.alt = "";
          img.src = item.picture;
          avatar.appendChild(img);
        } else {
          const icon = document.createElement("ha-icon");
          icon.setAttribute("icon", item.icon);
          icon.icon = item.icon;
          avatar.appendChild(icon);
        }
      }
    }

    row.querySelector(".name").textContent = item.name;
    row.querySelector(".main").textContent = item.main;

    const sub = row.querySelector(".sub");
    sub.style.color = "";
    if (item.kind === "home" && item.conf) {
      sub.textContent = item.conf.text;
      sub.style.color = this._color(c.colors.confidence[item.conf.tier]);
    } else if ((item.kind === "away" || item.kind === "zone") && item.since) {
      sub.textContent = `since ${item.since}`;
    } else {
      sub.textContent = "";
    }
  }

  _actionFor(entityId, kind) {
    const map = { tap: "tap_action", hold: "hold_action", double: "double_tap_action" };
    const cfg = this._config[map[kind]];
    return cfg && cfg.action ? cfg : { action: "none" };
  }

  _bindActions(row, entityId) {
    let holdTimer;
    let held = false;
    let clickTimer;
    let lastClick = 0;
    const hasDouble = () => this._actionFor(entityId, "double").action !== "none";

    row.addEventListener("pointerdown", () => {
      held = false;
      if (this._actionFor(entityId, "hold").action === "none") return;
      holdTimer = setTimeout(() => {
        held = true;
        this._run(entityId, "hold");
      }, 500);
    });
    const cancel = () => clearTimeout(holdTimer);
    row.addEventListener("pointerup", cancel);
    row.addEventListener("pointerleave", cancel);
    row.addEventListener("pointercancel", cancel);

    row.addEventListener("click", () => {
      if (held) {
        held = false;
        return;
      }
      if (!hasDouble()) {
        this._run(entityId, "tap");
        return;
      }
      const now = Date.now();
      if (now - lastClick < 250) {
        clearTimeout(clickTimer);
        lastClick = 0;
        this._run(entityId, "double");
        return;
      }
      lastClick = now;
      clickTimer = setTimeout(() => this._run(entityId, "tap"), 250);
    });

    row.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        this._run(entityId, "tap");
      }
    });
  }

  // The person by default; with more_info_entity: room, the person's room
  // sensor (falling back to the person when the row has none).
  _moreInfoTarget(personId) {
    if (this._config.more_info_entity === "room") {
      const entry = this._people().find((p) => p.entity === personId);
      if (entry && entry.room) return entry.room;
    }
    return personId;
  }

  _run(entityId, kind) {
    const cfg = this._actionFor(entityId, kind);
    const fire = (type, detail) =>
      this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
    switch (cfg.action) {
      case "more-info":
        fire("hass-more-info", { entityId: cfg.entity || this._moreInfoTarget(entityId) });
        break;
      case "navigate":
        if (cfg.navigation_path) {
          window.history.pushState(null, "", cfg.navigation_path);
          fire("location-changed", { replace: !!cfg.navigation_replace });
        }
        break;
      case "url":
        if (cfg.url_path) window.open(cfg.url_path, cfg.new_tab === false ? "_self" : "_blank");
        break;
      case "toggle":
        this._hass?.callService("homeassistant", "toggle", { entity_id: cfg.entity || entityId });
        break;
      case "perform-action":
      case "call-service": {
        const full = cfg.perform_action || cfg.service;
        if (full && full.includes(".")) {
          const [domain, service] = full.split(".", 2);
          this._hass?.callService(domain, service, cfg.data || cfg.service_data || {}, cfg.target);
        }
        break;
      }
      default:
        break;
    }
  }

  static getConfigForm() {
    const actions = (name) => ({
      name,
      selector: { ui_action: {} },
    });
    return {
      schema: [
        { name: "title", selector: { text: {} } },
        {
          name: "people",
          required: true,
          selector: {
            object: {
              multiple: true,
              label_field: "entity",
              fields: {
                entity: { required: true, label: "Person", selector: { entity: { domain: "person" } } },
                room: { label: "Room sensor", selector: { entity: { domain: "sensor" } } },
                name: { label: "Name", selector: { text: {} } },
                icon: { label: "Icon", selector: { icon: {} } },
              },
            },
          },
        },
        {
          type: "grid",
          name: "",
          schema: [
            {
              name: "layout",
              selector: {
                select: {
                  mode: "dropdown",
                  options: [
                    { value: "vertical", label: "Vertical (list)" },
                    { value: "horizontal", label: "Horizontal (row)" },
                  ],
                },
              },
            },
            { name: "only_home", selector: { boolean: {} } },
            { name: "hide_when_empty", selector: { boolean: {} } },
            { name: "empty_text", selector: { text: {} } },
            { name: "show_name", selector: { boolean: {} } },
            { name: "show_room", selector: { boolean: {} } },
            {
              name: "sort",
              selector: {
                select: {
                  mode: "dropdown",
                  options: [
                    { value: "config", label: "As listed" },
                    { value: "home_first", label: "Home first" },
                    { value: "name", label: "Name" },
                  ],
                },
              },
            },
            {
              name: "avatar",
              selector: {
                select: {
                  mode: "dropdown",
                  options: [
                    { value: "picture", label: "Picture" },
                    { value: "icon", label: "Icon" },
                    { value: "none", label: "None" },
                  ],
                },
              },
            },
            {
              name: "more_info_entity",
              selector: {
                select: {
                  mode: "dropdown",
                  options: [
                    { value: "person", label: "Person" },
                    { value: "room", label: "Room sensor" },
                  ],
                },
              },
            },
            { name: "avatar_size", selector: { number: { min: 24, max: 96, mode: "box", unit_of_measurement: "px" } } },
            { name: "ring", selector: { boolean: {} } },
            { name: "capitalize_room", selector: { boolean: {} } },
          ],
        },
        {
          type: "expandable",
          name: "confidence",
          title: "Confidence line",
          schema: [
            { name: "show", selector: { boolean: {} } },
            { name: "attribute", selector: { text: {} } },
            { name: "basis_attribute", selector: { text: {} } },
          ],
        },
        {
          type: "expandable",
          name: "colors",
          title: "Colors",
          schema: [
            {
              type: "expandable",
              name: "ring",
              title: "Status ring",
              schema: [
                { name: "home", selector: { ui_color: {} } },
                { name: "away", selector: { ui_color: {} } },
                { name: "zone", selector: { ui_color: {} } },
                { name: "unknown", selector: { ui_color: {} } },
              ],
            },
            {
              type: "expandable",
              name: "confidence",
              title: "Confidence text",
              schema: [
                { name: "high", selector: { ui_color: {} } },
                { name: "medium", selector: { ui_color: {} } },
                { name: "low", selector: { ui_color: {} } },
              ],
            },
            { name: "name", selector: { ui_color: {} } },
            { name: "room", selector: { ui_color: {} } },
            { name: "secondary", selector: { ui_color: {} } },
          ],
        },
        actions("tap_action"),
        actions("hold_action"),
        actions("double_tap_action"),
      ],
      computeLabel: (schema) => schema.name.replace(/_/g, " ").replace(/^\w/, (m) => m.toUpperCase()),
    };
  }

  static getStubConfig(hass) {
    const person = hass ? Object.keys(hass.states).find((id) => id.startsWith("person.")) : undefined;
    return { people: [{ entity: person || "person.example" }] };
  }
}

if (!customElements.get("person-presence-card")) {
  customElements.define("person-presence-card", PersonPresenceCard);
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: "person-presence-card",
  name: "Person Presence Card",
  description: "Shows where each person is: home or away, the room, and detection confidence.",
});
