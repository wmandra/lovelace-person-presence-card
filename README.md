# Person Presence Card

A Home Assistant dashboard card that shows where each person is: home or away,
and, when home, which room, with an optional room-detection confidence line.
It works with any sensor whose state is a room name, and uses the sensor's
`confidence` and `basis` attributes when it has them.

It is made to go with the
[UniFi Room Presence](https://github.com/wmandra/unifi_room_presence)
integration, which places each person in a room from their phone's Wi-Fi and
your occupancy sensors, and gives every phone a Room sensor with those
attributes. Its companion card for rooms is the
[Room Presence Card](https://github.com/wmandra/lovelace-room-presence-card).

> **Status:** early release. Options may change between versions.

## Features

- One row per person: avatar with a status ring, name, and current room.
- Horizontal layout: avatars side by side in a row (names and rooms optional),
  with an option to list only people who are home.
- Status ring colors for home, away, in another zone and unknown.
- Away and zone rows show the zone name and when the person got there.
- Optional small lines under the name and under the room, each set to nothing,
  the room's activity (`Watching TV`) or the detection confidence
  (`92% · sensor`, colored by level).
- Sorting: as listed, home first, or by name.
- Colors accept CSS values or bare theme names (`red`, `primary`, `green`).
- Follows the theme; no card_mod needed.
- Card-level tap, hold and double-tap actions (more-info by default).
- Visual editor support in the dashboard card editor; it shows the default of every option you have not set. The options are in collapsible groups: Content (with `room_attribute`), Behavior, Appearance, Confidence source (attributes, `basis_labels` and the confidence levels), Activity sensors, Colors, Away (with `away.labels`) and Interactions. The three maps (`basis_labels`, `away.labels`, `activity.sensors`) are edited as YAML inside the editor. Every option can be edited there, except the `people: auto` form and the older `confidence.show`.
- Live preview in the card picker, listing every `person` entity.

## Installation

### HACS (custom repository)

1. In HACS, add `https://github.com/wmandra/lovelace-person-presence-card` as a
   custom repository with the dashboard (frontend) category.
2. Install **Person Presence Card** and reload the browser.

### Manual

1. Copy `lovelace-person-presence-card.js` into your `config/www/` folder.
2. Add it as a dashboard resource of type *JavaScript module*:
   `/local/lovelace-person-presence-card.js`.

## Configuration

Minimal (home or away only):

```yaml
type: custom:person-presence-card
people:
  - entity: person.alex
  - entity: person.sam
```

With rooms and confidence:

```yaml
type: custom:person-presence-card
title: Family Members
people:
  - entity: person.alex
    room: sensor.room_presence_alex
  - entity: person.sam
    room: sensor.room_presence_sam
    name: Sammy
grid_options:
  columns: full
```

Horizontal row of avatars for the people who are home, tapping through to a
dashboard view:

```yaml
type: custom:person-presence-card
layout: horizontal
only_home: true
people:
  - entity: person.alex
  - entity: person.sam
tap_action:
  action: navigate
  navigation_path: tracking
```

### Options

| Option | Default | Description |
| --- | --- | --- |
| `title` | none | Heading shown above the list. |
| `people` | required | List of people (see below), or `auto` to list every `person` entity (YAML only; rows have no room sensor, so they show only home or away). |
| `layout` | `vertical` | `vertical` (one row per person) or `horizontal` (avatars side by side, wrapping when narrow). |
| `height` | none | A fixed card height: a number of pixels (`344`) or a CSS length (`"30vh"`, `"calc(100dvh - 105px)"`). The title stays put and the list scrolls inside the card, without chaining the scroll to the page. Applies at every screen width. Unset, the card is as tall as its content. |
| `only_home` | `false` | List only people who are home. With `hide_when_empty` on (the default) the card takes no space when nobody is. |
| `hide_when_empty` | `true` | Only with `only_home`. Set `false` to keep the card on the dashboard when nobody is home, showing its title and `empty_text`. |
| `empty_text` | `Nobody home` | The text shown when `only_home` is on, nobody is home and `hide_when_empty` is `false`. |
| `show_name` | vertical `true`, horizontal `false` | Show the person's name. |
| `show_room` | vertical `true`, horizontal `false` | Show the room, status and confidence text. |
| `sort` | `config` | `config` (as listed), `home_first`, or `name`. |
| `capitalize_room` | `true` | Turns `master_bedroom` into `Master Bedroom`. Values that already contain capitals are left alone. |
| `room_attribute` | none | Read the room from this attribute of the room sensor instead of its state. |
| `avatar` | `picture` | `picture` (falls back to the icon), `icon`, or `none`. |
| `avatar_size` | `40` | Avatar diameter in pixels. |
| `ring` | `true` | Draw the status ring around the avatar. |
| `away.show_since` | `true` | Show "since 2:41 PM" for people who are not home. |
| `away.labels` | `{not_home: Away}` | Text per person state, for example `work: At work`. Other zones use the zone's name. |
| `name_secondary` | `none` | The small line under the person's name: `none`, `activity` or `confidence`. Only for people who are home; hidden with the name. |
| `room_secondary` | `confidence` | The small line under the room: `none`, `activity` or `confidence`. Rows for people who are away keep their "since" line. |
| `activity.sensors` | none | The Activity sensor of a room, by room name, for example `{living room: sensor.living_room_activity}` (YAML only). Only needed when the room is not found automatically (see "Activity"). |
| `confidence.show` | `true` | Older option. With `false` and no `room_secondary`, the line under the room is `none`. Ignored when `room_secondary` is set. |
| `confidence.attribute` | `confidence` | Attribute holding a 0-100 value. |
| `confidence.basis_attribute` | `basis` | Attribute naming how the room was decided. |
| `confidence.basis_labels` | built-in labels | Rename basis values, for example `sensor: Motion`. Each replaces the label of that basis only (see "Room sensor"). |
| `confidence.thresholds` | `{high: 80, medium: 50}` | Levels at or above `high` are high, at or above `medium` are medium, the rest low. |
| `more_info_entity` | `person` | What a `more-info` action opens: `person`, or `room` for the person's room sensor (rows without a room sensor open the person). |
| `tap_action` | `more-info` | Standard action. |
| `hold_action` | `none` | Standard action. |
| `double_tap_action` | `none` | Standard action. |
| `colors` | see below | Ring and text colors. |

Each entry in `people`:

| Option | Description |
| --- | --- |
| `entity` | Required. A `person` entity. |
| `room` | Sensor whose state is the person's room. Without it the row shows "Home". |
| `name` | Replaces the person's name. |
| `icon` | Icon used when there is no picture. |

Supported actions: `more-info`, `navigate`, `url`, `toggle`, `perform-action`
and `none`.

### Colors

Every value is a CSS color, a `var(--theme-variable)`, or a bare theme name
such as `red`, which means `var(--red-color)`.

| Option | Default |
| --- | --- |
| `colors.ring.home` | `var(--state-person-home-color, var(--state-active-color, var(--success-color)))` |
| `colors.ring.away` | `var(--state-person-not_home-color, var(--disabled-text-color))` |
| `colors.ring.zone` | `var(--state-person-zone-color, var(--info-color, var(--primary-color)))` |
| `colors.ring.unknown` | `var(--state-person-unknown-color, var(--disabled-text-color))` |
| `colors.confidence.high` | `var(--success-color)` |
| `colors.confidence.medium` | `var(--warning-color)` |
| `colors.confidence.low` | `var(--error-color)` |
| `colors.name` | `var(--primary-text-color)` |
| `colors.room` | `var(--primary-text-color)` |
| `colors.secondary` | `var(--secondary-text-color)` (away text, "since" line) |

The ring defaults follow Home Assistant's own person color variables, so one theme sets them everywhere. A color you set under `colors.ring` wins over the theme.

A zone can also have its own color in the theme. When the person is in a zone and `colors.ring.zone` is not set, the ring uses `--state-person-<zone>-color` first, where `<zone>` is the zone's name in lower case with `_` between words (the zone "My Office" is `--state-person-my_office-color`). Other zones use `--state-person-zone-color`.

```yaml
colors:
  ring:
    home: "#2e7d32"
    away: grey
  confidence:
    high: green
    medium: orange
    low: red
```

## Room sensor

The room sensor can be anything. Its state is shown as the room. If it also has
a numeric `confidence` attribute (0-100) and a `basis` attribute, the card shows
them under the room. Rows for people who are not home never show a room.

A basis with no label is shown with underscores as spaces and a capital first
letter (`sensor` is "Sensor", `no_match` is "No match", `garage_cam` is
"Garage cam"), so a source you define in the integration needs no card
configuration. A few of the bases the UniFi Room Presence integration reports
have a clearer built-in label, and `confidence.basis_labels` can replace any
label, built-in or not, one basis at a time:

| Basis | Label | Basis | Label |
| --- | --- | --- | --- |
| `claim` | Single occupancy | `context` | Occasion |
| `single` | Only option | `loiter` | Lingering |
| `pruned` | Narrowed | `fallback`, `order` | Guess |
| `gate` | Blocked | `hints` | Activity |

## Activity

The activity of a room is the state of the room's *Activity* sensor from the
[UniFi Room Presence](https://github.com/wmandra/unifi_room_presence) integration
(0.3.8 or later; the sensor exists for rooms that set `activity_attribute`). The
card finds it by the name of the room: the device that holds the sensor has the
room's name, and the room sensor's state is that name (case and underscores do
not matter). A room without an Activity sensor, or with an unknown or empty one,
shows nothing on that line. For rooms the integration does not provide, name the
sensor in `activity.sensors`.

```yaml
type: custom:person-presence-card
people: [...]
name_secondary: activity     # "Watching TV" under the name
room_secondary: confidence   # the default
```

## Development

```
pip install playwright
playwright install chromium
python tests/test_card.py
```

## License

[MIT](LICENSE)

---

Developed with the assistance of Claude.ai.
