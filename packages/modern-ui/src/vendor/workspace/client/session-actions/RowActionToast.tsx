// Derived from deepseek-ai/deepseek-harness (MIT); see package LICENSE.
/** The existing overlay dispatches the latest Workspace notice to its keyed presentation. */
import type { RowToastProps } from '../contract/slots.ts'
import type {} from '../contract/toast.ts'

/**
 * Dispatch the current notice without interpreting its business payload.
 * @param props - Current notice, dismissal, and the declared keyed renderer.
 * @returns The selected notice presentation, or nothing.
 */
export function RowActionToast({ useToast, dismissToast, toastSlot, renderSlot }: RowToastProps) {
  const notice = useToast(current => current)
  if (notice === null) return null
  return renderSlot(toastSlot, { ...notice, dismissToast: () => dismissToast(notice.seq) }, { entryKey: notice.kind })
}
