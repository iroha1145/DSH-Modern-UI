/** Standard assistant code-fence presentation on the shared renderer chain. */
import { CodeBlock } from '@iroha1145/dsh-modern-ui/primitives'
import type { MarkdownCodeLabels } from '@iroha1145/dsh-modern-ui/primitives'
import type { ComponentType, ReactNode } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import * as hostPrimitives from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { MarkdownDelegateFenceInfo } from '../../../primitives/markdown/MarkdownDelegate.tsx'
import { hostReleaseVersion, hasV030Contracts } from '../../../../host-contract.ts'
import type { ChatViewSlotProps } from '../contract/slots.ts'
import { NS } from '../locale.ts'
import { markdownLabels } from '../markdown-labels.ts'

/**
 * Render an authored code fence with highlighting, copying, and disclosure controls.
 * @param props - Original source, language, stream state, and localized control labels.
 * @returns The standard code block.
 */
export function MessageCode({ code, lang, streaming, labels }: Pick<PropsRuntime<'conversation.chat.message.code'>, 'code' | 'lang' | 'streaming' | 'labels'>) {
  if (code === '') return <pre><code className={lang === undefined ? undefined : `language-${lang}`} /></pre>
  return <CodeBlock code={`${code}\n`} lang={lang} streaming={streaming} {...labels} />
}

// The development SDK predates HOC slots and the corresponding Host primitives.
const fenceSlot = 'conversation.chat.markdown.fence'
type FenceLayerProps = MarkdownDelegateFenceInfo & { children: ReactNode; t: ChatViewSlotProps['t'] }
type RenderFence = (name: typeof fenceSlot, owner: MarkdownDelegateFenceInfo, options: { entryKey: string; children: ReactNode }) => ReactNode

/** Keep Modern's code chain (including OpenUI) as the innermost presenter. */
export function markdownFenceRenderer(renderSlot: ChatViewSlotProps['renderSlot']) {
  const render = renderSlot as typeof renderSlot & RenderFence
  return (fence: MarkdownDelegateFenceInfo, children: ReactNode) => render(fenceSlot, fence, { entryKey: fence.lang, children })
}

/** Only the 0.3.0 renderer accepts language-keyed HOC registrations. */
export function registerMarkdownFences(ctx: Context): boolean {
  if (!hasV030Contracts(hostReleaseVersion(ctx))) return false
  const { FenceCodeBlock, FenceMathBlock } = hostPrimitives as typeof hostPrimitives & {
    FenceCodeBlock: ComponentType<{ lang: string; code: string; streaming: boolean; labels: MarkdownCodeLabels; diff: boolean }>
    FenceMathBlock: ComponentType<{ code: string }>
  }
  const slots = ctx.slots as typeof ctx.slots & {
    inject(name: typeof fenceSlot, register: () => () => void): void
    register(options: { name: typeof fenceSlot; key: string; id: string; locale: typeof NS }, layer: ComponentType<FenceLayerProps>): () => void
  }
  for (const key of ['math', 'diff', 'patch']) {
    slots.inject(fenceSlot, () => slots.register({
      name: fenceSlot, key, id: `@iroha1145/dsh-modern-ui/fence/${key}`, locale: NS,
    }, ({ lang, code, streaming, t, children }: FenceLayerProps) => {
      if (key === 'math') return streaming ? children : <FenceMathBlock code={code} />
      return <FenceCodeBlock lang={lang} code={code} streaming={streaming} labels={markdownLabels(t).code} diff />
    }))
  }
  return true
}
