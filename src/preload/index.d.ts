import { ElectronAPI } from '@electron-toolkit/preload'
import type { SlotApi } from '../shared/api'

declare global {
  interface Window {
    electron: ElectronAPI
    api: SlotApi
  }
}
