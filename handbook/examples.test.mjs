import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const directory = new URL('.', import.meta.url)
const root = fileURLToPath(new URL('../', directory))
const fft = dirname(createRequire(import.meta.url).resolve('fft.js/package.json'))
const read = name => readFileSync(new URL(name, directory), 'utf8').replaceAll('\r\n', '\n')
const topics = readdirSync(directory).filter(name => name.endsWith('.md') && name !== 'README.md')

// Capture the numeric values before the terminal rounds them or adds an index.
// Execute only the JavaScript example in a reviewed article, never user input.
function runExample(code) {
  const harness = 'console.table = rows => console.log(JSON.stringify(rows))\n'
  const result = execFileSync(process.execPath, [
    process.allowedNodeEnvironmentFlags.has('--permission') ? '--permission' : '--experimental-permission',
    '--allow-fs-read=' + root, '--allow-fs-read=' + fft, '--input-type=module', '-'
  ], { cwd: root, input: harness + code, encoding: 'utf8', timeout: 10000, env: {} })
  return JSON.parse(result)
}

function compare(table, actual) {
  const [fields, line, ...values] = table.trim().split('\n').map(row =>
    row.split('|').slice(1, -1).map(cell => cell.trim()))
  assert.ok(fields.length > 1 && line.length === fields.length && line.every(cell => /^:?-{3,}:?$/.test(cell)))
  assert.ok(values.length > 0, 'The example needs at least one result row')
  assert.equal(actual.length, values.length, 'Number of table rows')
  for (const [i, row] of values.entries()) {
    assert.equal(row.length, fields.length)
    assert.deepEqual(Object.keys(actual[i]), fields, 'Check the column headings and their order')
    for (const [j, field] of fields.entries()) {
      const label = 'Row ' + (i + 1) + ', ' + field
      const printed = row[j].replace('−', '-')
      assert.match(printed, /^-?\d+(?:\.\d+)?$/, label)
      const value = actual[i][field]
      assert.ok(Number.isFinite(value), label + ' must be a finite number')
      const places = printed.split('.')[1]?.length ?? 0
      // Integers (indices, zeros and exact components) must agree exactly.
      const tolerance = places ? 0.5 * 10 ** -places : 0
      assert.ok(Math.abs(value - Number(printed)) <= tolerance,
        label + ' shows ' + printed + ' but the example gave ' + value)
    }
  }
}

test('the handbook index links to every article and every article exists', () => {
  const links = [...read('README.md').matchAll(/\]\(([a-zA-Z0-9-]+\.md)\)/g)].map(m => m[1])
  assert.ok(links.length > 0)
  assert.deepEqual(links.sort(), topics.sort())
})

test('local article links resolve within the standalone library', () => {
  for (const name of ['README.md', ...topics]) {
    // A mathematical operator such as B[p](x,y) also looks like a link.
    const markdown = read(name)
      .replace(/^```[^\n]*\n[\s\S]*?^```$/gm, '')
      .replace(/\$\$[\s\S]*?\$\$|\$[^$\n]+\$/g, '')
    for (const [, link] of markdown.matchAll(/\[[^\]]*\]\(([^\s)]+)\)/g)) {
      if (/^(?:https?:|mailto:|#)/.test(link)) continue
      const target = new URL(link, directory)
      assert.ok(target.protocol === 'file:' && fileURLToPath(target).startsWith(root) &&
        existsSync(target), name + ': check ' + link)
    }
  }
})

test('equations avoid markup that GitHub loses or rejects', () => {
  for (const name of topics) {
    // Skip programs and text diagrams. GitHub typesets fenced math and
    // inline math in backticks without interpreting the TeX as Markdown.
    const expressions = /^```math\n([\s\S]+?)\n```$|^```[^\n]*\n[\s\S]*?^```$|\$\$([\s\S]+?)\$\$|\$([^$]+)\$/gm
    for (const [, fenced, display, inline] of read(name).matchAll(expressions)) {
      const tex = fenced ?? display ?? inline
      if (tex === undefined) continue
      assert.doesNotMatch(tex, /\\operatorname\b|[<>]/, name + ': use \\mathrm, \\lt and \\gt in math')
      if (fenced !== undefined) {
        assert.doesNotMatch(tex, /\\\\[ \t]*\n/, name + ': keep the next matrix row on the same line as the row break')
      } else if (!inline?.startsWith('`')) {
        assert.doesNotMatch(tex, /\\[^\w\s]|\]\(|\*|\}_/, name + ': protect the formula from Markdown')
      }
    }
  }
})

for (const name of topics) {
  test(name + ' reproduces its published table', () => {
    const article = read(name)
    assert.match(article, /^# .+\n+(?:<!--[^\n]*-->\n+)?## Summary\n\n\S/)
    assert.doesNotMatch(article, /\\imagunit|\{\{imaginaryUnit\}\}|<!-- math:/)
    const programs = [...article.matchAll(/^```js\n([\s\S]*?)^```$/gm)]
    const examples = [...article.matchAll(/^<!-- shared:example -->\n([\s\S]*?)^<!-- \/shared -->$/gm)]
    assert.equal(programs.length, 1, 'Expected one runnable JavaScript example')
    assert.equal(examples.length, 1, 'Expected one shared example')
    const tables = examples[0][1].match(/(?:^\|.*\|\n)+/gm) ?? []
    assert.equal(tables.length, 1, 'Expected one numeric table inside the example')
    compare(tables[0], runExample(programs[0][1]))
  })
}
