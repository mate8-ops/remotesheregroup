import type { ComponentType } from 'react'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
}

import { template as orderConfirmation } from './order-confirmation'
import { template as newOrderAlert } from './new-order-alert'
import { template as welcome } from './welcome'
import { template as applicationReceived } from './application-received'

export const TEMPLATES: Record<string, TemplateEntry> = {
  'order-confirmation': orderConfirmation,
  'new-order-alert': newOrderAlert,
  welcome: welcome,
  'application-received': applicationReceived,
}
