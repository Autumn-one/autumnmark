import { shallowRef } from 'vue'
import type { ContextMenuItem } from '@/contextMenu/popupMenu'
import type { IFileState } from '@shared/types/files'
import type { SyncSummary } from '@shared/types/folderSync'

export const syncSummary = shallowRef<SyncSummary>()
export const observeSyncFolders = () => () => undefined
export const syncDirectoryItem = (_path: string, _file = false): ContextMenuItem => ({ enabled: false })
export const syncTabItems = (_file: IFileState): ContextMenuItem[] => []
