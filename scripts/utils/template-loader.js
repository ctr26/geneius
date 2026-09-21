import Handlebars from 'handlebars'
import { readText, resolveFromRoot } from './file-utils.js'

let templatesLoaded = false
const compiledTemplates = {}

export async function loadTemplates() {
  if (templatesLoaded) return

  // Only card.hbs is rendered through Handlebars; the sheet, rulebook and nav
  // markup is assembled directly by the generators.
  const templateFiles = ['card']

  for (const name of templateFiles) {
    const path = resolveFromRoot('templates', `${name}.hbs`)
    const source = await readText(path)
    compiledTemplates[name] = Handlebars.compile(source)
  }

  templatesLoaded = true
}

export function renderTemplate(name, data) {
  const template = compiledTemplates[name]
  if (!template) {
    throw new Error(`Template not found: ${name}`)
  }
  return template(data)
}

// Register helpers
Handlebars.registerHelper('eq', (a, b) => a === b)
Handlebars.registerHelper('gt', (a, b) => a > b)
Handlebars.registerHelper('lt', (a, b) => a < b)
// True for any finite number, including 0, so a legitimate zero value is not
// hidden the way `{{#if value}}` would hide it. null/undefined/NaN are false.
Handlebars.registerHelper('isNumber', (v) => typeof v === 'number' && Number.isFinite(v))
Handlebars.registerHelper('frequencyBar', (percent) => {
  const filled = Math.round(percent / 10)
  const empty = 10 - filled
  return '█'.repeat(filled) + '░'.repeat(empty)
})
Handlebars.registerHelper('heritabilityDots', (h2) => {
  const filled = Math.round(h2 * 5)
  const empty = 5 - filled
  return '●'.repeat(filled) + '○'.repeat(empty)
})

