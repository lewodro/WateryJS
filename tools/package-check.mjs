// Pack, install into an empty project and import every public entry, with
// the oldest and the newest supported Three.js.
import { execSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const { name, version, exports, peerDependencies } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const oldest = peerDependencies.three.match(/>=([\d.]+)/)[1]
for (const three of [oldest, peerDependencies.three]) {
  const dir = mkdtempSync(join(tmpdir(), name + '-'))
  const run = (command, cwd = dir) => execSync(command, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
  try {
    run(`npm pack --silent --pack-destination "${dir}"`, root)
    writeFileSync(join(dir, 'package.json'), '{"private":true,"type":"module"}')
    run(`npm install --no-audit --no-fund ./${name}-${version}.tgz "three@${three}"`)
    const entries = Object.keys(exports).map(key => name + key.slice(1))
    writeFileSync(join(dir, 'check.js'), `import { REVISION } from 'three'
for (const entry of ${JSON.stringify(entries)}) {
  const module = await import(entry)
  if (!Object.keys(module).length) throw new Error(entry + ' exports nothing')
}
console.log('${name} ${version}: ${entries.length} entries with Three.js r' + REVISION)`)
    process.stdout.write(run('node check.js'))
  } finally { rmSync(dir, { recursive: true, force: true }) }
}
