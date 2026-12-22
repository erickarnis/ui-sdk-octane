/** @jsxImportSource octane */
// Ported from @ui-sdk/react's select (Apache-2.0, 0.1.0-beta.26). `Select`
// reads its children for a `SelectContent` and for its items' labels, so it
// is marked `descriptorChildren`: Octane then hands it the children written
// in a template as elements, not as a compiled block. The rest take theirs as
// a block, which they only render.
import {
  select as selectPrimitive,
  type ListData,
  type SelectArrowState,
  type SelectClearProps,
  type SelectClearState,
  type SelectContentProps,
  type SelectContentState,
  type SelectEmptyState,
  type SelectInputState,
  type SelectItemIconProps,
  type SelectItemIconState,
  type SelectItemIndicatorProps,
  type SelectItemIndicatorState,
  type SelectItemTextState,
  type SelectOptions,
  type SelectSelectAllState,
  type SelectStatusState,
  type SelectTriggerProps,
  type SelectTriggerState,
  type SelectValueProps,
  type SelectValueState,
} from "@ui-sdk/core/select"
// A namespace, as in `../primitive`: Octane's compiler never reuses a member
// call's result.
import * as core from "@ui-sdk/core/renderer"
import {
  createContext,
  descriptorChildren,
  useId,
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
  renderElement,
  usePart,
  usePrimitive,
  type PartProps,
} from "../primitive.js"
import type { Props } from "../render-element.js"
import {
  hasChild,
  learnLabels,
  notLabel,
  NotPlaced,
  Placed,
  usePlaceContent,
  usePlacedContent,
} from "./children.js"
import { controlRender, useFieldControl } from "./field-context.js"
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
  Connected,
  renderPopup,
  useControllerEntry,
  useOwnContainer,
  usePopupContainer,
  useSheetViewport,
  type PopupContainer,
} from "./popup.js"

const parts = createParts(selectPrimitive, {
  item: "div",
  group: "div",
  "group-label": "div",
  separator: "div",
  "scroll-up-arrow": "div",
  "scroll-down-arrow": "div",
})
sharesProps(selectPrimitive, "item")

const ContainerContext = createContext<PopupContainer>(undefined)

function useSelect() {
  return useHandle(selectPrimitive)
}

// Element props that mean something else on a select part.
type Clashing = "value" | "defaultValue" | "onChange" | "onSelect"

/**
 * The props of `Select`.
 */
type SelectProps<
  T = string,
  Multiple extends boolean | undefined = false,
> = SelectOptions<T, Multiple> & {
  children?: OctaneNode
}

/**
 * Picks one value, or several, from a list in a popup.
 * `T` is inferred from `value`, `defaultValue`, `items` or `onValueChange`, and
 * `multiple` makes the value a list.
 */
const Select = descriptorChildren(function Select<
  T = string,
  Multiple extends boolean | undefined = false,
>({ children, container, ...options }: SelectProps<T, Multiple>): OctaneNode {
  const field = useFieldControl()
  const select = usePrimitive(
    selectPrimitive,
    defined({
      ...options,
      name: options.name ?? field?.name,
      disabled: options.disabled || field?.disabled,
    })
  )
  useControllerEntry(options.controller, select)
  learnLabels(select.api.internal, children)
  // A data select renders its list, unless the app placed a SelectContent:
  // in the markup, or inside a component of its own.
  const found = hasChild(children, SelectContent)
  const [place, own] = usePlacedContent(!!options.items && !found)
  return (
    <HandleScope handle={select}>
      <ContainerContext value={container}>
        <Placed value={place}>{children}</Placed>
        {options.items && !found ? (
          <NotPlaced own={own}>
            <SelectContent />
          </NotPlaced>
        ) : null}
        <FormInputs handle={select} />
      </ContainerContext>
    </HandleScope>
  )
})

/**
 * A visible label for the select. Pressing it focuses the trigger, like a native select's label.
 */
function SelectLabel(props: PartProps<"div">): OctaneNode {
  return usePart(selectPrimitive, "label", {}, props)
}

type TriggerProps = Omit<PartProps<"button", SelectTriggerState>, Clashing> &
  SelectTriggerProps

/**
 * The button that opens the list: a combobox named by the label. Typing on it selects the item that matches.
 */
function SelectTrigger({
  disabled,
  controller,
  render,
  ...props
}: TriggerProps): OctaneNode {
  const field = useFieldControl(props)
  const unconnected = () =>
    renderElement(
      "button",
      { type: "button", disabled, ...props },
      controlRender(field, "button", render),
      {
        open: false,
        disabled: !!disabled,
        readOnly: false,
        required: false,
        placeholder: true,
      }
    )
  return (
    <Connected primitive={selectPrimitive} controller={controller} fallback={unconnected}>
      <TriggerPart {...defined({ field, disabled, render, ...props })} />
    </Connected>
  )
}

function TriggerPart({
  field,
  disabled,
  render,
  children = <SelectValue />,
  ...props
}: TriggerProps & { field: ReturnType<typeof useFieldControl> }): OctaneNode {
  // Without content, the trigger shows the value.
  const element = {
    ...props,
    children,
    render: controlRender(field, "button", render),
  }
  return usePart(
    selectPrimitive,
    "trigger",
    defined({
      disabled,
      named: !!field || props["aria-labelledby"] != null,
    }),
    element,
    "button"
  )
}

const unselected: SelectValueState = {
  value: null,
  label: "",
  labels: [],
  placeholder: true,
}

type ValueProps = Omit<PartProps<"span", SelectValueState>, Clashing> &
  SelectValueProps

/**
 * The selected item's label, or the placeholder. Renders it for you when it has no children.
 */
function SelectValue({
  placeholder,
  maxLabels,
  getMoreLabel,
  render,
  children,
  ...props
}: ValueProps): OctaneNode {
  // A trigger outside its select renders before the select it names has mounted.
  if (!useNearest(selectPrimitive)) {
    return renderElement(
      "span",
      {
        ...props,
        children: isContentFunction(children)
          ? null
          : (children ?? placeholder ?? null),
      },
      render,
      unselected
    )
  }
  return (
    <ValuePart
      part={defined({ placeholder, maxLabels, getMoreLabel })}
      render={render}
      props={props}
      children={children}
    />
  )
}

function ValuePart({
  part,
  render,
  props,
  children,
}: {
  part: SelectValueProps
  render?: ValueProps["render"]
  props: Props
  children?: Content<SelectValueState>
}): OctaneNode {
  const select = useSelect()
  const { placeholder } = part
  const content = (state: SelectValueState) =>
    children !== undefined
      ? contentOf(children, state)
      : state.placeholder
        ? (placeholder ?? select.state.placeholder ?? null)
        : state.label
  return usePart(
    select,
    "value",
    part,
    { ...props, children: content, render },
    "span"
  )
}

/**
 * The popup that holds the items, positioned against the trigger.
 */
function SelectContent({
  side,
  align,
  sideOffset,
  alignOffset,
  collisionPadding,
  arrowPadding,
  anchor,
  alignItemWithTrigger,
  initialFocus,
  finalFocus,
  keepMounted,
  container,
  render,
  children,
  ...props
}: PartProps<"div", SelectContentState, OctaneNode> &
  SelectContentProps): OctaneNode {
  usePlaceContent()
  const select = useSelect()
  const target = usePopupContainer(useOwnContainer(container, ContainerContext))
  const content = defined({
    side,
    align,
    sideOffset,
    alignOffset,
    collisionPadding,
    arrowPadding,
    anchor,
    alignItemWithTrigger,
    initialFocus,
    finalFocus,
    keepMounted,
  })
  // Reading the part's state subscribes, so items that arrive after the
  // select rendered still render. `select.state` doesn't subscribe.
  const body = (state: SelectContentState) => {
    if (children !== undefined) return contentOf(children, state)
    // Read now: JSX reads a property only when Octane renders the element.
    const { items } = state
    return items && select.state.items && <SelectItems items={items} />
  }
  const viewport = useSheetViewport(select, render)
  const element = usePart(select, "content", content, {
    ...props,
    children: body,
    render: viewport,
  })
  return element && renderPopup(element, target)
}

// From the part's state, so new items re-render the list. Without items it's empty.
const listItems = ({ items }: SelectContentState) => <SelectItems items={items} />

/**
 * The listbox, when the content holds more than items, like a `SelectInput`. Without children, it renders the select's `items` that match.
 */
function SelectList({
  children = listItems,
  ...props
}: PartProps<"div", SelectContentState, OctaneNode>): OctaneNode {
  const select = useSelect()
  select.instance.use(core.selectSearch)
  return usePart(select, "list", {}, { ...props, children })
}

/**
 * A search field inside `SelectContent` that filters the list while focus stays in it. Put the items in a `SelectList`. Name it with `aria-label`.
 */
function SelectInput(
  props: PartProps<"input", SelectInputState, OctaneNode>
): OctaneNode {
  const select = useSelect()
  select.instance.use(core.selectSearch)
  return usePart(select, "input", {}, props, "input")
}

/**
 * Shown while no item matches the search. Its message is announced when it appears.
 */
function SelectEmpty({
  children,
  ...props
}: PartProps<"div", SelectEmptyState, OctaneNode>): OctaneNode {
  const select = useSelect()
  select.instance.use(core.selectEmpty)
  const content = (state: SelectEmptyState) =>
    isContentFunction(children)
      ? children(state)
      : state.empty
        ? children
        : null
  return usePart(select, "empty", {}, { ...props, children: content })
}

/**
 * A polite live region for loading and result counts. Its content is yours, usually a function of its state.
 */
function SelectStatus(
  props: PartProps<"div", SelectStatusState, OctaneNode>
): OctaneNode {
  const select = useSelect()
  select.instance.use(core.selectStatus)
  return usePart(select, "status", {}, props)
}

/**
 * An option. Pressing it selects it, or toggles it with `multiple`.
 */
const SelectItem = parts.Item

/**
 * The item's text, with the part the search matched in `<mark>`. Without string content, it shows the item's label.
 */
function SelectItemText({
  children,
  ...props
}: PartProps<"span", SelectItemTextState, OctaneNode>): OctaneNode {
  const select = useSelect()
  select.instance.use(core.selectItemText)
  const item = useAround(selectPrimitive, "item")
  if (!item)
    throw new Error("<SelectItemText> must be used inside <SelectItem>.")
  const id = String(item.value)
  const label = typeof item.label === "string" ? item.label : id
  const part = { id, text: textToMark(children, label) }
  const content = isContentFunction(children)
    ? children
    : (state: SelectItemTextState) => markSegments(state.segments)
  return usePart(
    select,
    "item-text",
    part,
    { ...props, children: content },
    "span"
  )
}

/**
 * An option that selects every item that matches, with `multiple`: in its group inside a `SelectGroup`, or in the whole list.
 */
function SelectSelectAll({
  render,
  ...props
}: PartProps<"div", SelectSelectAllState, OctaneNode>): OctaneNode {
  const select = useSelect()
  select.instance.use(core.selectSelectAll)
  const group = useAround(selectPrimitive, "group")?.id
  const part = {
    id: core.selectAllKey(typeof group === "string" ? group : undefined),
  }
  return usePart(select, "select-all", part, { ...props, render }, "div")
}

/**
 * The check inside a selected item. Rendered while it's selected, or always with `keepMounted`.
 */
const SelectItemIndicator = /* @__PURE__ */ notLabel(
  function SelectItemIndicator({
    keepMounted,
    ...props
  }: PartProps<"span", SelectItemIndicatorState, OctaneNode> &
    SelectItemIndicatorProps): OctaneNode {
    const select = useSelect()
    select.instance.use(core.selectItemIndicator)
    const item = useAround(selectPrimitive, "item")
    if (!item)
      throw new Error(
        "<SelectItemIndicator> must be used inside <SelectItem>."
      )
    const id = useId()
    const value = item.value
    return usePart(
      select,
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
 * An icon inside an item. `SelectValueIcon` shows the selected item's in the trigger. Screen
 * readers, typeahead and filtering skip it, and `mirror` flips it in right-to-left text.
 */
const SelectItemIcon = /* @__PURE__ */ notLabel(function SelectItemIcon({
  mirror,
  render,
  ...props
}: PartProps<"span", SelectItemIconState, OctaneNode> &
  SelectItemIconProps): OctaneNode {
  const select = useSelect()
  select.instance.use(core.selectItemIcons)
  const item = useAround(selectPrimitive, "item")?.value
  const part = defined({
    id: useId(),
    mirror,
    item: typeof item === "string" ? item : undefined,
  })
  return usePart(select, "item-icon", part, { ...props, render }, "span")
})

type ValueIconProps = Omit<PartProps<"span">, "children">

/**
 * The selected item's icon, copied from its `SelectItemIcon`, like before the value in the
 * trigger. Rendered while one item is selected and it has an icon.
 */
function SelectValueIcon(props: ValueIconProps): OctaneNode {
  // A trigger outside its select renders before the select it names has mounted.
  return useNearest(selectPrimitive) ? <SelectValueIconPart {...props} /> : null
}

function SelectValueIconPart(props: ValueIconProps): OctaneNode {
  const select = useSelect()
  select.instance.use(core.selectItemIcons)
  // Its content is a copy of the selected item's icon, which the core writes.
  return usePart(select, "value-icon", {}, props, "span")
}

/**
 * A group of items, named by its `SelectGroupLabel`, and hidden while none of its items shows.
 */
const SelectGroup = parts.Group

/**
 * The group's heading, which names the group.
 */
const SelectGroupLabel = parts.GroupLabel

/**
 * A line between items or groups, hidden from screen readers.
 */
const SelectSeparator = parts.Separator

/**
 * A button that selects nothing. Shown while something is selected, or always with `keepMounted`.
 */
function SelectClear({
  keepMounted,
  ...props
}: PartProps<"button", SelectClearState, OctaneNode> &
  SelectClearProps): OctaneNode {
  const select = useSelect()
  select.instance.use(core.selectClear)
  return usePart(select, "clear", defined({ keepMounted }), props, "button")
}

/**
 * An arrow on the popup's edge that points at the trigger.
 */
function SelectArrow(
  props: PartProps<"div", SelectArrowState, OctaneNode>
): OctaneNode {
  const select = useSelect()
  select.instance.use(core.selectArrow)
  return usePart(select, "arrow", {}, props)
}

/**
 * Scrolls the list up while the pointer rests on it. Hidden while the list is at its top.
 */
const SelectScrollUpArrow = parts.ScrollUpArrow

/**
 * Scrolls the list down while the pointer rests on it. Hidden while the list is at its bottom.
 */
const SelectScrollDownArrow = parts.ScrollDownArrow

/**
 * Renders data items. Used by data selects, and available for custom layouts.
 */
function SelectItems({ items }: { items: ListData<unknown> }): OctaneNode {
  const select = useSelect()
  return <ListItems items={items} parts={listParts} keyOf={select.api.internal.keyOf} />
}

const listParts: ListParts = {
  Item: SelectItem,
  Group: SelectGroup,
  GroupLabel: SelectGroupLabel,
  Separator: SelectSeparator,
}

export { createSelectController } from "@ui-sdk/core/select"
// Core's `SelectValue` type ends in `Data` here, since the component has its name.
export type {
  ListAnnouncement,
  ListData,
  ListFilter,
  ListGroup,
  ListHighlightDetails,
  ListItem,
  ListSeparator,
  MatchSegment,
  SelectApi,
  SelectArrowState,
  SelectChangeOptions,
  SelectClearProps,
  SelectClearState,
  SelectContentProps,
  SelectContentState,
  SelectController,
  SelectDismissReason,
  SelectEmptyState,
  SelectFinalFocus,
  SelectInitialFocus,
  SelectInputState,
  SelectItemIconProps,
  SelectItemIconState,
  SelectItemIndicatorProps,
  SelectItemIndicatorState,
  SelectItemProps,
  SelectItemState,
  SelectItemTextState,
  SelectOpenChangeReason,
  SelectOptions,
  SelectPrimitive,
  SelectQueryChangeReason,
  SelectSelectAllState,
  SelectSharedOptions,
  SelectStatusState,
  SelectTriggerProps,
  SelectTriggerState,
  SelectValue as SelectValueData,
  SelectValueChangeReason,
  SelectValueProps,
  SelectValueState,
} from "@ui-sdk/core/select"

export {
  Select,
  SelectArrow,
  SelectClear,
  SelectContent,
  SelectEmpty,
  SelectGroup,
  SelectGroupLabel,
  SelectInput,
  SelectItem,
  SelectItemIcon,
  SelectItemIndicator,
  SelectItems,
  SelectItemText,
  SelectLabel,
  SelectList,
  type SelectProps,
  SelectScrollDownArrow,
  SelectScrollUpArrow,
  SelectSelectAll,
  SelectSeparator,
  SelectStatus,
  SelectTrigger,
  SelectValue,
  SelectValueIcon,
}
