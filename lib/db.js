import { kv } from '@vercel/kv'

const ISSUES_KEY = 'issues'
const SETTINGS_KEY = 'settings'
const TECHS_KEY = 'techs'

export async function getIssues() {
  const issues = await kv.get(ISSUES_KEY)
  return issues || []
}

export async function saveIssues(issues) {
  await kv.set(ISSUES_KEY, issues)
}

export async function getSettings() {
  const settings = await kv.get(SETTINGS_KEY)
  return settings || { slack: '', email: '' }
}

export async function saveSettings(settings) {
  await kv.set(SETTINGS_KEY, settings)
}

export async function getTechs() {
  const techs = await kv.get(TECHS_KEY)
  return techs || []
}

export async function saveTechs(techs) {
  await kv.set(TECHS_KEY, techs)
}
