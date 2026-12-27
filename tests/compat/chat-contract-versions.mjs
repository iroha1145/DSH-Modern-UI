// 0.2.2 and later publish hasNonReplyProcess where 0.2.1 published compactAnswer.
const nonReply = new Set([
  '0.2.2-rc.1',
  '0.2.2-rc.2',
  '0.2.2-rc.3',
  '0.2.2-rc.4',
  '0.2.2-rc.5',
  '0.3.0-rc.2',
  '0.3.0-rc.3',
  '0.3.0-rc.4',
  '0.3.0-rc.5',
  '0.4.0-rc.1',
])
export const chatContractVersions = ['0.2.1-rc.2', '0.2.1-rc.3', '0.2.1-rc.4', ...nonReply]

export function chatContract(version) {
  if (!chatContractVersions.includes(version)) throw new Error(`Unsupported chat contract version: ${version}; supported: ${chatContractVersions.join(', ')}`)
  return nonReply.has(version) ? 'non-reply' : 'compact-answer'
}
