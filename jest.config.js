module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['<rootDir>/jest.setup.js'],
  resolver: 'react-native-worklets/jest/resolver',
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|@react-native-firebase|@react-native-google-signin|react-native-calendars|react-native-safe-area-context|react-native-swipe-gestures|recyclerlistview|memoize-one|react-native-gesture-handler|react-native-reanimated|react-native-worklets|react-native-svg|@react-navigation|@notifee|@invertase)/)',
  ],
  // KAN-548: only *.test.* files are suites. Without this the preset also runs
  // every file under __tests__/, so shared helpers fail as "no tests".
  testMatch: ['**/?(*.)+(test).[jt]s?(x)'],
  // Exclude e2e tests — they require a running device/emulator and are not
  // part of the unit test suite.
  testPathIgnorePatterns: [
    '/node_modules/',
    '/e2e/',
    // KAN-548: the Worker (vitest) and Firebase functions (own ts-jest config)
    // run their own suites: `cd cloudflare && npx vitest run`, `cd functions && npx jest`.
    '<rootDir>/cloudflare/',
    '<rootDir>/functions/',
    // KAN-294: abandoned git worktrees live under .claude/worktrees/. They're
    // git-ignored via .git/info/exclude, which keeps them out of `git status`
    // but has no effect on Jest's file crawl — without this, Jest discovers
    // and runs a duplicate copy of every suite from each stale worktree.
    '<rootDir>/\\.claude/worktrees/',
  ],
  // KAN-294: also exclude the worktrees from the Haste module map. Ignoring
  // them for test discovery alone is not enough — the haste map still crawls
  // them for modules and emits duplicate-name collision warnings ('brush',
  // 'brush-functions', src/services/__mocks__/*) on every run.
  modulePathIgnorePatterns: [
    '<rootDir>/\\.claude/worktrees/',
    // KAN-548: keep the sub-projects' package.json names out of the haste map.
    '<rootDir>/cloudflare/',
    '<rootDir>/functions/',
  ],
  moduleNameMapper: {
    // Binary model asset — stub so Jest doesn't try to parse it as a module.
    '\\.tflite$': '<rootDir>/__mocks__/tfliteAsset.js',
    // KAN-548: keys.ts is gitignored, so a fresh clone or worktree has none.
    // Suites that jest.mock() it resolve to the committed template instead.
    '^(\\.\\./)+src/config/keys$': '<rootDir>/src/config/keys.example.ts',
  },
};
