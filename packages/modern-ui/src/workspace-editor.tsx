/** The Workspace editor of 0.4.0 Hosts: a name and an ordered folder list, saved together. */
import type { Context } from '@deepseek-ai/cordis'
import type { RemoteHostFacts } from '@deepseek-ai/dsh-api-remotes/client'
import type { IWorkspaces, WorkspaceId, WorkspaceView } from '@deepseek-ai/dsh-api-workspace-controller/client'
import { workspaceDisplayTitle } from '@deepseek-ai/dsh-api-workspace-controller/default-workspace'
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { HostObservable, PropsHooks, PropsLocale, PropsRenderSlots, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { abbreviateHomePath, pathPartsOf } from '@deepseek-ai/dsh-util-workspace-path'
import { useEffect, useId, useRef, useState } from 'react'
import {
  Button,
  IconCloseOutlineRegular,
  IconFolderCloseRegular,
  IconPlusOutlineRegular,
  IconWarningTriangleOutlineRegular,
  Modal,
} from '@iroha1145/dsh-modern-ui/primitives'
import { dictionaries } from './locale-dictionaries.ts'
import { observeComposition } from './vendor/primitives/keyboard-composition.ts'
import type { DirectoryFlowOwnerProps } from './vendor/workspace/client/contract/slots.ts'
import field from './vendor/workspace/client/rows/WorkspaceBrowser.module.css'
import * as locales from './workspace-editor-locales.ts'
import {
  FOLDER_ENDPOINTS,
  folderListId,
  saveWorkspaceEdit,
  type WorkspaceEdit,
  type WorkspaceFolder,
  type WorkspaceFolderController,
  workspaceFolderController,
} from './workspace-folders.ts'
import css from './workspace-editor.module.css'

const NS = 'modern-workspace-editor'
/** The official folder pickers fill this hole on 0.4.0, as they fill the sidebar's and the home's. */
const FOLDER_FLOW = 'workspace.dialogs.directoryFlow'

/** What the editor needs from the Workspace service that receives the requests. */
export interface WorkspaceEditorOwner {
  readonly editorRequest: SnapshotStore<WorkspaceId | null>
  realignBlank(workspaceId: WorkspaceId): void
}

interface EditorInjected {
  hooks: {
    editorRequest: HostObservable<WorkspaceId | null>
    folderLists: WorkspaceFolderController['environments']
    missingFolders: WorkspaceFolderController['unavailableDirectories']
    folderFlow: HostObservable<boolean>
    hostInfo: HostObservable<RemoteHostFacts>
  }
  settle: () => void
  save: (workspaceId: WorkspaceId, edit: WorkspaceEdit) => Promise<void>
  checkFolders: (folders: readonly WorkspaceFolder[]) => void
}

export type WorkspaceEditorProps = PropsRuntime<'shell.overlay'> &
  PropsRenderSlots<typeof FOLDER_FLOW> &
  PropsLocale<typeof NS> &
  Omit<EditorInjected, 'hooks'> &
  PropsHooks<EditorInjected['hooks']>

type SaveError = 'invalid' | 'gone' | 'failed'

/** Client plugin bundles do not share error classes, so the name and the Host's code decide. */
function saveErrorOf(reason: unknown): SaveError {
  const code = reason instanceof Error ? (reason as { rpcError?: { code?: string } }).rpcError?.code : undefined
  if (code === 'workspace/environment-resources-invalid') return 'invalid'
  if (code === 'workspace/not-found' || code === 'workspace/environment-not-found') return 'gone'
  return 'failed'
}

const samePaths = (left: readonly WorkspaceFolder[], right: readonly WorkspaceFolder[]) =>
  left.length === right.length && left.every((folder, index) => folder.path === right[index]?.path && folder.kind === right[index]?.kind)

/** Render the editor for the requested Workspace; a Workspace that is gone leaves nothing to edit. */
export function WorkspaceEditor(props: WorkspaceEditorProps) {
  const requested = props.useEditorRequest(value => value)
  const workspace = props.useWorkspaces(snapshot => snapshot.items.find(item => item.workspaceId === requested))
  return workspace === undefined ? null : <EditorForm key={workspace.workspaceId} {...props} workspace={workspace} />
}

function EditorForm({
  workspace,
  useFolderLists,
  useMissingFolders,
  useFolderFlow,
  useHostInfo,
  useRemoteAccess,
  renderSlot,
  settle,
  save,
  checkFolders,
  t,
}: WorkspaceEditorProps & { workspace: WorkspaceView }) {
  const listId = folderListId(workspace)
  const stored = useFolderLists(lists => lists.find(list => list.environmentId === listId)?.resources)
  const missing = useMissingFolders(paths => paths)
  const home = useHostInfo(info => info.home)
  const canPick = useFolderFlow(occupied => occupied)
  // These calls name no Workspace, so the Host decides them on the global resource.
  const mayChange = useRemoteAccess(FOLDER_ENDPOINTS.update) && stored !== undefined
  const mayCheck = useRemoteAccess(FOLDER_ENDPOINTS.check)
  const shownTitle = workspaceDisplayTitle(workspace.title, t('workspace.defaultName'))
  // Both drafts follow the Host until the first edit, so a change made elsewhere is never written back.
  const [editedTitle, setTitle] = useState<string>()
  const [editedFolders, setFolders] = useState<readonly WorkspaceFolder[]>()
  const [picking, setPicking] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()
  const composition = useRef<ReturnType<typeof observeComposition>>()
  const labelId = useId()
  const title = editedTitle ?? shownTitle
  const trimmed = title.trim()
  const folders = editedFolders ?? stored ?? [{ kind: 'dir', path: workspace.path }]
  const blocked = saving || trimmed === ''

  useEffect(() => {
    const observer = observeComposition(document)
    composition.current = observer
    return () => observer.dispose()
  }, [])
  // The Host watches no folder: check the stored ones on opening and whenever the window returns to the front.
  useEffect(() => {
    if (!mayCheck || stored === undefined) return
    const check = () => checkFolders(stored)
    check()
    window.addEventListener('focus', check)
    return () => window.removeEventListener('focus', check)
  }, [checkFolders, mayCheck, stored])
  // A picker that unloads while open leaves nobody to cancel it.
  useEffect(() => {
    if (!canPick) setPicking(false)
  }, [canPick])

  const change = (next: readonly WorkspaceFolder[]) => {
    setFolders(next)
    setError(undefined)
  }
  const close = () => {
    if (!saving) settle()
  }
  const confirm = async () => {
    if (blocked) return
    // An untouched field shows the localized default name of an automatically titled Workspace.
    const titled = trimmed !== workspace.title && trimmed !== shownTitle
    const moved = editedFolders !== undefined && stored !== undefined && !samePaths(editedFolders, stored)
    setSaving(true)
    setError(undefined)
    try {
      await save(workspace.workspaceId, { ...(titled ? { title: trimmed } : {}), ...(moved ? { folders: editedFolders } : {}) })
      settle()
    } catch (reason) {
      const kind = saveErrorOf(reason)
      // The check marks which of the refused folders is missing, including one just added.
      if (kind === 'invalid' && mayCheck) checkFolders(folders)
      setError(kind)
      setSaving(false)
    }
  }
  const flow: DirectoryFlowOwnerProps = {
    open: picking,
    busy: false,
    onPicked: path => {
      setPicking(false)
      if (!folders.some(folder => folder.path === path)) change([...folders, { kind: 'dir', path }])
    },
    onCancel: () => setPicking(false),
    onError: message => {
      setPicking(false)
      setError(message)
    },
  }
  const errorText =
    error === 'invalid'
      ? t(folders.some(folder => missing.has(folder.path)) ? 'error.missing' : 'error.invalid')
      : error === 'gone' || error === 'failed'
        ? t(`error.${error}`)
        : error

  return (
    <>
      <Modal
        open
        onClose={close}
        closeLabel={t('close')}
        className={css.dialog}
        title={t('title')}
        footer={
          <>
            <Button variant="outline" disabled={saving} onClick={close}>
              {t('cancel')}
            </Button>
            <Button variant="primary" disabled={blocked} onClick={confirm}>
              {t('save')}
            </Button>
          </>
        }
      >
        <input
          className={field.renameInput}
          value={title}
          aria-label={t('name')}
          data-modal-autofocus
          disabled={saving}
          onFocus={event => event.target.select()}
          onChange={event => {
            setTitle(event.target.value)
            setError(undefined)
          }}
          onKeyDown={event => {
            if (composition.current?.guards(event.nativeEvent)) {
              if (event.key === 'Escape') event.stopPropagation()
              return
            }
            if (event.key !== 'Enter') return
            event.preventDefault()
            void confirm()
          }}
        />
        <div className={css.label} id={labelId}>
          {t('folders')}
        </div>
        <div className={css.list}>
          <ul aria-labelledby={labelId}>
            {folders.map((folder, index) => (
              <FolderRow
                key={folder.path}
                path={folder.path}
                home={home}
                main={index === 0 && folders.length > 1}
                missing={missing.has(folder.path)}
                busy={saving}
                onMakeMain={mayChange && index > 0 ? () => change([folder, ...folders.filter(other => other !== folder)]) : undefined}
                onRemove={mayChange && folders.length > 1 ? () => change(folders.filter(other => other !== folder)) : undefined}
                t={t}
              />
            ))}
          </ul>
          {mayChange && canPick && (
            <button type="button" className={css.add} disabled={saving || picking} onClick={() => setPicking(true)}>
              <IconPlusOutlineRegular size={14} />
              {t('add')}
            </button>
          )}
        </div>
        {mayChange && <p className={css.hint}>{t('hint')}</p>}
        {errorText !== undefined && (
          <div className={field.renameError} role="alert">
            {errorText}
          </div>
        )}
      </Modal>
      {renderSlot(FOLDER_FLOW, flow)}
    </>
  )
}

/** One folder; the actions the reader may not take, or that do not apply to this row, are left out. */
function FolderRow({
  path,
  home,
  main,
  missing,
  busy,
  onMakeMain,
  onRemove,
  t,
}: {
  path: string
  home: string | undefined
  main: boolean
  missing: boolean
  busy: boolean
  onMakeMain: (() => void) | undefined
  onRemove: (() => void) | undefined
  t: WorkspaceEditorProps['t']
}) {
  const { directory, name } = pathPartsOf(abbreviateHomePath(path, home))
  return (
    <li className={css.row} data-workspace-folder="" data-missing={missing ? '' : undefined}>
      <span className={css.icon} aria-hidden="true">
        {missing ? <IconWarningTriangleOutlineRegular size={16} /> : <IconFolderCloseRegular size={16} />}
      </span>
      <span className={css.path} title={path}>
        <span className={css.folderName}>{name || path}</span>
        {missing ? <span className={css.missing}>{t('missing')}</span> : <span className={css.parent}>{directory}</span>}
      </span>
      {main && <span className={css.main}>{t('main')}</span>}
      {onMakeMain && (
        <Button size="sm" disabled={busy || missing} onClick={onMakeMain}>
          {t('makeMain')}
        </Button>
      )}
      {onRemove && (
        <Button size="sm" className={css.remove} aria-label={t('remove', { name: name || path })} disabled={busy} onClick={onRemove}>
          <IconCloseOutlineRegular size={14} />
        </Button>
      )}
    </li>
  )
}

/**
 * Register the editor on a Host whose Workspaces hold folder lists; elsewhere the sidebar keeps its rename dialog.
 * @param ctx - client context of the Workspace owner.
 * @param workspaces - the Host's Workspace controller.
 * @param owner - the service holding the pending request.
 * @param hostInfo - Host facts, for the account home shown as `~`.
 */
export function installWorkspaceEditor(ctx: Context, workspaces: IWorkspaces, owner: WorkspaceEditorOwner, hostInfo: HostObservable<RemoteHostFacts>): void {
  const controller = workspaceFolderController(workspaces)
  if (controller === undefined) return
  ctx.effect(() => ctx.locale.register(NS, dictionaries(locales)), 'workspace editor: dictionaries')
  const folderFlow: HostObservable<boolean> = {
    getSnapshot: () => ctx.slots.entries(FOLDER_FLOW).length > 0,
    subscribe: listener => ctx.slots.subscribe(FOLDER_FLOW, listener),
  }
  const inject = (): EditorInjected => ({
    hooks: {
      editorRequest: owner.editorRequest,
      folderLists: controller.environments,
      missingFolders: controller.unavailableDirectories,
      folderFlow,
      hostInfo,
    },
    settle: () => owner.editorRequest.set(null),
    save: async (workspaceId, edit) => {
      await saveWorkspaceEdit(workspaces, workspaceId, edit)
      if (edit.folders !== undefined) owner.realignBlank(workspaceId)
    },
    checkFolders: folders => {
      void controller.checkResources(folders)
    },
  })
  ctx.slots.inject('shell.overlay', () =>
    ctx.slots.register(
      { name: 'shell.overlay', id: 'workspace.edit-project', locale: NS, inject, children: { [FOLDER_FLOW]: { kind: 'single', scope: 'root' } } },
      WorkspaceEditor,
    ),
  )
}

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    'modern-workspace-editor': keyof typeof locales.zh
  }
  interface SlotMap {
    'workspace.dialogs.directoryFlow': { kind: 'single'; scope: 'root'; owner: DirectoryFlowOwnerProps }
  }
}
