/** Actual client plugin: observes published registries and contributes through standard slots. */
window.__ModuleLoader__.load({ id: 'modern-compat-browser-fixture', factory: require => {
  const React = require('react')
  const store = require('@deepseek-ai/dsh-client-store')
  const shared = Object.fromEntries(['react', 'react/jsx-runtime', 'react-dom', '@deepseek-ai/cordis', '@deepseek-ai/dsh-client-store', '@deepseek-ai/dsh-client-ui-slots', '@deepseek-ai/dsh-client-ui-renderer'].map(name => [name, require(name)]))
  return { inject: ['slots', 'locale', 'modules'], async apply(ctx) {
    const report = store.createSnapshotStore({ pending: true })
    let removeLabel
    const toggleLabel = () => {
      if (removeLabel) { removeLabel(); removeLabel = undefined; return }
      removeLabel = ctx.slots.inject('conversation.input.model.label', () => ctx.slots.register({ name: 'conversation.input.model.label', priority: -10 },
        ({ model }) => React.createElement('span', { 'data-compat-model-label': '' }, model.name + ' · Compatible label')))
    }
    ctx.effect(() => () => removeLabel?.())
    ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'compat-runtime-evidence' }, function RuntimeEvidence() {
      const value = React.useSyncExternalStore(report.subscribe, report.getSnapshot)
      return React.createElement(React.Fragment, null,
        React.createElement('output', { hidden: true, 'data-compat-client-report': '' }, JSON.stringify(value)),
        React.createElement('button', { type: 'button', 'data-compat-toggle-label': '', style: { position: 'fixed', top: 0, right: 0, zIndex: 10000 }, onClick: toggleLabel }, 'Compatibility label'))
    }))
    ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({ name: 'tool.call.toolview', key: 'compat_echo', priority: -10 },
      props => React.createElement('div', { 'data-compat-specific-tool': props.phase }, props.phase === 'result'
        ? props.block.content.filter(block => block.type === 'text').map(block => block.text).join('\n') : 'Compatibility tool running')))
    // Another plugin's own card for one of its questions, at the priority official Computer Use registers its cards.
    ctx.slots.inject('conversation.composer', () => ctx.slots.register({ name: 'conversation.composer', priority: -1,
      select: ({ pendingInteraction }) => pendingInteraction?.kind === 'question' && pendingInteraction.questions[0]?.id === 'compat-owned' ? pendingInteraction : null },
    ({ matched }) => React.createElement('button', { type: 'button', 'data-compat-owned-question': '',
      onClick: () => { void matched.answer({ answers: [{ id: 'compat-owned', selected: ['Keep'] }] }) } }, matched.questions[0].question)))
    if (/^0\.(?:3\.0(?:-rc\.(?:[2-9]|\d{2,}))?|4\.0(?:-rc\.\d+)?)$/.test(ctx.modules.manifest.release?.version ?? '')) {
      ctx.slots.inject('conversation.hero.frame', () => ctx.slots.register({ name: 'conversation.hero.frame', id: 'compat-home' },
        ({ hero, children }) => React.createElement(React.Fragment, null,
          React.createElement('span', { hidden: true, 'data-compat-home': String(hero) }), children)))
      ctx.slots.inject('conversation.input.placeholder', () => ctx.slots.register({ name: 'conversation.input.placeholder',
        select: ({ sessionId }) => sessionId ? { sessionId } : null },
      ({ sessionId }) => React.createElement('span', { 'data-compat-prompt': sessionId }, 'Compatibility prompt')))
      ctx.slots.inject('conversation.chat.markdown.fence', () => ctx.slots.register({ name: 'conversation.chat.markdown.fence', key: 'text', id: 'compat-code' },
        ({ lang, code, meta, streaming, children }) => React.createElement(React.Fragment, null,
          React.createElement('span', { hidden: true, 'data-compat-code': lang, 'data-meta': meta, 'data-streaming': String(streaming) }, code), children)))
      ctx.slots.inject('workspace.toast', () => ctx.slots.register({ name: 'workspace.toast', key: 'sessionIdCopied', priority: -10 },
        ({ kind, seq, dismissToast, renderFactorySlot }) => renderFactorySlot('workspace.toast.content', {
          seq, text: `Compatibility notice: ${kind} #${seq}`, tone: 'success', holdMs: 10000, onDone: dismissToast,
          actions: [{ label: 'Dismiss compatibility notice', onClick: dismissToast }],
        })))
      ctx.slots.inject('conversation.chat.user-actions', () => ctx.slots.register({ name: 'conversation.chat.user-actions', id: 'compat-user-action' },
        function UserAction({ sessionId, messageId, useChat }) {
          const nodes = useChat(chat => chat.nodes)
          const found = [...nodes.values()].some(node => node.kind === 'user' && node.data.messageId === messageId)
          return React.createElement('span', { hidden: true, 'data-compat-user-action': found && messageId != null ? sessionId : '' })
        }))
      ctx.slots.inject('conversation.chat.user.before', () => ctx.slots.register({ name: 'conversation.chat.user.before',
        select: owner => owner.kind === 'user' && owner.source?.kind === 'user' ? {} : null },
      () => React.createElement('span', { hidden: true, 'data-compat-user-before': '' })))
      ctx.slots.inject('sidebar.panellist.trailing', () => ctx.slots.register({ name: 'sidebar.panellist.trailing', id: 'schedules' },
        () => React.createElement('span', { hidden: true, 'data-compat-panel-trailing': '' })))
    }
    const identities = {}
    for (const [name, value] of Object.entries(shared)) {
      const module = ctx.modules.manifest.modules.find(row => row.id === name)
      identities[name] = { sameExports: value === await ctx.modules.import(name, '', {}),
        runtimeVersion: typeof value.version === 'string' ? value.version : null,
        source: module ? { kind: 'official-client-module', url: module.url, revision: module.rev }
          : { kind: 'official-frontend-bootstrap', release: ctx.modules.manifest.release } }
    }
    const snapshot = () => ({ pending: false, shared: identities,
      modules: [...ctx.modules.loadCache.values()].map(row => ({ id: row.id, edges: [...row.edges] })),
      manifest: ctx.modules.manifest, entries: ctx.modules.entries.state.getSnapshot(),
      slots: Object.fromEntries(['conversation.chat.assistant-actions', 'conversation.chat.turnTail', 'conversation.input.model.label', 'tool.call.toolview', 'conversation.input.plan'].map(name =>
        [name, ctx.slots.entries(name).map(entry => ({ ...entry.options, locale: entry.locale, registrant: entry.registrant }))])) })
    report.set(snapshot())
    ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({ name: 'conversation.composer.dock', id: 'compat-session-evidence', order: 100 },
      function SessionEvidence({ useChat, sessionId }) {
        const chat = useChat(value => value)
        const processes = [...new Map(chat.order.map(key => chat.nodes.processSource(key).getSnapshot()).filter(Boolean).map(row => [row.turn, row])).values()]
        return React.createElement('output', { hidden: true, 'data-compat-session-report': '' }, JSON.stringify({ sessionId,
          navigation: chat.navigation.items(), processes, order: chat.order, nodes: chat.order.map(key => {
            const node = chat.nodes.get(key)
            return { key, kind: node?.kind, anchorSeq: node?.anchorSeq }
          }) }))
      }))
    ctx.on('slots/changed', () => report.set(snapshot()))
  } }
} })
