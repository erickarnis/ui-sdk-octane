/** @jsxImportSource octane */
// Ported from @ui-sdk/react's dialog-parts (Apache-2.0, 0.1.0-beta.26). The
// content's payload type parameter is left out, as in this adapter's parts.
import type { Primitive } from "@ui-sdk/core"
import type {
  AlertDialogController,
  dialog as dialogPrimitive,
  DialogBackdropState,
  DialogCloseProps,
  DialogCloseState,
  DialogContentProps,
  DialogContentState,
  DialogController,
  DialogOptions,
  DialogShortcutProps,
  DialogShortcutState,
  DialogTriggerProps,
  DialogTriggerState,
  DialogViewportProps,
  DialogViewportState,
} from "@ui-sdk/core/dialog"
import { createContext, useContext, type OctaneNode } from "octane"
import { HandleScope, useHandle, useNearest } from "../internal.js"
import {
  createParts,
  renderElement,
  usePart,
  usePrimitive,
  type PartProps,
  type PrimitiveHandle,
  type RenderProp,
} from "../primitive.js"
import { defined } from "./octane.js"
import {
  Connected,
  renderPopup,
  useControllerEntry,
  useOwnContainer,
  usePopupContainer,
  type PopupContainer,
} from "./popup.js"

type TriggerPartProps = Omit<
  PartProps<"button", DialogTriggerState>,
  "value" | "defaultValue" | "onChange"
> &
  Omit<DialogTriggerProps, "controller">
type ContentPartProps = PartProps<"div", DialogContentState> &
  DialogContentProps
type ClosePartProps = Omit<
  PartProps<"button", DialogCloseState>,
  "value" | "action"
> &
  DialogCloseProps
type ShortcutPartProps = PartProps<"span", DialogShortcutState> &
  DialogShortcutProps

// The trigger a Shortcut part sits in, which may be outside its dialog, and its shortcut.
const TriggerContext = createContext<{ shortcut?: string | undefined } | null>(
  null
)

const text = (state: DialogShortcutState) => state.text

type UseViewport = <State extends object>(
  popup: PrimitiveHandle<Primitive>,
  render?: RenderProp<State>
) => RenderProp<State> | undefined

// Dialog and AlertDialog render the same parts over their own primitive.
// `useViewport` renders the viewport around the content, for a dialog that can present as a sheet.
function dialogParts(
  primitive: typeof dialogPrimitive,
  name: string,
  useViewport: UseViewport = (_, render) => render
) {
  const parts = createParts(primitive, {
    title: "h2",
    description: "p",
    close: "button",
    trigger: "button",
  })
  // Where the popup renders. Set on the root or the content.
  const ContainerContext = createContext<PopupContainer>(undefined)
  // The dialog of the viewport the app placed, whose content renders inside as it is.
  const ViewportContext = createContext<unknown>(null)

  function Root({
    children,
    container,
    ...options
  }: DialogOptions & { children?: OctaneNode }) {
    const handle = usePrimitive(primitive, options)
    useControllerEntry(options.controller, handle)
    return (
      <HandleScope handle={handle}>
        <ContainerContext value={container}>{children}</ContainerContext>
      </HandleScope>
    )
  }

  function Trigger({
    controller,
    ...props
  }: TriggerPartProps & {
    controller?:
      | DialogController<unknown, unknown>
      | AlertDialogController<unknown, unknown>
      | undefined
  }) {
    const {
      disabled,
      focusableWhenDisabled,
      payload: _,
      shortcut,
      render,
      ...rest
    } = props
    // Until the dialog it names mounts, a trigger outside the dialog is a plain button.
    const unconnected = () =>
      renderElement(
        "button",
        {
          type: "button",
          disabled: disabled && !focusableWhenDisabled,
          "aria-disabled": (disabled && focusableWhenDisabled) || undefined,
          ...rest,
        },
        render,
        { open: false, disabled: !!disabled }
      )
    return (
      <TriggerContext value={{ shortcut }}>
        <Connected primitive={primitive} controller={controller} fallback={unconnected}>
          <parts.Trigger {...defined(props)} />
        </Connected>
      </TriggerContext>
    )
  }

  function Backdrop(props: PartProps<"div", DialogBackdropState>): OctaneNode {
    const target = usePopupContainer(useContext(ContainerContext))
    const element = usePart(primitive, "backdrop", {}, props)
    return element && renderPopup(element, target)
  }

  function Viewport({
    keepMounted,
    ...props
  }: PartProps<"div", DialogViewportState> & DialogViewportProps): OctaneNode {
    const handle = useHandle(primitive)
    const target = usePopupContainer(useContext(ContainerContext))
    const element = usePart(
      handle,
      "viewport",
      defined({ placed: true, keepMounted }),
      props
    )
    return (
      element && (
        <ViewportContext value={handle}>
          {renderPopup(element, target)}
        </ViewportContext>
      )
    )
  }

  function Content({
    initialFocus,
    finalFocus,
    keepMounted,
    inline,
    container,
    render,
    ...props
  }: ContentPartProps): OctaneNode {
    const handle = useHandle(primitive)
    const target = usePopupContainer(
      useOwnContainer(container, ContainerContext)
    )
    const withViewport = useViewport(handle, render)
    const placed = useContext(ViewportContext) === handle
    const element = usePart(
      handle,
      "content",
      defined({
        initialFocus,
        finalFocus,
        keepMounted,
        inline,
        // Core warns that it does nothing in a viewport.
        container: placed ? container : undefined,
      }),
      defined({
        ...props,
        render: placed ? render : withViewport,
      })
    )
    return (
      element && (inline || placed ? element : renderPopup(element, target))
    )
  }

  return {
    Root,
    Trigger,
    Backdrop,
    Viewport,
    Content,
    Title: parts.Title,
    Description: parts.Description,
    Close: parts.Close,
  }
}

function dialogShortcut(primitive: typeof dialogPrimitive, name: string) {
  function ShortcutPart({
    inherited,
    shortcut,
    children = text,
    ...props
  }: ShortcutPartProps & { inherited?: string | undefined }) {
    return usePart(
      primitive,
      "shortcut",
      defined({ shortcut: shortcut ?? inherited }),
      { ...props, children },
      "span"
    )
  }

  return function Shortcut(props: ShortcutPartProps): OctaneNode {
    const trigger = useContext(TriggerContext)
    if (useNearest(primitive))
      return <ShortcutPart {...props} inherited={trigger?.shortcut} />
    // Inside a trigger whose dialog hasn't mounted yet, there's no shortcut to show.
    if (trigger) return null
    throw new Error(`${name} parts must be used inside <${name}>.`)
  }
}

export {
  type ClosePartProps,
  type ContentPartProps,
  dialogParts,
  dialogShortcut,
  type ShortcutPartProps,
  type TriggerPartProps,
}
