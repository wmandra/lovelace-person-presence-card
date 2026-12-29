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
//   height: 344                          # fixed card height (px or a CSS length); the list scrolls inside
//   ring: true                           # status ring around the avatar
//   name_secondary: none                 # small line under the name: none | activity | confidence
//   room_secondary: confidence           # small line under the room: none | activity | confidence
//   activity:
//     sensors: { living room: sensor.x } # optional: the Activity sensor of a room, by room name
//   confidence:
//     show: true                         # older option: false makes room_secondary default to none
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
// The activity of a room is the state of its Activity sensor from the UniFi Room
// Presence integration (found on the room's device, by the room name), or the
// sensor named in `activity.sensors`.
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
  name_secondary: "none",
  tap_action: { action: "more-info" },
  hold_action: { action: "none" },
  double_tap_action: { action: "none" },
};

/* The part of a zone's name Home Assistant uses in a theme variable: "My Office" is my_office. */
function zoneSlug(state) {
  return String(state).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

const DEFAULT_COLORS = {
  ring: {
    home: "var(--state-person-home-color, var(--state-active-color, var(--success-color)))",
    away: "var(--state-person-not_home-color, var(--disabled-text-color))",
    zone: "var(--state-person-zone-color, var(--info-color, var(--primary-color)))",
    unknown: "var(--state-person-unknown-color, var(--disabled-text-color))",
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

const SECONDARY = ["none", "activity", "confidence"];

const UNKNOWN_STATES = ["unknown", "unavailable", "", "none"];

// 'height' is a number (px) or a CSS length such as "30vh" or "calc(100dvh - 105px)".
// Returns the CSS value, or null when the option is not set.
function presenceHeight(value) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "number" && value > 0) return `${value}px`;
  if (typeof value === "string") {
    const v = value.trim();
    if (/^\d*\.?\d+$/.test(v) && Number(v) > 0) return `${v}px`;
    if (/^\d*\.?\d+(px|rem|em|%|vh|vw|dvh|svh|lvh|vmin|vmax)$/.test(v) && parseFloat(v) > 0) return v;
    if (/^calc\(.+\)$/.test(v)) return v;
  }
  throw new Error("person-presence-card: 'height' must be a number of pixels or a CSS length such as 344, \"30vh\" or \"calc(100dvh - 105px)\".");
}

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
    ["name_secondary", "room_secondary"].forEach((key) => {
      if (config[key] && !SECONDARY.includes(config[key])) {
        throw new Error(`person-presence-card: '${key}' must be none, activity or confidence.`);
      }
    });
    if (config.avatar && !["picture", "icon", "none"].includes(config.avatar)) {
      throw new Error("person-presence-card: 'avatar' must be picture, icon or none.");
    }
    presenceHeight(config.height);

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

    const activity = {
      ...(config.activity || {}),
      sensors: { ...((config.activity || {}).sensors || {}) },
    };
    const room_secondary = config.room_secondary || (confidence.show === false ? "none" : "confidence");

    this._config = { ...DEFAULTS, ...config, room_secondary, confidence, colors, away, activity };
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
    // The Activity sensor of each person's room, when a line shows it.
    if (this._usesActivity()) {
      this._people().forEach((p) => {
        const room = this._roomValue(p);
        out.push(room ? states[this._activityEntity(room)] : undefined);
      });
    }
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
    const fixed = presenceHeight(c.height);
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; min-width: 0; ${fixed ? `height: ${fixed};` : ""} }
        ha-card {
          box-sizing: border-box;
          height: 100%;
          padding: 8px 0;
          overflow: hidden;
        }
        ${
          fixed
            ? `ha-card { display: flex; flex-direction: column; }
        .title, .empty { flex: none; }
        .list { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }`
            : ""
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
        .who { min-width: 0; }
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
        .sub, .name-sub {
          font-size: 12px;
          line-height: 1.3;
          margin-top: 1px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          color: ${this._color(c.colors.secondary)};
        }
        .sub:empty, .name-sub:empty { display: none; }
        .name-sub { text-align: left; }
        .empty { padding: 8px 16px; color: ${this._color(c.colors.secondary)}; }
        .empty[hidden] { display: none; }
        ${this._show("show_name") ? "" : ".who, .name, .name-sub { display: none; }"}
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
        .who { max-width: 100%; }
        .name-sub { text-align: center; }
        .status { text-align: center; max-width: 100%; }
        .main { font-size: 13px; }
        .sub, .name-sub { font-size: 11px; }`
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

  _usesActivity() {
    const c = this._config;
    return c.name_secondary === "activity" || c.room_secondary === "activity";
  }

  // The raw room value of a person's room sensor, or undefined.
  _roomValue(person) {
    const c = this._config;
    const re = person.room ? this._hass?.states[person.room] : undefined;
    if (!re) return undefined;
    const value = c.room_attribute ? re.attributes?.[c.room_attribute] : re.state;
    if (value === undefined || value === null || UNKNOWN_STATES.includes(String(value).toLowerCase())) return undefined;
    if (String(value).toLowerCase() === "not_home") return undefined;
    return value;
  }

  static _roomKey(value) {
    return String(value).replace(/_/g, " ").trim().toLowerCase();
  }

  // The entity id of a room's Activity sensor: `activity.sensors` first, then
  // the Activity sensor of the integration on the device named like the room.
  _activityEntity(room) {
    const key = PersonPresenceCard._roomKey(room);
    const sensors = this._config.activity.sensors;
    const named = Object.keys(sensors).find((k) => PersonPresenceCard._roomKey(k) === key);
    if (named) return sensors[named];
    const h = this._hass;
    if (!h?.entities || !h?.devices) return undefined;
    if (this._activityIndexFor !== h.entities || this._activityDevices !== h.devices) {
      this._activityIndexFor = h.entities;
      this._activityDevices = h.devices;
      this._activityIndex = new Map();
      Object.values(h.entities).forEach((e) => {
        if (e.platform !== "unifi_room_presence" || e.translation_key !== "room_activity") return;
        const device = h.devices[e.device_id];
        const name = device && (device.name_by_user || device.name);
        if (name) this._activityIndex.set(PersonPresenceCard._roomKey(name), e.entity_id);
      });
    }
    return this._activityIndex.get(key);
  }

  _activityText(person) {
    const room = this._roomValue(person);
    if (!room) return "";
    const entity = this._activityEntity(room);
    const state = entity ? this._hass.states[entity] : undefined;
    if (!state || UNKNOWN_STATES.includes(String(state.state).toLowerCase())) return "";
    return String(state.state);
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
      activity: "",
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
      if (result.main !== "Unknown" && this._usesActivity()) result.activity = this._activityText(person);
      if (re && result.main !== "Unknown" && (c.name_secondary === "confidence" || c.room_secondary === "confidence")) {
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
      result.zoneSlug = zoneSlug(state);
      result.main = c.away.labels[state] ?? this._zoneName(state);
    }
    return result;
  }

  /* The ring color of a row. Without a configured zone color, a zone can have its own theme color, the way Home
     Assistant's person colors work: --state-person-<zone>-color (the zone's name in lower case, with _ between words). */
  _ringColor(item) {
    const ring = this._config.colors.ring;
    const kind = item.kind;
    if (kind === "zone") {
      const color = this._color(ring.zone);
      return item.zoneSlug && ring.zone === DEFAULT_COLORS.ring.zone ? `var(--state-person-${item.zoneSlug}-color, ${color})` : color;
    }
    return this._color(kind === "home" ? ring.home : kind === "away" ? ring.away : ring.unknown);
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
      <div class="who"><div class="name"></div><div class="name-sub"></div></div>
      <div class="status"><div class="main"></div><div class="sub"></div></div>`;
    this._bindActions(row, id);
    return { el: row };
  }

  _fillRow(row, item) {
    const c = this._config;
    row.className = `row ${item.kind}${this._actionFor(item.id, "tap").action === "none" ? " none" : ""}`;
    row.style.setProperty("--ring", this._ringColor(item));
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

    const fillLine = (el, choice) => {
      el.style.color = "";
      el.textContent = "";
      if (item.kind !== "home") return false;
      if (choice === "confidence" && item.conf) {
        el.textContent = item.conf.text;
        el.style.color = this._color(c.colors.confidence[item.conf.tier]);
      } else if (choice === "activity" && item.activity) {
        el.textContent = item.activity;
      }
      return true;
    };
    fillLine(row.querySelector(".name-sub"), c.name_secondary);
    const sub = row.querySelector(".sub");
    if (!fillLine(sub, c.room_secondary) && item.since) {
      sub.textContent = `since ${item.since}`;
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

  static getConfigElement() {
    return document.createElement("person-presence-card-editor");
  }

  /* The card picker previews the card with every person entity. */
  static getStubConfig(hass) {
    const people = hass ? Object.keys(hass.states).filter((id) => id.startsWith("person.")).sort() : [];
    return { people: (people.length ? people : ["person.example"]).map((entity) => ({ entity })) };
  }
}

// ---- visual editor ----
// The editor shows the value each option has when the YAML leaves it out, and
// writes only what the user changes.

function effectiveConfig(config) {
  const horizontal = config.layout === "horizontal";
  const confidence = config.confidence || {};
  const none = { action: "none" };
  return {
    ...config,
    layout: config.layout ?? "vertical",
    only_home: config.only_home ?? DEFAULTS.only_home,
    hide_when_empty: config.hide_when_empty ?? DEFAULTS.hide_when_empty,
    empty_text: config.empty_text ?? DEFAULTS.empty_text,
    show_name: config.show_name ?? !horizontal,
    show_room: config.show_room ?? !horizontal,
    name_secondary: config.name_secondary ?? DEFAULTS.name_secondary,
    room_secondary: config.room_secondary ?? (confidence.show === false ? "none" : "confidence"),
    sort: config.sort ?? DEFAULTS.sort,
    avatar: config.avatar ?? DEFAULTS.avatar,
    avatar_size: config.avatar_size ?? DEFAULTS.avatar_size,
    ring: config.ring ?? DEFAULTS.ring,
    capitalize_room: config.capitalize_room ?? DEFAULTS.capitalize_room,
    more_info_entity: config.more_info_entity ?? DEFAULTS.more_info_entity,
    room_attribute: config.room_attribute ?? "",
    confidence: { attribute: "confidence", basis_attribute: "basis", ...confidence, thresholds: { high: 80, medium: 50, ...(confidence.thresholds || {}) } },
    away: { show_since: true, ...(config.away || {}) },
    tap_action: config.tap_action ?? DEFAULTS.tap_action,
    hold_action: config.hold_action ?? none,
    double_tap_action: config.double_tap_action ?? none,
  };
}

function buildSchema(shown) {
  const action = (name) => ({ name, selector: { ui_action: {} } });
  const secondary = (name) => ({
    name,
    selector: {
      select: {
        mode: "dropdown",
        options: [
          { value: "none", label: "None" },
          { value: "activity", label: "Activity" },
          { value: "confidence", label: "Confidence" },
        ],
      },
    },
  });
  return [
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
      type: "expandable",
      name: "content",
      title: "Content",
      icon: "mdi:text",
      flatten: true,
      schema: [
        { name: "show_name", selector: { boolean: {} } },
        { name: "show_room", selector: { boolean: {} } },
        secondary("name_secondary"),
        secondary("room_secondary"),
        { name: "capitalize_room", selector: { boolean: {} } },
        { name: "room_attribute", selector: { text: {} } },
      ],
    },
    {
      type: "expandable",
      name: "behavior",
      title: "Behavior",
      icon: "mdi:tune-variant",
      flatten: true,
      schema: [
        { name: "only_home", selector: { boolean: {} } },
        ...(shown.only_home
          ? [
              { name: "hide_when_empty", selector: { boolean: {} } },
              { name: "empty_text", selector: { text: {} } },
            ]
          : []),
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
      ],
    },
    {
      type: "expandable",
      name: "appearance",
      title: "Appearance",
      icon: "mdi:palette-outline",
      flatten: true,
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
        { name: "height", selector: { number: { min: 40, max: 2000, mode: "box", unit_of_measurement: "px" } } },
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
        { name: "avatar_size", selector: { number: { min: 24, max: 96, mode: "box", unit_of_measurement: "px" } } },
        { name: "ring", selector: { boolean: {} } },
      ],
    },
    {
      type: "expandable",
      name: "confidence",
      title: "Confidence source",
      icon: "mdi:percent-outline",
      schema: [
        { name: "attribute", selector: { text: {} } },
        { name: "basis_attribute", selector: { text: {} } },
        { name: "basis_labels", selector: { object: {} } },
        {
          type: "expandable",
          name: "thresholds",
          title: "Confidence levels",
          schema: [
            { name: "high", selector: { number: { min: 0, max: 100, mode: "box", unit_of_measurement: "%" } } },
            { name: "medium", selector: { number: { min: 0, max: 100, mode: "box", unit_of_measurement: "%" } } },
          ],
        },
      ],
    },
    {
      type: "expandable",
      name: "activity",
      title: "Activity sensors",
      icon: "mdi:run",
      schema: [{ name: "sensors", selector: { object: {} } }],
    },
    {
      type: "expandable",
      name: "colors",
      title: "Colors",
      icon: "mdi:palette",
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
    {
      type: "expandable",
      name: "away",
      title: "Away",
      icon: "mdi:home-export-outline",
      schema: [
        { name: "show_since", selector: { boolean: {} } },
        { name: "labels", selector: { object: {} } },
      ],
    },
    {
      type: "expandable",
      name: "interactions",
      title: "Interactions",
      icon: "mdi:gesture-tap",
      flatten: true,
      schema: [
        action("tap_action"),
        action("hold_action"),
        action("double_tap_action"),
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
      ],
    },
  ];
}

const EDITOR_LABELS = {
  name_secondary: "Below name",
  room_secondary: "Below room",
  only_home: "Only people who are home",
  more_info_entity: "More info opens",
  show_since: "Show since",
  avatar_size: "Avatar size",
  height: "Height",
  basis_attribute: "Basis attribute",
  room_attribute: "Room attribute",
  basis_labels: "Basis labels",
  thresholds: "Confidence levels",
  sensors: "Activity sensor of each room",
  labels: "Labels",
};

const EDITOR_HELP = {
  room_attribute: "Read the room from this attribute of the room sensor instead of its state. Leave empty to use the state.",
  basis_labels: "YAML. Rename how the room was decided, for example sensor: Motion. Each replaces the built-in label.",
  thresholds: "Confidence at or above High is high, at or above Medium is medium, anything below is low.",
  sensors: "YAML. The Activity sensor of a room by room name, for example living room: sensor.living_room_activity.",
  labels: "YAML. Text per person state, for example work: At work. The default is not_home: Away.",
  height: "Fixed card height. The list scrolls inside the card. Leave empty for as tall as the content (YAML also accepts a CSS length such as 30vh).",
  name_secondary: "A small line under the person's name. Activity is the room's Activity sensor.",
  room_secondary: "A small line under the room. Activity is the room's Activity sensor.",
};

// Maps the user edits as a whole (any keys): a change replaces the map, and an empty one removes it.
const LEAF_MAPS = new Set(["labels", "sensors", "basis_labels"]);

const isPlain = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

// Apply what the form changed (next, against what it showed) to the user's config.
function applyChange(config, shown, next) {
  const out = { ...config };
  Object.keys(next).forEach((key) => {
    const was = shown[key];
    const now = next[key];
    if (JSON.stringify(was) === JSON.stringify(now)) return;
    if (now === undefined || (LEAF_MAPS.has(key) && isPlain(now) && !Object.keys(now).length)) {
      delete out[key];
    } else if (isPlain(was) && isPlain(now) && !LEAF_MAPS.has(key)) {
      const merged = applyChange(isPlain(config[key]) ? config[key] : {}, was, now);
      if (Object.keys(merged).length) out[key] = merged;
      else delete out[key];
    } else {
      out[key] = now;
    }
  });
  return out;
}

class PersonPresenceCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._form) this._form.hass = hass;
  }

  _render() {
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (schema) =>
        EDITOR_LABELS[schema.name] || schema.name.replace(/_/g, " ").replace(/^\w/, (m) => m.toUpperCase());
      this._form.computeHelper = (schema) => EDITOR_HELP[schema.name];
      this._form.addEventListener("value-changed", (ev) => this._changed(ev));
      this.appendChild(this._form);
    }
    this._shown = effectiveConfig(this._config);
    this._form.hass = this._hass;
    this._form.data = this._shown;
    this._form.schema = buildSchema(this._shown);
  }

  _changed(ev) {
    ev.stopPropagation();
    const config = applyChange(this._config, this._shown, ev.detail.value);
    if (JSON.stringify(config) === JSON.stringify(this._config)) return;
    this._config = config;
    this.dispatchEvent(
      new CustomEvent("config-changed", { detail: { config: this._config }, bubbles: true, composed: true })
    );
  }
}

if (!customElements.get("person-presence-card")) {
  customElements.define("person-presence-card", PersonPresenceCard);
}
if (!customElements.get("person-presence-card-editor")) {
  customElements.define("person-presence-card-editor", PersonPresenceCardEditor);
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: "person-presence-card",
  name: "Person Presence Card",
  description: "Shows where each person is: home or away, the room, and its activity or detection confidence.",
  preview: true,
});
