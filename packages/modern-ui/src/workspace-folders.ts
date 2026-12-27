/** The folder list a 0.4.0 Host keeps for each Workspace; earlier Hosts give a Workspace one fixed directory. */
import type { RemoteEndpoint } from '@deepseek-ai/dsh-api-remote-access/client'
import type { IWorkspaces, WorkspaceId, WorkspaceView } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type { HostObservable } from '@deepseek-ai/dsh-client-ui-slots'

/** One folder of a Workspace. The Host names its kind; `dir` is the only kind this package adds. */
export interface WorkspaceFolder {
  readonly kind: string
  readonly path: string
}

/** A stored folder list, joined to its Workspace by `defaultEnvironmentId`; the first folder is the main one. */
export interface WorkspaceFolderList {
  readonly environmentId: string
  readonly resources: readonly WorkspaceFolder[]
}

/** The 0.4.0 members of the Workspace controller, which the build SDK predates. */
export interface WorkspaceFolderController {
  readonly environments: HostObservable<readonly WorkspaceFolderList[]>
  /** Checked folders the Host found missing or not a folder. */
  readonly unavailableDirectories: HostObservable<ReadonlySet<string>>
  updateEnvironment(environmentId: string, resources: readonly WorkspaceFolder[]): Promise<unknown>
  checkResources(resources: readonly WorkspaceFolder[]): Promise<boolean>
}

/** The endpoints behind the folder members, for access checks. */
export const FOLDER_ENDPOINTS = {
  update: 'workspace/updateEnvironment' as RemoteEndpoint,
  check: 'workspace/checkResources' as RemoteEndpoint,
}

/** @returns the folder members of the controller, or undefined on a Host that publishes none. */
export function workspaceFolderController(workspaces: IWorkspaces): WorkspaceFolderController | undefined {
  const controller = workspaces as unknown as Partial<WorkspaceFolderController>
  return typeof controller.updateEnvironment === 'function' ? (controller as WorkspaceFolderController) : undefined
}

/** @returns the id of a Workspace's folder list, or undefined on a Host without folder lists. */
export function folderListId(workspace: WorkspaceView): string | undefined {
  return (workspace as { defaultEnvironmentId?: string }).defaultEnvironmentId
}

/**
 * @returns the directory a new Session of the Workspace starts in. A changed list arrives before the
 * Workspace row does, so the list decides while the Host publishes one.
 */
export function mainFolder(workspaces: IWorkspaces, workspace: WorkspaceView): string {
  const id = folderListId(workspace)
  const list =
    id === undefined
      ? undefined
      : workspaceFolderController(workspaces)
          ?.environments.getSnapshot()
          .find(row => row.environmentId === id)
  return list?.resources[0]?.path ?? workspace.path
}

/** What the editor changed; a member left out keeps its stored value. */
export interface WorkspaceEdit {
  readonly title?: string
  readonly folders?: readonly WorkspaceFolder[]
}

/** Write an edit: the title to the Workspace, the folders to its list. */
export async function saveWorkspaceEdit(workspaces: IWorkspaces, workspaceId: WorkspaceId, edit: WorkspaceEdit): Promise<void> {
  if (edit.title !== undefined) await workspaces.rename(workspaceId, edit.title)
  if (edit.folders === undefined) return
  const workspace = workspaces.list.getSnapshot().items.find(item => item.workspaceId === workspaceId)
  const id = workspace === undefined ? undefined : folderListId(workspace)
  const controller = workspaceFolderController(workspaces)
  if (id === undefined || controller === undefined) throw new Error('this Workspace has no folder list to change')
  await controller.updateEnvironment(id, edit.folders)
}
