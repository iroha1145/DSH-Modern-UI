// Derived from deepseek-ai/deepseek-harness (MIT); see package LICENSE.
/** Business-owned mappings into the keyed Workspace Toast slot. */
import type { Context } from '@deepseek-ai/cordis'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { RowToastActions, RowToastInjected, WorkspaceViewStoreHandle } from '../contract/slots.ts'
import type { ArchiveToastInjected, ArchiveToastKind, ToastDisplayInjected, ToastKind } from '../contract/toast.ts'
import { ArchiveToastEntry, ToastEntry, WorkspaceToast } from './Toast.tsx'

/** Register notice presentations with their business-owned display fields and actions.
 * @param ctx - Workspace plugin context.
 * @param viewStore - Viewing store, read only by archive notices.
 * @param actions - Archive and source-opening callbacks.
 * @param name - The public RC2 slot or the private legacy slot, never both.
 */
export function registerToasts(
  ctx: Context,
  viewStore: WorkspaceViewStoreHandle,
  actions: Pick<RowToastActions, 'undoArchive' | 'showArchived' | 'openForkSource'>,
  name: RowToastInjected['toastSlot'],
): void {
  const contentFactory = `${name}.content` as const
  const register = <K extends Exclude<ToastKind, ArchiveToastKind>>(
    key: K, display: ToastDisplayInjected<K>['display'],
  ) => ctx.slots.register({
    name, key, locale: 'modern-workspace',
    inject: (): ToastDisplayInjected<K> => ({ contentFactory, display }),
  }, ToastEntry<PropsRuntime<'modern.workspace.toast', K>>)
  const archiveInjected = (): ArchiveToastInjected => ({
    contentFactory,
    display: (notice, t, dismiss) => {
      if (notice.kind === 'workspaceSessionsArchived') {
        return {
          text: t(notice.count === 1 ? 'toast.workspaceSessionsArchived.one' : 'toast.workspaceSessionsArchived.other', { n: notice.count }),
          tone: 'success', holdMs: 6000,
        }
      }
      return {
        text: notice.message ?? t(`toast.${notice.kind}`), tone: notice.tone ?? 'success', holdMs: 6000,
        actions: [{ label: t('toast.archivedUndo'), onClick: () => { dismiss(); actions.undoArchive(notice.sessionId) } }],
      }
    },
    filterAction: (notice, t, dismiss) => ({
      prefix: t(notice.kind === 'workspaceSessionsArchived' ? 'toast.workspaceSessionsArchivedFilter' : 'toast.archivedOr'),
      label: t('toast.archivedFilter'),
      onClick: () => { dismiss(); actions.showArchived() },
    }),
  })
  ctx.slots.registerFactory({ name: contentFactory, scope: 'root' }, WorkspaceToast)
  ctx.slots.inject(name, function* () {
    yield register('sessionIdCopied', (_notice, t) => ({ text: t('toast.sessionIdCopied'), tone: 'success' }))
    yield register('sessionIdCopyFailed', (_notice, t) => ({ text: t('toast.sessionIdCopyFailed'), tone: 'warning' }))
    yield register('pinFailed', (_notice, t) => ({ text: t('toast.pinFailed'), tone: 'warning' }))
    yield register('unpinFailed', (_notice, t) => ({ text: t('toast.unpinFailed'), tone: 'warning' }))
    yield register('archivedNotOpenable', (_notice, t) => ({ text: t('toast.archivedNotOpenable'), tone: 'warning' }))
    yield register('defaultWorkspaceFailed', (_notice, t) => ({ text: t('defaultWorkspace.failed'), tone: 'warning' }))
    yield register('shortcutForkFailed', (notice, t) => ({
      text: t(notice.reason === 'unavailable' ? 'shortcut.noCompletedTurn' : 'shortcut.forkFailed'), tone: 'plain',
    }))
    yield register('createFailed', (notice, t) => ({
      text: t('toast.createFailed', { message: notice.message }), tone: 'warning', holdMs: 6000,
    }))
    yield register('forkRequiresOpen', (notice, t, dismiss) => ({
      text: t('toast.forkRequiresOpen'), tone: 'warning', holdMs: 6000,
      actions: [{ label: t('toast.openForkSource'), onClick: () => { dismiss(); actions.openForkSource(notice.sessionId) } }],
    }))
    for (const key of ['archived', 'stoppedAndArchived', 'workspaceSessionsArchived'] as const) {
      if (key === 'workspaceSessionsArchived' && name !== 'workspace.toast') continue
      yield ctx.slots.register({ name, key, locale: 'modern-workspace', store: viewStore, inject: archiveInjected }, ArchiveToastEntry)
    }
    if (name !== 'workspace.toast') return
    yield register('readingFailed', (_notice, t) => ({ text: t('toast.readingFailed'), tone: 'warning' }))
    yield register('workspaceSessionsActive', (notice, t) => ({
      text: t(notice.count === 1 ? 'toast.workspaceSessionsActive.one' : 'toast.workspaceSessionsActive.other', { n: notice.count }),
      tone: 'warning', holdMs: 6000,
    }))
    yield register('workspaceSessionsArchiveFailed', (_notice, t) => ({ text: t('toast.workspaceSessionsArchiveFailed'), tone: 'warning' }))
  })
}
