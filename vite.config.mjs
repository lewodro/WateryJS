import {defineConfig} from 'vite'
import {fileURLToPath} from 'node:url'

const file=path=>fileURLToPath(new URL(path,import.meta.url))
export default defineConfig({
  build:{rolldownOptions:{input:{
    reefLife:file('./examples/reef-life.html'),
    iceStudies:file('./examples/ice-studies.html'),
    ice:file('./examples/ice.html'),
    studies:file('./index.html'),
    cove:file('./examples/lab.html'),
    courses:file('./examples/courses.html'),
    barrel:file('./examples/barrel.html'),
    still:file('./examples/still.html'),
    living:file('./examples/living.html'),
    above:file('./examples/above.html')
  }}}
})
