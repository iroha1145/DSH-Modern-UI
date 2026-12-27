import { satisfiesRange } from '../../scripts/distribution/compatibility.mjs'

/**
 * Whether a Host publishes the 0.4.0 client contracts: streamed Session search, Workspace folders and
 * the model catalog members the official settings pages read.
 * @param {string | undefined} version - official release version.
 */
export const isV040Host = version => version !== undefined && satisfiesRange(version, '>=0.4.0-rc.1 <0.4.1-0')

/**
 * Whether a Host publishes the client contracts of 0.3.0, which 0.4.0 keeps. Mirrors `hasV030Contracts` in the
 * plugin's `host-contract.ts`, so the suite expects the new slots exactly where Modern UI declares them.
 * @param {string | undefined} version - official release version.
 */
export const hasV030Contracts = version => version !== undefined && (satisfiesRange(version, '>=0.3.0-rc.2 <0.3.1-0') || isV040Host(version))

/**
 * Whether a Host can expire a blocking question by itself (`timeoutMs`, announced to the card as `autoReject`).
 * @param {string | undefined} version - official release version.
 */
export const hasQuestionDeadline = version => version !== undefined && (satisfiesRange(version, '>=0.3.0-rc.3 <0.3.1-0') || isV040Host(version))

/**
 * Community plugins the suite installs beside Modern UI on a host that is not verified yet. From 0.3.0 on the Host runs
 * React 19, which the default host's set predates, so each line gets the newest releases whose peer ranges cover it.
 * @param {string} version - official release version under test.
 * @param {readonly object[]} defaults - the default host's recorded set.
 * @returns {readonly object[]} exact packages to install as the candidate combination.
 */
export const communityCandidate = (version, defaults) => {
  if (isV040Host(version)) return [contextFor040, betterSidebar]
  return hasV030Contracts(version) ? [contextFor030, betterSidebar] : defaults
}

const contextFor030 = {
  name: 'dsh-context',
  version: '0.99.1',
  url: 'https://registry.npmjs.org/dsh-context/-/dsh-context-0.99.1.tgz',
  integrity: 'sha512-aOPuMEx6/5+zjrdy4pmShmFkrh1w/gSKUBAbSP/CialCPobxZAaNfJWichBC33Iu6CozaWrFSkTMbvLr6qMFwQ==',
}

const contextFor040 = {
  name: 'dsh-context',
  version: '0.101.0',
  url: 'https://registry.npmjs.org/dsh-context/-/dsh-context-0.101.0.tgz',
  integrity: 'sha512-hFZLJ26VI/W0KMbVJc7nZYVj6aSaLquXRmEX1k55EdCkqNVUVfuU/tYeeoTDlYQ9yYXh9p3qwWq2TNx6l+lyJQ==',
}

const betterSidebar = {
  name: 'dsh-better-sidebar',
  version: '0.36.0',
  url: 'https://registry.npmjs.org/dsh-better-sidebar/-/dsh-better-sidebar-0.36.0.tgz',
  integrity: 'sha512-/AQvbWJmKMkCLJuyw7N1m8hpq9SOz1tL/P1a0ExYrHFkllcwJZ8DhLMOLDfqFLx57/4EzUoiZnQoALV6F33enQ==',
}
