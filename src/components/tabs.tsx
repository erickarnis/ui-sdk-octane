/** @jsxImportSource octane */
// Ported from @ui-sdk/react's tabs (Apache-2.0, 0.1.0-beta.26): the same parts
// under the same names, made by this adapter's createParts.
import * as core from "@ui-sdk/core/renderer"
import {
  tabs,
  type TabsIndicatorProps,
  type TabsIndicatorState,
  type TabsTabIconProps,
  type TabsTabIconState,
} from "@ui-sdk/core/tabs"
import { useId, type OctaneNode } from "octane"
import { useHandle } from "../internal.js"
import { createParts, usePart, type PartProps } from "../primitive.js"
import { defined } from "./octane.js"

const parts = createParts(tabs, {
  root: "div",
  list: "div",
  tab: "button",
  panel: "div",
})

/**
 * Layered sections of content, one shown at a time.
 */
const Tabs = parts.Root

/**
 * The row of tabs, a tablist with one tab stop and arrow keys between its tabs.
 */
const TabsList = parts.List

/**
 * A tab. Selecting it shows the panel with the same `value`.
 */
const TabsTab = parts.Tab

/**
 * An icon inside a tab. A tab with only an icon needs an `aria-label`. Screen readers skip it, and
 * `mirror` flips it in right-to-left text.
 */
function TabsTabIcon({
  mirror,
  ...rest
}: PartProps<"span", TabsTabIconState> & TabsTabIconProps): OctaneNode {
  const owner = useHandle(tabs)
  owner.instance.use(core.tabsItemIcons)
  const id = useId()
  return usePart(owner, "tab-icon", defined({ id, mirror }), rest, "span")
}

/**
 * Marks the selected tab. Its box comes from the `--active-tab-*` variables, measured from the tab list.
 */
function TabsIndicator({
  followHover,
  ...rest
}: PartProps<"span", TabsIndicatorState> & TabsIndicatorProps): OctaneNode {
  const owner = useHandle(tabs)
  owner.instance.use(core.tabsIndicator)
  return usePart(owner, "indicator", defined({ followHover }), rest, "span")
}

/**
 * The content of the tab with the same `value`, shown while that tab is selected.
 */
const TabsPanel = parts.Panel

export { createTabsController } from "@ui-sdk/core/tabs"
export type {
  TabsApi,
  TabsChangeOptions,
  TabsController,
  TabsDirection,
  TabsIndicatorProps,
  TabsIndicatorState,
  TabsListState,
  TabsOptions,
  TabsOrientation,
  TabsPanelProps,
  TabsPanelState,
  TabsPrimitive,
  TabsState,
  TabsTabIconProps,
  TabsTabIconState,
  TabsTabProps,
  TabsTabState,
  TabsValueChangeReason,
} from "@ui-sdk/core/tabs"

export { Tabs, TabsIndicator, TabsList, TabsPanel, TabsTab, TabsTabIcon }
