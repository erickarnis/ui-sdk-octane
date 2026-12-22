/** @jsxImportSource octane */
// `PartAttributesProvider`, in its own module with the code that applies what
// it gives, so only a page that renders one ships that code. Ported from
// @ui-sdk/react's part-attributes (Apache-2.0, 0.1.0-beta.26).
import type { PartAttributes, Primitive } from "@ui-sdk/core"
import { createContext, type Context, type OctaneNode } from "octane"
import { keepOwn, startGiving } from "./giving.js"
import { isStateFunction, type Props } from "./render-element.js"

const partAttributes = new WeakMap<
  Primitive,
  Context<PartAttributes | null>
>()

function contextOf(primitive: Primitive) {
  let context = partAttributes.get(primitive)
  if (!context) {
    context = createContext<PartAttributes | null>(null)
    partAttributes.set(primitive, context)
  }
  return context
}

/**
 * Gives every part of a primitive inside it its props, like the class names
 * of a theme, without a component around each part. The nearest one wins, and
 * other primitives' parts are left alone.
 * @example
 * <PartAttributesProvider
 *   primitive={tabs}
 *   attributes={(slot, props) => ({
 *     ...props,
 *     className: [theme[slot], props.className].filter(Boolean).join(" "),
 *   })}
 * >
 *   <Tabs />
 * </PartAttributesProvider>
 * @experimental
 */
function PartAttributesProvider<P extends Primitive>({
  primitive,
  attributes,
  children,
}: {
  primitive: P
  attributes: PartAttributes<P>
  children?: OctaneNode
}): OctaneNode {
  const Context = contextOf(primitive)
  // SAFETY: `Context` is keyed by `primitive`, so only parts of `P` read it
  // and pass slots of `P` to `attributes`.
  const value = attributes as PartAttributes
  return <Context value={value}>{children}</Context>
}

// A part's props as the function around it returns them. It gets a class
// name and a style resolved, so one given as a function of state reaches it
// as the string or the object, for every state.
function givenProps(
  given: PartAttributes,
  slot: string,
  props: Props
): Props {
  const call = (next: Props) => keepOwn(next, given(slot, next))
  const { class: classAttr, className, style } = props
  const byState = {
    class: isStateFunction(classAttr),
    className: isStateFunction(className),
    style: isStateFunction(style),
  }
  if (!byState.class && !byState.className && !byState.style) {
    return call(props)
  }
  const at = (state: object) =>
    call({
      ...props,
      ...(byState.class && {
        class: isStateFunction(classAttr) ? classAttr(state) : classAttr,
      }),
      ...(byState.className && {
        className: isStateFunction(className) ? className(state) : className,
      }),
      ...(byState.style && {
        style: isStateFunction(style) ? style(state) : style,
      }),
    })
  const result = call({
    ...props,
    ...(byState.class && { class: undefined }),
    ...(byState.className && { className: undefined }),
    ...(byState.style && { style: undefined }),
  })
  return {
    ...result,
    ...(byState.class && {
      class: (state: object) => at(state).class,
    }),
    ...(byState.className && {
      className: (state: object) => at(state).className,
    }),
    ...(byState.style && {
      style: (state: object) => at(state).style,
    }),
  }
}

startGiving({ context: contextOf, props: givenProps })

export { PartAttributesProvider }
