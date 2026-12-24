export type AdvisorOption = [value: string, label: string]
export type AdvisorLink = [href: string, label: string]

export interface AdvisorQuestion {
  id: string
  label: string
  options: AdvisorOption[]
}

export interface AdvisorResult {
  text: string
  links: AdvisorLink[]
}

export interface AdvisorConfig {
  questions: AdvisorQuestion[]
  results: Record<string, AdvisorResult>
}

export interface AdvisorCopy {
  hint: string
  resultLead: string
  linksLead: string
}
