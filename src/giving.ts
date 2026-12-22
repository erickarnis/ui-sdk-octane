// How parts find and apply what a `PartAttributesProvider` gives, held here
// so `primitive.ts` and `part-attributes.tsx` stay free of a circular import
// and a page that never renders a provider ships none of its code.
import type { PartAttributes, Primitive } from "@ui-sdk/core"
import type { Context } from "octane"
import type { Props } from "./render-element.js"

type Giving = {
  context: (primitive: Primitive) => Context<PartAttributes | null>
  props: (given: PartAttributes, slot: string, props: Props) => Props
}

let giving: Giving | undefined

function getGiving() {
  return giving
}

function startGiving(next: Giving) {
  giving ??= next
}

// A part's children, `ref` and `render` aren't the theme's to drop, so a
// function that leaves them out keeps them.
function keepOwn(props: Props, given: Props): Props {
  const kept: Props = {}
  for (const key of ["children", "ref", "render"]) {
    if (props[key] !== undefined) kept[key] = props[key]
  }
  return Object.assign(kept, given)
}

export { getGiving, keepOwn, startGiving, type Giving }
