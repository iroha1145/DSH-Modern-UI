// Derived from deepseek-ai/deepseek-harness (MIT); see package LICENSE.
/** Keyed Workspace notices and the shared Toast Factory's display data. */
import type {
  InjectFace, PropsLocale, PropsRenderFactories, PropsRuntime, PropsStore,
} from '@deepseek-ai/dsh-client-ui-slots'
import type { RowToastInjected, RowToastState, WorkspaceViewStoreHandle } from './slots.ts'

/** Business key of one existing Workspace notice. */
export type ToastKind = RowToastState['kind']
/** Notice payload selected by the keyed registration. */
export type ToastNotice<K extends ToastKind> = Extract<RowToastState, { kind: K }>
/** Plain display fields consumed by the shared Factory. */
export interface ToastDisplay {
  text: string
  tone: 'plain' | 'warning' | 'success'
  holdMs?: number
  actions?: readonly { label: string; prefix?: string; onClick: () => void }[]
}
/** Per-display identity and dismissal; neither changes when localized content updates. */
export interface ToastOccurrence extends ToastDisplay {
  seq: number
  onDone: () => void
}
/** Pure localized display mapping owned by a keyed notice registration. */
export interface ToastDisplayInjected<K extends ToastKind> {
  contentFactory: `${RowToastInjected['toastSlot']}.content`
  display: (notice: PropsRuntime<'modern.workspace.toast', K>, t: PropsLocale<'modern-workspace'>['t'], dismiss: () => void) => ToastDisplay
}
/** Shared adapter props; each registration narrows its notice payload. */
export type ToastEntryProps<P extends WorkspaceToastOwnerProps & { seq: number }> =
  P & PropsLocale<'modern-workspace'> & PropsRenderFactories & InjectFace<{
    contentFactory: `${RowToastInjected['toastSlot']}.content`
    display: (notice: P, t: PropsLocale<'modern-workspace'>['t'], dismiss: () => void) => ToastDisplay
  }>
/** Archive adapters additionally read the existing viewing store. */
export type ArchiveToastKind = 'archived' | 'stoppedAndArchived' | 'workspaceSessionsArchived'
export interface ArchiveToastInjected extends ToastDisplayInjected<ArchiveToastKind> {
  filterAction: (notice: ToastNotice<ArchiveToastKind>, t: PropsLocale<'modern-workspace'>['t'], dismiss: () => void) => NonNullable<ToastDisplay['actions']>[number]
}
/** Archive adapter props with its injected action and viewing-state seats. */
export type ArchiveToastEntryProps =
  PropsRuntime<'modern.workspace.toast', ArchiveToastKind> & PropsLocale<'modern-workspace'> & PropsRenderFactories
  & PropsStore<WorkspaceViewStoreHandle> & InjectFace<ArchiveToastInjected>

/** Both Factory names consume the same occurrence, without any local slots. */
export type WorkspaceToastProps = ToastOccurrence

/** Owner operations available to every keyed Workspace notice. */
export interface WorkspaceToastOwnerProps {
  /** Dismiss the displayed notice. */
  dismissToast: () => void
}

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface SlotMap {
    'workspace.toast': SlotMap['modern.workspace.toast']
    /** Workspace notices selected by their existing business discriminator. */
    'modern.workspace.toast': {
      kind: 'keyed'
      scope: 'root'
      owner: WorkspaceToastOwnerProps
      keyProps: { [K in ToastKind]: ToastNotice<K> }
    }
  }
  interface SlotFactoryMap {
    'workspace.toast.content': SlotFactoryMap['modern.workspace.toast.content']
    /** Shared Toast presentation; business registrations supply only display data and callbacks. */
    'modern.workspace.toast.content': { scope: 'root'; props: ToastOccurrence }
  }
}
