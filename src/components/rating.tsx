/** @jsxImportSource octane */
// Ported from @ui-sdk/react's rating (Apache-2.0, 0.1.0-beta.26).
import {
  rating,
  ratingItemValues,
  type RatingItemState,
  type RatingOptions,
  type RatingState,
} from "@ui-sdk/core/rating"
import { createContext, useContext, type OctaneNode } from "octane"
import { usePart, usePrimitive, type PartProps } from "../primitive.js"
import {
  controlRender,
  FieldContext,
  useJoinField,
  withLabel,
} from "./field-context.js"
import { contentOf, defined } from "./octane.js"

const ItemContext = createContext<{ index: number; step: number } | null>(null)

/**
 * A score picked from a row of stars, a radio per star or half star, with a
 * preview while a pointer moves over them. Its children render once per star.
 */
function Rating({
  value,
  defaultValue,
  onValueChange,
  max = 5,
  step = 1,
  deselectable,
  disabled,
  readOnly,
  required,
  name,
  form,
  loop,
  previewOnHover,
  getValueLabel,
  controller,
  debug,
  render,
  children,
  ...props
}: RatingOptions &
  Omit<
    PartProps<"div", RatingState>,
    "defaultValue" | "onChange" | "onSelect" | "children"
  > & {
    children?: OctaneNode
  }): OctaneNode {
  const field = useJoinField(useContext(FieldContext))
  const control = usePrimitive(
    rating,
    defined({
      value,
      defaultValue,
      onValueChange,
      max,
      step,
      deselectable,
      disabled: disabled || field?.disabled,
      readOnly,
      required,
      name: name ?? field?.name,
      form,
      loop,
      previewOnHover,
      getValueLabel,
      controller,
      debug,
    })
  )
  // A context is its own provider in Octane.
  const stars = Array.from({ length: max }, (_, at) => (
    <ItemContext key={at} value={{ index: at + 1, step }}>
      {children ?? <RatingItem />}
    </ItemContext>
  ))
  return usePart(
    control,
    "root",
    {},
    defined({
      ...props,
      render: controlRender(field && withLabel(field, props), "div", render),
      children: stars,
    })
  )
}

function RatingRadio({ value }: { value: string }) {
  const radio = usePart(rating, "radio", { value }, {}, "button")
  const input = usePart(rating, "input", { value }, {}, "input")
  return (
    <>
      {radio}
      {input}
    </>
  )
}

/**
 * One star. Put its icon inside: the state says how full it is, and the
 * radios that pick its score sit over it.
 */
function RatingItem({
  children,
  ...props
}: PartProps<"span", RatingItemState>): OctaneNode {
  const item = useContext(ItemContext)
  if (!item) {
    throw new Error("RatingItem must be used inside <Rating>.")
  }
  const radios = ratingItemValues(item.index, item.step).map((score) => (
    <RatingRadio key={score} value={String(score)} />
  ))
  return usePart(
    rating,
    "item",
    { index: item.index },
    {
      ...props,
      children: (state: RatingItemState) => {
        // Read now: JSX reads its children only when Octane renders the element.
        const content = contentOf(children, state)
        return (
          <>
            {content}
            {radios}
          </>
        )
      },
    },
    "span"
  )
}

export { createRatingController } from "@ui-sdk/core/rating"
export type {
  RatingApi,
  RatingChangeOptions,
  RatingController,
  RatingItemProps,
  RatingItemState,
  RatingOptions,
  RatingPrimitive,
  RatingState,
  RatingValueChangeReason,
} from "@ui-sdk/core/rating"

export { Rating, RatingItem }
