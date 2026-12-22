/** @jsxImportSource octane */
// Ported from @ui-sdk/react's combobox (Apache-2.0, 0.1.0-beta.26).
// `Combobox` reads its children for a `ComboboxContent` and for its items'
// labels, so it is marked `descriptorChildren`: Octane then hands it the
// children written in a template as elements, not as a compiled block. The
// rest take theirs as a block, which they only render.
import {
  combobox as comboboxPrimitive,
  type ComboboxArrowState,
  type ComboboxChipProps,
  type ComboboxChipState,
  type ComboboxChipsOverflowState,
  type ComboboxClearProps,
  type ComboboxClearState,
  type ComboboxContentProps,
  type ComboboxContentState,
  type ComboboxCreateProps,
  type ComboboxCreateState,
  type ComboboxEmptyState,
  type ComboboxInputState,
  type ComboboxItemIconProps,
  type ComboboxItemIconState,
  type ComboboxItemIndicatorProps,
  type ComboboxItemIndicatorState,
  type ComboboxItemTextState,
  type ComboboxOptions,
  type ComboboxSelectAllState,
  type ComboboxStatusState,
  type ComboboxTriggerState,
  type ComboboxValueProps,
  type ComboboxValueState,
  type ListData,
} from "@ui-sdk/core/combobox"
// A namespace, as in `../primitive`: Octane's compiler never reuses a member
// call's result.
import * as core from "@ui-sdk/core/renderer"
import {
  createContext,
  descriptorChildren,
  useContext,
  useId,
  useMemo,
  useState,
  type OctaneNode,
} from "octane"
import {
  HandleScope,
  sharesProps,
  useAround,
  useHandle,
  useNearest,
} from "../internal.js"
import {
  createParts,
  usePart,
  usePrimitive,
  type PartProps,
} from "../primitive.js"
import {
  hasChild,
  learnLabels,
  notLabel,
  NotPlaced,
  Placed,
  usePlaceContent,
  usePlacedContent,
} from "./children.js"
import {
  controlRender,
  FieldContext,
  useFieldControl,
} from "./field-context.js"
import { FormInputs } from "./form-inputs.js"
import { ListItems, type ListParts } from "./list-items.js"
import { markSegments, textToMark } from "./list-text.js"
import {
  contentOf,
  defined,
  isContentFunction,
  type Content,
} from "./octane.js"
import {
  inSheetHeader,
  renderPopup,
  SheetHeaderContext,
  useControllerEntry,
  useOwnContainer,
  usePopupContainer,
  useSheetHeader,
  useSheetViewport,
  type PopupContainer,
} from "./popup.js"

const parts = createParts(comboboxPrimitive, {
  item: "div",
  group: "div",
  "group-label": "div",
  separator: "div",
})
sharesProps(comboboxPrimitive, "item")

const ContainerContext = createContext<PopupContainer>(undefined)
const ChipContext = createContext<{ value: unknown } | null>(null)

function useCombobox() {
  return useHandle(comboboxPrimitive)
}

type Clashing = "value" | "defaultValue" | "onChange" | "onSelect"

/**
 * The props of `Combobox`.
 */
type ComboboxProps<
  T = string,
  Multiple extends boolean | undefined = false,
> = ComboboxOptions<T, Multiple> & {
  children?: OctaneNode
}

/**
 * A text input that filters a list as you type.
 * `T` is inferred from `value`, `defaultValue`, `items` or `onValueChange`, and
 * `multiple` makes the value a list.
 */
const Combobox = descriptorChildren(function Combobox<
  T = string,
  Multiple extends boolean | undefined = false,
>({ children, container, ...options }: ComboboxProps<T, Multiple>): OctaneNode {
  const field = useFieldControl()
  const combobox = usePrimitive(
    comboboxPrimitive,
    defined({
      ...options,
      name: options.name ?? field?.name,
      disabled: options.disabled || field?.disabled,
    })
  )
  useControllerEntry(options.controller, combobox)
  learnLabels(combobox.api.internal, children)
  const [headerElement, setHeader] = useState<HTMLElement | null>(null)
  const header = useMemo(() => [headerElement, setHeader] as const)
  // A data combobox renders its list, unless the app placed a ComboboxContent
  // or a ComboboxList: in the markup, or inside a component of its own.
  const found =
    hasChild(children, ComboboxContent) || hasChild(children, ComboboxList)
  const [place, own] = usePlacedContent(!!options.items && !found)
  return (
    <HandleScope handle={combobox}>
      <ContainerContext value={container}>
        <SheetHeaderContext value={header}>
          <Placed value={place}>{children}</Placed>
          {options.items && !found ? (
            <NotPlaced own={own}>
              <ComboboxContent />
            </NotPlaced>
          ) : null}
          <FormInputs handle={combobox} />
        </SheetHeaderContext>
      </ContainerContext>
    </HandleScope>
  )
})

/**
 * A visible label for the input.
 */
function ComboboxLabel(props: PartProps<"label">): OctaneNode {
  return usePart(comboboxPrimitive, "label", {}, props, "label")
}

/**
 * The text input that filters the list and holds the chosen item's label.
 */
function ComboboxInput({
  render,
  ...props
}: Omit<
  PartProps<"input", ComboboxInputState>,
  "value" | "defaultValue" | "children" | "readOnly"
>): OctaneNode {
  const [header] = useContext(SheetHeaderContext)
  const element = {
    ...props,
    render: controlRender(useFieldControl(props), "input", render),
  }
  // While the popup presents as a sheet, the input renders in its header.
  const input = usePart(comboboxPrimitive, "input", {}, element, "input")
  return input && inSheetHeader(input, header)
}

/**
 * A button that opens and closes the list, out of the tab order.
 */
function ComboboxTrigger(
  props: PartProps<"button", ComboboxTriggerState>
): OctaneNode {
  const combobox = useCombobox()
  combobox.instance.use(core.comboboxTrigger)
  return usePart(combobox, "trigger", {}, props, "button")
}

/**
 * The popup that holds the list, positioned against the input.
 */
function ComboboxContent({
  side,
  align,
  sideOffset,
  alignOffset,
  collisionPadding,
  arrowPadding,
  anchor,
  keepMounted,
  container,
  render,
  children,
  ...props
}: PartProps<"div", ComboboxContentState, OctaneNode> &
  ComboboxContentProps): OctaneNode {
  usePlaceContent()
  const combobox = useCombobox()
  const target = usePopupContainer(useOwnContainer(container, ContainerContext))
  const content = defined({
    side,
    align,
    sideOffset,
    alignOffset,
    collisionPadding,
    arrowPadding,
    anchor,
    keepMounted,
  })
  const header = useSheetHeader(combobox)
  const viewport = useSheetViewport(combobox, render)
  // Reading the part's state subscribes, so items that arrive after the
  // combobox rendered still render the list. `combobox.state` doesn't subscribe.
  const body = (state: ComboboxContentState) => {
    // Read now: JSX reads a property only when Octane renders the element.
    const headerElement = header()
    const list =
      children !== undefined
        ? contentOf(children, state)
        : state.items && combobox.state.items && <ComboboxList />
    return (
      <>
        {headerElement}
        {list}
      </>
    )
  }
  const element = usePart(combobox, "content", content, {
    ...props,
    children: body,
    render: viewport,
  })
  // A field around the combobox doesn't reach into its popup: an input there searches the list.
  return (
    element && (
      <FieldContext value={null}>{renderPopup(element, target)}</FieldContext>
    )
  )
}

/**
 * The listbox. Without children, it renders the combobox's `items`, filtered.
 */
function ComboboxList({
  children = listItems,
  ...props
}: PartProps<"div", ComboboxContentState, OctaneNode>): OctaneNode {
  usePlaceContent()
  return usePart(comboboxPrimitive, "list", {}, { ...props, children })
}

// From the part's state, so new items re-render the list. Without items it's empty.
const listItems = ({ items }: ComboboxContentState) => (
  <ComboboxItems items={items} />
)

/**
 * An option. Pressing it selects it, or toggles it with `multiple`.
 */
const ComboboxItem = parts.Item

/**
 * The item's text, with the part the input's text matched in `<mark>`. Without string content, it shows the item's label.
 */
function ComboboxItemText({
  children,
  ...props
}: PartProps<"span", ComboboxItemTextState, OctaneNode>): OctaneNode {
  const combobox = useCombobox()
  combobox.instance.use(core.comboboxItemText)
  const item = useAround(comboboxPrimitive, "item")
  if (!item)
    throw new Error("<ComboboxItemText> must be used inside <ComboboxItem>.")
  const id = String(item.value)
  const label = typeof item.label === "string" ? item.label : id
  const part = { id, text: textToMark(children, label) }
  const content = isContentFunction(children)
    ? children
    : (state: ComboboxItemTextState) => markSegments(state.segments)
  return usePart(
    combobox,
    "item-text",
    part,
    { ...props, children: content },
    "span"
  )
}

/**
 * An option that selects every item that matches, with `multiple`: in its group inside a `ComboboxGroup`, or in the whole list.
 */
function ComboboxSelectAll({
  render,
  ...props
}: PartProps<"div", ComboboxSelectAllState, OctaneNode>): OctaneNode {
  const combobox = useCombobox()
  combobox.instance.use(core.comboboxSelectAll)
  const group = useAround(comboboxPrimitive, "group")?.id
  const part = {
    id: core.selectAllKey(typeof group === "string" ? group : undefined),
  }
  return usePart(combobox, "select-all", part, { ...props, render }, "div")
}

/**
 * The check inside a selected item. Rendered while it's selected, or always with `keepMounted`.
 */
const ComboboxItemIndicator = /* @__PURE__ */ notLabel(
  function ComboboxItemIndicator({
    keepMounted,
    ...props
  }: PartProps<"span", ComboboxItemIndicatorState, OctaneNode> &
    ComboboxItemIndicatorProps): OctaneNode {
    const combobox = useCombobox()
    combobox.instance.use(core.comboboxItemIndicator)
    const item = useAround(comboboxPrimitive, "item")
    if (!item)
      throw new Error(
        "<ComboboxItemIndicator> must be used inside <ComboboxItem>."
      )
    const id = useId()
    const value = item.value
    return usePart(
      combobox,
      "item-indicator",
      defined({
        id,
        item: typeof value === "string" ? value : undefined,
        keepMounted,
      }),
      props,
      "span"
    )
  }
)

/**
 * An icon inside an item. `ComboboxValueIcon` shows the selected item's next to the input. Screen
 * readers, typeahead and filtering skip it, and `mirror` flips it in right-to-left text.
 */
const ComboboxItemIcon = /* @__PURE__ */ notLabel(function ComboboxItemIcon({
  mirror,
  render,
  ...props
}: PartProps<"span", ComboboxItemIconState, OctaneNode> &
  ComboboxItemIconProps): OctaneNode {
  const combobox = useCombobox()
  combobox.instance.use(core.comboboxItemIcons)
  const item = useAround(comboboxPrimitive, "item")?.value
  const part = defined({
    id: useId(),
    mirror,
    item: typeof item === "string" ? item : undefined,
  })
  return usePart(combobox, "item-icon", part, { ...props, render }, "span")
})

type ValueIconProps = Omit<PartProps<"span">, "children">

/**
 * The selected item's icon, copied from its `ComboboxItemIcon`, like next to the input. Rendered
 * while one item is selected and it has an icon.
 */
function ComboboxValueIcon(props: ValueIconProps): OctaneNode {
  return useNearest(comboboxPrimitive) ? <ComboboxValueIconPart {...props} /> : null
}

function ComboboxValueIconPart(props: ValueIconProps): OctaneNode {
  const combobox = useCombobox()
  combobox.instance.use(core.comboboxItemIcons)
  // Its content is a copy of the selected item's icon, which the core writes.
  return usePart(combobox, "value-icon", {}, props, "span")
}

/**
 * A group of items, named by its `ComboboxGroupLabel`, and hidden while none of its items shows.
 */
const ComboboxGroup = parts.Group

/**
 * The group's heading, which names the group.
 */
const ComboboxGroupLabel = parts.GroupLabel

/**
 * A line between items or groups, hidden from screen readers.
 */
const ComboboxSeparator = parts.Separator

const create = (state: ComboboxCreateState) => `Create “${state.query}”`

/**
 * An option that creates an item from the input's text. Shown while the text matches no item's label exactly.
 */
function ComboboxCreate({
  onCreate,
  minLength,
  children = create,
  ...props
}: Omit<PartProps<"div", ComboboxCreateState, OctaneNode>, Clashing> &
  ComboboxCreateProps): OctaneNode {
  const combobox = useCombobox()
  combobox.instance.use(core.comboboxCreate)
  return usePart(combobox, "create", defined({ onCreate, minLength }), {
    ...props,
    children,
  })
}

/**
 * Shown while no item matches. Its message is announced when it appears.
 */
function ComboboxEmpty({
  children,
  ...props
}: PartProps<"div", ComboboxEmptyState, OctaneNode>): OctaneNode {
  const combobox = useCombobox()
  combobox.instance.use(core.comboboxEmpty)
  const content = (state: ComboboxEmptyState) =>
    isContentFunction(children)
      ? children(state)
      : state.empty
        ? children
        : null
  return usePart(combobox, "empty", {}, { ...props, children: content })
}

/**
 * A polite live region for loading and result counts. Its content is yours, usually a function of its state.
 */
function ComboboxStatus(
  props: PartProps<"div", ComboboxStatusState, OctaneNode>
): OctaneNode {
  const combobox = useCombobox()
  combobox.instance.use(core.comboboxStatus)
  return usePart(combobox, "status", {}, props)
}

/**
 * A button that empties the input and selects nothing. Shown while there's something to clear.
 */
function ComboboxClear({
  keepMounted,
  ...props
}: PartProps<"button", ComboboxClearState, OctaneNode> &
  ComboboxClearProps): OctaneNode {
  const combobox = useCombobox()
  combobox.instance.use(core.comboboxClear)
  return usePart(combobox, "clear", defined({ keepMounted }), props, "button")
}

/**
 * The selected value, as a function of its state, like one chip per value. Without children, the labels joined with commas, or "France, Chile and 2 more" with `maxLabels`. Renders no element of its own.
 */
function ComboboxValue({
  maxLabels,
  getMoreLabel,
  children,
}: ComboboxValueProps & {
  children?: Content<ComboboxValueState>
}): OctaneNode {
  const combobox = useCombobox()
  combobox.instance.use(core.comboboxValue)
  // Its state, without an element.
  const value = (_props: unknown, state: ComboboxValueState) => {
    // Read now: JSX reads a property only when Octane renders the element.
    const shown =
      children !== undefined ? contentOf(children, state) : state.label
    return <>{shown}</>
  }
  return usePart(
    combobox,
    "value",
    defined({ maxLabels, getMoreLabel }),
    { render: value }
  )
}

const more = (state: ComboboxChipsOverflowState) => `+${state.count} more`

/**
 * How many chips don't fit on the chips' line, once some collapse. Rendering it inside `ComboboxChips` turns collapsing on. Without children, "+2 more".
 */
function ComboboxChipsOverflow({
  children = more,
  ...props
}: PartProps<"span", ComboboxChipsOverflowState, OctaneNode>): OctaneNode {
  const combobox = useCombobox()
  combobox.instance.use(core.comboboxChips)
  return usePart(combobox, "chips-overflow", {}, { ...props, children }, "span")
}

/**
 * The selected values as chips, around the input.
 */
function ComboboxChips({
  render,
  ...props
}: PartProps<"div", {}, OctaneNode>): OctaneNode {
  const combobox = useCombobox()
  combobox.instance.use(core.comboboxChips)
  return usePart(combobox, "chips", {}, { ...props, render }, "div")
}

const label = (state: ComboboxChipState) => state.label

/**
 * One selected value. Without children, it shows the value's label.
 */
function ComboboxChip<T = string>({
  value,
  children = label,
  ...props
}: Omit<PartProps<"div", ComboboxChipState, OctaneNode>, Clashing> &
  ComboboxChipProps<T>): OctaneNode {
  const combobox = useCombobox()
  combobox.instance.use(core.comboboxChips)
  const part = { id: combobox.api.internal.keyOf(value), value }
  const chip = useMemo(() => ({ value }))
  // A hook, so called here: Octane builds JSX children when it renders them.
  const element = usePart(combobox, "chip", part, { ...props, children })
  return <ChipContext value={chip}>{element}</ChipContext>
}

/**
 * A button inside a chip that removes its value. Name it with `aria-label`.
 */
function ComboboxChipRemove({
  render,
  ...props
}: PartProps<"button", ComboboxClearState, OctaneNode>): OctaneNode {
  const combobox = useCombobox()
  combobox.instance.use(core.comboboxChips)
  const chip = useContext(ChipContext)
  if (!chip)
    throw new Error("<ComboboxChipRemove> must be used inside <ComboboxChip>.")
  const part = {
    id: combobox.api.internal.keyOf(chip.value),
    value: chip.value,
  }
  return usePart(combobox, "chip-remove", part, { ...props, render }, "button")
}

/**
 * An arrow on the popup's edge that points at the input.
 */
function ComboboxArrow(
  props: PartProps<"div", ComboboxArrowState, OctaneNode>
): OctaneNode {
  const combobox = useCombobox()
  combobox.instance.use(core.comboboxArrow)
  return usePart(combobox, "arrow", {}, props)
}

/**
 * Renders data items. Used by data comboboxes, and available for custom layouts.
 */
function ComboboxItems({ items }: { items: ListData<unknown> }): OctaneNode {
  const combobox = useCombobox()
  return <ListItems items={items} parts={listParts} keyOf={combobox.api.internal.keyOf} />
}

const listParts: ListParts = {
  Item: ComboboxItem,
  Group: ComboboxGroup,
  GroupLabel: ComboboxGroupLabel,
  Separator: ComboboxSeparator,
}

export { createComboboxController } from "@ui-sdk/core/combobox"
// Core's `ComboboxValue` type ends in `Data` here, since the component has its name.
export type {
  ComboboxApi,
  ComboboxArrowState,
  ComboboxChangeOptions,
  ComboboxChipProps,
  ComboboxChipState,
  ComboboxChipsOverflowState,
  ComboboxClearProps,
  ComboboxClearState,
  ComboboxContentProps,
  ComboboxContentState,
  ComboboxController,
  ComboboxCreateProps,
  ComboboxCreateState,
  ComboboxDismissReason,
  ComboboxEmptyState,
  ComboboxInputState,
  ComboboxItemIconProps,
  ComboboxItemIconState,
  ComboboxItemIndicatorProps,
  ComboboxItemIndicatorState,
  ComboboxItemProps,
  ComboboxItemState,
  ComboboxItemTextState,
  ComboboxOpenChangeReason,
  ComboboxOptions,
  ComboboxPrimitive,
  ComboboxQueryChangeReason,
  ComboboxSelectAllState,
  ComboboxSharedOptions,
  ComboboxStatusState,
  ComboboxTriggerState,
  ComboboxValue as ComboboxValueData,
  ComboboxValueChangeReason,
  ComboboxValueProps,
  ComboboxValueState,
  ListAnnouncement,
  ListData,
  ListFilter,
  ListGroup,
  ListHighlightDetails,
  ListItem,
  ListSeparator,
  MatchSegment,
} from "@ui-sdk/core/combobox"

export {
  Combobox,
  ComboboxArrow,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxChips,
  ComboboxChipsOverflow,
  ComboboxClear,
  ComboboxContent,
  ComboboxCreate,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIcon,
  ComboboxItemIndicator,
  ComboboxItems,
  ComboboxItemText,
  ComboboxLabel,
  ComboboxList,
  type ComboboxProps,
  ComboboxSelectAll,
  ComboboxSeparator,
  ComboboxStatus,
  ComboboxTrigger,
  ComboboxValue,
  ComboboxValueIcon,
}
