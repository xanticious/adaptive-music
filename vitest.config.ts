import { defineConfig } from 'vitest/config'

const COVERAGE_FILES = [
  'src/machines/routes.ts',
  'src/machines/appMachine.ts',
  'src/model/assignmentsEdit.ts',
  'src/model/clips.ts',
  'src/model/ids.ts',
  'src/model/importExport.ts',
  'src/model/lookup.ts',
  'src/model/metadata.ts',
  'src/model/notes.ts',
  'src/model/tiers.ts',
]

export default defineConfig({
  test: {
    pool: 'vmThreads',
    environment: 'happy-dom',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: COVERAGE_FILES,
      exclude: ['src/**/*.test.ts'],
      thresholds: {
        lines: 90,
        functions: 90,
        branches: 90,
        statements: 90,
      },
      reporter: ['text', 'text-summary'],
    },
  },
})
