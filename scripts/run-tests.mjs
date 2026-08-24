import { spawnSync } from 'node:child_process'

const testFiles = [
  'src/services/api.test.ts',
  'src/services/realtime.test.ts',
]
const forwardedArguments = process.argv.slice(2).filter((argument) => argument !== '--run')
const result = spawnSync(process.execPath, [
  '--experimental-strip-types',
  '--test',
  ...forwardedArguments,
  ...testFiles,
], { stdio: 'inherit' })

process.exit(result.status ?? 1)
