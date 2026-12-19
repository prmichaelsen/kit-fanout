# Kit fanout

Kit fanout is a menu pattern for a button that opens a small hexagon of
choices around itself. Six positions sit on a ring: one is a control
(Edit, for example) and five are slots. A slot holds an item, an empty
place to fill, or a category. Opening a category moves the hexagon so
that the category is its new centre, and its own five slots open
around it. Categories can nest without limit.

[Try the demo](https://prmichaelsen.github.io/kit-fanout/) on a phone
and on a desktop.

```
                  [ slot 3 ]
        [ slot 2 ]          [ slot 4 ]
                  (  centre )
        [ slot 1 ]          [ slot 5 ]
                  [ Edit   ]
                  [  Kit   ]  <- the button that opens it
```

One open fan takes two gestures, and the user can mix them:

- **Tap through.** Tap the button, then tap a slot. Tap a category to
  open it, tap Back to return.
- **Press, slide and lift.** Press the button, slide to a slot, lift
  to pick it. Rest on a category while sliding and it opens; keep
  sliding into it. Lift on empty space to cancel.

This repository has two parts. The first part of this README describes
the pattern, so that it can be built in any framework. The second part
documents `@prmichaelsen/kit-fanout`, one implementation of the
pattern as a React hook and component.

- [Why it works](#why-it-works)
- [When to use it](#when-to-use-it)
- [Anatomy](#anatomy)
- [Behavior rules](#behavior-rules)
- [The React component](#the-react-component)
- [Screenshots](#screenshots)
- [Development](#development)

## Why it works

- **Every choice is one short move away.** The five slots sit at the
  same distance from the centre, so no choice is buried at the end of
  a list.
- **Position becomes memory.** A slot keeps its place on the ring.
  After a few uses the user's thumb goes to it without reading the
  label, and press, slide and lift picks it in one motion.
- **Re-centring keeps the path straight.** A category opens where it
  was drawn, so the thumb that slid onto it is already at the new
  centre. Back sits on the old centre, the spot the thumb came from,
  and its arrow points there.
- **Taps still work.** People who do not know the slide, or who use a
  mouse, tap through the same menu. Nothing has to be learned first.

## When to use it

Use it for a short, user-chosen set of shortcuts that should be one
gesture away: saved pages, frequent actions, favourite contacts. Five
slots a level keeps every choice large enough to hit with a thumb;
categories carry more.

Do not use it for long or searchable lists (use a list or a typeahead
such as [Periscope](https://github.com/prmichaelsen/periscope)), or for
choices whose order matters, since the ring has no first item.

## Anatomy

```
     ring index         offsets (dx, dy units)

          0                    (0, -2)
      5       1         (-1, -1)     (1, -1)
          c                    centre
      4       2         (-1,  1)     (1,  1)
          3                    (0,  2)
```

- **Ring.** Six positions around the centre. With `dy * 2` close to
  `hypot(dx, dy)` the ring is a regular hexagon.
- **Control.** On the top level, one position holds a control, by
  default at the bottom (index 3), so it sits on the button that
  opened the fan. On a nested level that position holds Back.
- **Slots.** Five slots fill the ring clockwise, starting after the
  control: slot `k` sits at ring index `(control + 1 + k) % 6`.
- **Centre.** On a nested level the category itself is drawn at the
  centre. On the top level the centre is empty.
- **Scrim.** A dark layer behind the bubbles. A tap on it closes the
  fan.
- **Label.** Each bubble has a label under its disc, wrapped to at
  most two lines.

## Behavior rules

Layout:

1. The top level places the control on the button (its top centre by
   default), then moves the hexagon only as far as needed to keep all
   six positions inside the bounds.
2. Opening a category draws a new hexagon centred exactly where the
   category was drawn. The hexagon does not move to fit the screen.
3. Back takes the ring position opposite the one the category came
   from (`ring + 3`). That position is the previous centre, so Back
   lands on the node the user travelled from. The arrow in Back points
   from the centre to Back.
4. A position whose centre is outside the bounds is not drawn. At a
   side edge that leaves four positions drawn; at a top or bottom edge,
   three. Back is always drawn, even outside the bounds. Slots without
   a drawn position are reported to the caller, so it can offer them
   another way.

Gestures:

5. A tap on the button opens the fan; a second tap closes it.
6. A tap on a slot picks it: an item is chosen, an empty slot asks to
   be filled, a category opens. A tap on Back goes up one level. A tap
   on empty space closes the fan. A tap on the centre does nothing.
7. Pressing the button opens the fan at once. While the pointer is
   held down, the bubble under it, or the nearest one within reach,
   is highlighted. Lifting on a bubble picks it.
8. Resting on a category or on Back for 380 ms while pressing opens it
   or goes back, and the press continues on the new level.
9. Lifting on nothing cancels and closes. Lifting on the centre, or
   after a rest opened a level, keeps the fan open.
10. Both gestures work in the same open fan, at any level.

Keyboard and accessibility:

11. Every bubble is a button. Enter or Space activates it.
12. Escape goes back one level, and closes the fan on the top level.
13. Opening the fan never moves focus. The trigger has
    `aria-expanded`, and the layer is a `menu` of `menuitem`s.

## The React component

`@prmichaelsen/kit-fanout` is a React hook, `useHexFan`, and a
one-trigger wrapper, `HexFan`. It has no dependencies besides React.
It is not published to npm; install it from GitHub:

```sh
pnpm add github:prmichaelsen/kit-fanout
```

The caller supplies everything that is about its own app: the items,
labels, icons, children, the control, and what happens on choose,
fill, control and navigate. The package has no built-in icon set; the
demo draws Lucide icons.

```tsx
import { HexFan, type FanNode } from "@prmichaelsen/kit-fanout";
import "@prmichaelsen/kit-fanout/styles.css";

const root: FanNode = {
  label: "Kit",
  children: [
    { label: "Inbox", icon: "inbox" },
    { label: "Saved", icon: "folder", children: [{ label: "Reports", icon: "file" }, null, null, null, null] },
    null, null, null,
  ],
};

<HexFan
  root={root}
  renderIcon={(name, size) => <Icon name={name} size={size} />}
  control={() => ({ icon: "edit", label: "Edit", role: "edit" })}
  onChoose={(item) => go(item)}
  onEmpty={(k, ctx) => askToFill(ctx.node, k)}
  onControl={() => toggleEdit()}
  trigger={(props) => <button {...props}>Kit</button>}
/>;
```

With more than one trigger (a phone bar and a desktop sidebar, say),
use the hook, spread `getTriggerProps()` on each, and render
`fan.element` once:

```tsx
const fan = useHexFan({ root, renderIcon });
const kit = fan.getTriggerProps();
return (
  <>
    <button {...kit} className="bar-kit">Kit</button>
    <button {...kit} className="side-kit">Kit</button>
    {fan.element}
  </>
);
```

### Options

| option            | type                                    | default                    | what it does                                                        |
|-------------------|-----------------------------------------|----------------------------|---------------------------------------------------------------------|
| `root`            | `FanNode`                               | required                   | The top level. `children` holds the slots; `null` is an empty slot. |
| `renderIcon`      | `(name, size) => ReactNode`             | required                   | Draws the icon named by an item, a category or the control.         |
| `renderLabel`     | `(item \| null, k) => ReactNode`        | the label, or "Add"        | The label under a slot.                                             |
| `control`         | `(depth) => {icon, label, role} \| null` | none                       | The control on the top level. Nested levels always draw Back.       |
| `onChoose`        | `(item, ctx) => void`                   |                            | An item (not a category) was picked.                                |
| `onEmpty`         | `(k, ctx) => void`                      |                            | An empty slot was picked.                                           |
| `onControl`       | `(role, ctx) => void`                   |                            | The control was picked.                                             |
| `onNavigate`      | `(node, depth) => void`                 |                            | A category opened, or Back was taken.                               |
| `onOpen`, `onClose` | `() => void`                          |                            | The fan opened or closed.                                           |
| `anchor`          | `(trigger) => {x, y}`                   | top centre of the trigger  | Where the top-level control sits.                                   |
| `rootControlAt`   | `0`-`5`                                 | `3` (bottom)               | Ring index of the top-level control.                                |
| `bounds`          | `() => {left, top, right, bottom}`      | the viewport, less margins | Box the bubble centres must stay inside. Leave room for labels.     |
| `spacing`         | `{dx, dy, colw}`                        | `86, 50, 104`              | Ring offsets and the label column width, in px.                     |
| `holdMs`          | `number`                                | `380`                      | How long a rest on a category or Back takes to open it.             |
| `renderExtra`     | `(bubble, fan) => ReactNode`            |                            | Extra elements per bubble, such as remove badges. Mark controls in them `data-hf-skip` so a press on them is not a fan press. |
| `bubbleClassName` | `(bubble) => string`                    |                            | Extra classes for a bubble.                                         |
| `layerClassName`  | `string`                                |                            | Extra classes for the layer, such as an edit mode.                  |
| `escape`          | `boolean`                               | `true`                     | Bind Escape. Turn it off when the app keeps its own Escape stack.   |
| `zIndex`          | `number`                                | `3`                        | z-index of the scrim; the bubbles are one above.                    |

`ctx` is `{ k, node, depth, path }`: the slot index (`-1` for the
control), the node of the current level, the depth (`0` on the top
level) and the nodes from the root down.

### What the hook returns

| field                     | what it is                                                       |
|---------------------------|------------------------------------------------------------------|
| `getTriggerProps()`       | Props for each trigger: pointer and keyboard handlers, ARIA, `touch-action: none`. |
| `element`                 | The portal with the scrim and the bubbles. Render it once.       |
| `isOpen`, `depth`, `node` | The current state.                                               |
| `frame`                   | The current level's centre, control position and drawn positions. |
| `bubbles`                 | The drawn bubbles, with role, position, ring and slot index.     |
| `hidden`                  | Slots of the current level that have no drawn position.          |
| `open`, `close`, `back`, `openCategory(k)`, `escape` | Imperative controls.                  |
| `refresh({ landed })`     | Redraw the level, with a pulse on slot `landed` (after filling it). |

The layout functions (`rootFrame`, `nestFrame`, `drawnPositions`,
`backAngle`, `hitTest`, `slotRing`) are exported too, for a build in
another framework or for tests.

### Styling

Import `@prmichaelsen/kit-fanout/styles.css`, or write your own for the
class names it uses: `.hf-scrim`, `.hf-layer`, `.hf-bub` (with
`.item`, `.cat`, `.add`, `.centre`, `.ctl`, `.back`, `.hot`,
`.landed`), `.hf-disc` and `.hf-lab`. The colours are custom
properties on `.hf-layer`: `--hf-acc`, `--hf-hi`, `--hf-bg`,
`--hf-sel`, `--hf-ring`, and `--hf-scrim` for the scrim.

## Screenshots

From the demo, in Chromium.

| phone, nested two levels at a side edge   | phone, Edit mode                       | desktop, one level in                     |
|-------------------------------------------|----------------------------------------|-------------------------------------------|
| ![](screenshots/kit-fanout-auditors-390x844.png) | ![](screenshots/kit-fanout-edit-390x844.png) | ![](screenshots/kit-fanout-saved-1440x900.png) |

On the phone the Auditors category is drawn at the right edge, so its
hexagon draws four positions: Back and three slots. The other two
slots are reported in `hidden`.

## Development

```sh
pnpm install
pnpm test            # vitest: layout rules and both gestures
pnpm demo            # the demo on a local Vite server
pnpm demo:build      # the demo into demo-dist/
python test/e2e/fanout.py --shots screenshots   # browser check (needs playwright)
```

The demo is the Kit menu of the reflect dashboard's mock 1: a phone
bar and a desktop sidebar that share one fan, nested categories, an
Edit mode with remove badges, and a picker that fills a slot.

## License

MIT
