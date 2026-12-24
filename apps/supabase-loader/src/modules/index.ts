import type { AsyncModuleDefinition } from '../types.ts'
import { ecosystemKnowledgeModule } from './ecosystem-knowledge.ts'
import { growCalendarPreviewModule } from './grow-calendar-preview.ts'
import { natureExplorerSummaryModule } from './nature-explorer-summary.ts'
import { productSpecsModule } from './product-specs.ts'

export const BUILTIN_MODULES: readonly AsyncModuleDefinition[] = [
  productSpecsModule,
  natureExplorerSummaryModule,
  ecosystemKnowledgeModule,
  growCalendarPreviewModule
]

export {
  productSpecsModule,
  natureExplorerSummaryModule,
  ecosystemKnowledgeModule,
  growCalendarPreviewModule
}
