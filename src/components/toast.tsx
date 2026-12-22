// Ported from @ui-sdk/react's toast (Apache-2.0, 0.1.0-beta.26). Toasts. The
// region and its parts live in `toast-parts.ts`, which the overlay host
// shares. Core's `Toast` and `ToastAction` types end in `Data` here, since
// the components have their names.
export type {
  Toast as ToastData,
  ToastAction as ToastActionData,
  ToastActionDetails,
  ToastActionProps,
  ToastButtonState,
  ToastCancel,
  ToastCloseProps,
  ToastDismissDetails,
  ToastDismissReason,
  Toaster,
  ToastItem,
  ToastOptions,
  ToastPauseReason,
  ToastProgressState,
  ToastRegionOptions,
  ToastRegionPrimitive,
  ToastRegionState,
  ToastState,
  ToastType,
} from "@ui-sdk/core/toast"

export {
  createToaster,
  toast,
  Toast,
  ToastAction,
  ToastClose,
  ToastDescription,
  ToastProgress,
  ToastRegion,
  type ToastRegionProps,
  ToastTitle,
} from "./toast-parts.js"
