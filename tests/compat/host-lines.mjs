import { satisfiesRange } from '../../scripts/distribution/compatibility.mjs'

/**
 * Whether a Host publishes the 0.3.0 client contracts. Mirrors `isV030Host` in the plugin's
 * `host-contract.ts`, so the suite expects the new slots exactly where Modern UI declares them.
 * @param {string | undefined} version - official release version.
 */
export const isV030Host = version => version !== undefined && satisfiesRange(version, '>=0.3.0-rc.2 <0.3.1-0')

/**
 * Whether a Host can expire a blocking question by itself (`timeoutMs`, announced to the card as `autoReject`).
 * @param {string | undefined} version - official release version.
 */
export const hasQuestionDeadline = version => version !== undefined && satisfiesRange(version, '>=0.3.0-rc.5 <0.3.1-0')

/**
 * Community plugins the suite installs beside Modern UI on a host that is not verified yet. The 0.3.0 line runs
 * React 19, which the default host's set predates, so it gets the newest releases whose peer ranges cover rc.2 to rc.5.
 * @param {string} version - official release version under test.
 * @param {readonly object[]} defaults - the default host's recorded set.
 * @returns {readonly object[]} exact packages to install as the candidate combination.
 */
export const communityCandidate = (version, defaults) => (isV030Host(version) ? v030Community : defaults)

const v030Community = [
  {
    name: 'dsh-context',
    version: '0.99.1',
    url: 'https://registry.npmjs.org/dsh-context/-/dsh-context-0.99.1.tgz',
    integrity: 'sha512-aOPuMEx6/5+zjrdy4pmShmFkrh1w/gSKUBAbSP/CialCPobxZAaNfJWichBC33Iu6CozaWrFSkTMbvLr6qMFwQ==',
  },
  {
    name: 'dsh-better-sidebar',
    version: '0.36.0',
    url: 'https://registry.npmjs.org/dsh-better-sidebar/-/dsh-better-sidebar-0.36.0.tgz',
    integrity: 'sha512-/AQvbWJmKMkCLJuyw7N1m8hpq9SOz1tL/P1a0ExYrHFkllcwJZ8DhLMOLDfqFLx57/4EzUoiZnQoALV6F33enQ==',
  },
]
