/** @jsxImportSource octane */
// What a root learns from the children the app gave it. Ported from
// @ui-sdk/react's children. Octane hands a component the children of a
// template as a compiled block, which can't be read, so a root that reads
// them is marked `descriptorChildren` where it's defined, and a block that
// arrives anyway reads as nothing: the content then tells its root as it
// mounts, as it does inside a component of the app's own.
import {
  Children,
  createContext,
  isChildrenBlock,
  isValidElement,
  useContext,
  useId,
  useLayoutEffect,
  useReducer,
  useState,
  type OctaneNode,
} from "octane"
import { isProps, type PropValue } from "../render-element.js"

// The children the markup shows, one level down.
function childrenOf(children: OctaneNode): readonly OctaneNode[] {
  if (isChildrenBlock(children)) return []
  const listed: unknown = Children.toArray(children)
  return Array.isArray(listed) ? listed : []
}

// An element's props, by name.
function propsOf(element: { props: unknown }) {
  const props: unknown = element.props
  return isProps(props) ? props : {}
}

// Whether an element of this type is among the children, at any depth the
// markup shows: inside fragments and wrapping elements too. A root that
// renders its own part when the app gives none checks here, so a part placed
// in the markup never renders a second one, not even for a frame.
function hasChild(children: OctaneNode, type: PropValue): boolean {
  for (const child of childrenOf(children)) {
    if (
      isValidElement(child) &&
      (child.type === type || hasChild(propsOf(child).children, type))
    )
      return true
  }
  return false
}

// Where a root's content part says it's there. `hasChild` can't see a part
// inside a component of the app's own, like a styled `SelectContent`, so the
// part tells its root as it renders, which the root's own part reads after it.
function createPlacing(rerender: () => void) {
  // The content parts that rendered since the root last rendered, by id, and
  // the ones that mounted.
  let rendered = new Set<string>()
  const mounted = new Set<string>()
  // Parts that rendered and didn't mount in that commit, like one that
  // suspended, which count once they mount.
  const unmounted = new Set<string>()
  // As of the last commit: whether the root would render its own part, and
  // whether that part showed.
  let fallback: "inactive" | "wanted" = "inactive"
  let display: "own" | "placed" = "placed"
  const changed = () => {
    if (fallback === "wanted") rerender()
  }
  return {
    // A render that never commits, like one that suspends in a transition or
    // one inside a hidden Activity, leaves nothing behind once the root renders.
    begin: () => {
      rendered = new Set()
    },
    // Safe to repeat, as a render may be.
    render: (id: string) => {
      rendered.add(id)
    },
    mount(id: string) {
      mounted.add(id)
      unmounted.delete(id)
      changed()
      return () => {
        mounted.delete(id)
        changed()
      }
    },
    placed: () =>
      mounted.size > 0 || [...rendered].some((id) => !unmounted.has(id)),
    showed(value: boolean) {
      display = value ? "own" : "placed"
    },
    // After a commit, an own part out of step renders again.
    settle(wants: boolean) {
      fallback = wants ? "wanted" : "inactive"
      for (const id of rendered) {
        if (!mounted.has(id)) unmounted.add(id)
      }
      if (wants && display !== (mounted.size ? "placed" : "own")) rerender()
    },
  }
}

type Placing = ReturnType<typeof createPlacing>
const PlacedContext = createContext<Placing | null>(null)

/**
 * For a root that renders its own content part when the app places none: the
 * value of the provider its children go in, and what `NotPlaced`, which holds
 * its own part, takes. `wanted` is whether the root would render its own part
 * now. Placed parts always count, so a root that gets its items later already
 * knows about them, but only one it renders a part for renders again when
 * they mount or leave.
 */
function usePlacedContent(wanted: boolean) {
  const [version, rerender] = useReducer((count: number) => count + 1, 0)
  const [placing] = useState(() => createPlacing(rerender))
  placing.begin()
  // Children's effects run first, so this sees the parts that mounted or left
  // in this commit. `null` runs it after every render, as React's effect
  // without dependencies does.
  useLayoutEffect(() => {
    placing.settle(wanted)
  }, null)
  return [placing, { placing, version }] as const
}

// A context is its own provider in Octane.
const Placed = PlacedContext

/**
 * Called by a content part, so its root doesn't render one of its own as
 * well. It says so while it renders, so the server and the first render
 * already show one part.
 */
function usePlaceContent() {
  const placing = useContext(PlacedContext)
  const id = useId()
  placing?.render(id)
  useLayoutEffect(() => placing?.mount(id), [placing, id])
}

/**
 * Renders a root's own content part while the app places none, without
 * counting it as placed. It goes after the root's children, which have
 * rendered by then.
 */
function NotPlaced({
  own,
  children,
}: {
  own: { placing: Placing; version: number }
  children: OctaneNode
}): OctaneNode {
  const { placing } = own
  const placed = placing.placed()
  useLayoutEffect(() => {
    placing.showed(!placed)
  }, null)
  return placed ? null : <Placed value={null}>{children}</Placed>
}

const notLabelKey = Symbol.for("ui-sdk.not-label")

// Parts marked so, by the key above.
const notLabels = new WeakSet<object>()

// Marks a part inside an item that isn't its label, like an icon.
function notLabel<Part extends object>(part: Part) {
  notLabels.add(part)
  Object.defineProperty(part, notLabelKey, { value: true })
  return part
}

type Learned = { value: PropValue; label: string }

// Teaches a list the labels its children give its values, before the items
// that would mount: a closed select shows its value's label from the first
// render on.
function learnLabels(
  internal: {
    keyOf: (value: PropValue) => string
    learnLabels: (find: (keys: ReadonlySet<string>) => Learned[]) => void
  },
  children: OctaneNode,
  skip?: ReadonlySet<PropValue>
) {
  internal.learnLabels((keys) => {
    const found: Learned[] = []
    const text = (node: OctaneNode): string => {
      if (typeof node === "string" || typeof node === "number")
        return String(node)
      if (Array.isArray(node)) return node.map(text).join("")
      if (!isValidElement(node)) return ""
      const type: unknown = node.type
      const props = propsOf(node)
      const decoration =
        skip?.has(type) ||
        (typeof type === "function" && notLabels.has(type)) ||
        props["aria-hidden"]
      return decoration ? "" : text(props.children)
    }
    const visit = (node: OctaneNode) => {
      if (Array.isArray(node)) {
        node.forEach(visit)
        return
      }
      if (!isValidElement(node)) return
      const { value, label, children } = propsOf(node)
      // An element, like an `<input>` with its own `value`, is never an item.
      if (
        value === undefined ||
        typeof node.type === "string" ||
        !keys.has(internal.keyOf(value))
      ) {
        visit(children)
        return
      }
      // Whitespace collapsed, as an item's label reads once it mounts.
      const shown =
        typeof label === "string"
          ? label
          : text(children).replace(/\s+/g, " ").trim()
      if (shown) found.push({ value, label: shown })
    }
    visit(isChildrenBlock(children) ? null : children)
    return found
  })
}

export {
  hasChild,
  learnLabels,
  notLabel,
  NotPlaced,
  Placed,
  usePlaceContent,
  usePlacedContent,
}
