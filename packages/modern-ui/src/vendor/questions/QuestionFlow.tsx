// Derived from the patched ui-user-questions QuestionComposer (MIT); see package LICENSE.
import {
  useEffect, useId, useMemo, useRef, useState,
  type ChangeEvent, type FocusEvent, type KeyboardEvent,
} from 'react'
import clsx from 'clsx'
import {
  Button, IconCheckOutlineRegular, IconChevronDownOutlineRegular,
  IconChevronRightOutlineRegular, IconChevronUpOutlineRegular, IconCloseOutlineRegular,
  IconEditOutlineRegular, MarkdownText, Tooltip,
} from '@iroha1145/dsh-modern-ui/primitives'
import { IconChevronLeftOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import type { QuestionAnswer, QuestionComposerProps, PendingQuestion } from '@deepseek-ai/dsh-client-ui-user-questions/client'
import type { QuestionDraftAnswer, QuestionDraftProgress } from './draft-types.ts'
import type { FoldLabels, TextDisclosureLabels } from '../../presentation-parity.ts'
type QuestionCardSnapshot = ReturnType<PendingQuestion['snapshot']> & {
  /**
   * Host-enforced expiry of a blocking request, published from 0.3.0-rc.3 on; the build SDK predates it.
   * Only the Host can cancel or expire it, and `hold` asks the Host to disable it for good.
   */
  readonly autoReject?: { readonly remainingMs: number; readonly hold: () => void }
}
import css from './QuestionComposer.module.css'

/**
 * Displayed feedback: validation feedback is stored as a dictionary KEY and
 * translated at render, so already-shown feedback follows a locale switch;
 * runtime failure messages (finished strings from the wire) pass through
 * verbatim.
 */
type Feedback = { key: 'error.incomplete' | 'error.unanswered' | 'error.unavailable' | 'error.resubmit' | 'status.sent' } | { text: string }

/** A removed card can remain mounted until the composer seat updates. */
const REMOVED_CARD: QuestionCardSnapshot = {
  state: 'open', waitState: 'counting', countdown: undefined, channel: 'none', closed: true,
}

/** Long copy the user expanded on one question: the question itself or an option description by index. */
interface ExpandedCopy {
  /** Index of the question the expansions belong to. */
  readonly index: number
  /** Expanded copy of that question: `'question'` or an option index. */
  readonly copies: ReadonlySet<'question' | number>
}

const NOTHING_EXPANDED: ExpandedCopy['copies'] = new Set()

/**
 * Split the conventional recommendation suffix without changing the answer value.
 * @param label - Original option label returned if selected.
 * @returns Display label plus recommendation state.
 */
export function parseRecommendedLabel(label: string): { label: string; recommended: boolean } {
  const suffix = /\s*(?:\((?:recommended|推荐)\)|（(?:recommended|推荐)）)\s*$/i
  return suffix.test(label)
    ? { label: label.replace(suffix, ''), recommended: true }
    : { label, recommended: false }
}

/** Only a marked first choice is an implicit draft; the user still submits it. */
function recommendedFirstOption(question: PendingQuestion['questions'][number]): string | undefined {
  const label = question.options?.[0]?.label
  return label !== undefined && parseRecommendedLabel(label).recommended ? label : undefined
}

/** Accept persisted progress only when it still describes this question batch. */
function isQuestionDraftProgress(value: unknown, questionCount: number): value is QuestionDraftProgress {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const progress = value as Record<string, unknown>
  if (typeof progress.index !== 'number' || !Number.isInteger(progress.index)
    || progress.index < 0 || progress.index >= questionCount
    || !Array.isArray(progress.drafts) || progress.drafts.length !== questionCount
    || (progress.wait !== undefined && progress.wait !== 'editing' && progress.wait !== 'waiting')) return false
  return progress.drafts.every((item: unknown) => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return false
    const draft = item as Record<string, unknown>
    return Array.isArray(draft.selected) && draft.selected.every((label: unknown) => typeof label === 'string')
      && typeof draft.custom === 'string' && typeof draft.skipped === 'boolean'
  })
}

/** The free-text answer field shared by both question variants. */
interface AnswerFieldProps {
  /** Visual variant: the custom row's inline column or the optionless question's framed block. */
  variant: 'inline' | 'block'
  /** Current draft text. */
  value: string
  /** The current question heading, which names the field. */
  labelledBy: string
  /** Empty-field prompt. */
  placeholder: string
  /** Whether a submission in flight has frozen the field. */
  disabled: boolean
  /** Whether this field takes focus on mount. */
  autoFocus?: boolean
  /** Called when the field takes focus. */
  onFocus?: () => void
  /** Called with each edit of the draft. */
  onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void
  /** Continue the flow after an ordinary Enter. */
  onConfirm: () => void
}

/**
 * Auto-growing free-text answer: a textarea, so a long answer soft-wraps and
 * Shift+Enter breaks a line, over a hidden mirror that owns the height.
 *
 * The mirror renders the draft plus a trailing newline in normal flow and so
 * sizes the grid row (counting rows by '\n' cannot see soft wraps); the
 * textarea shares that one cell and stretches to it, and `rows={1}` keeps the
 * control's own intrinsic height out of the row sizing so the mirror alone
 * decides. Past the mirror's cap the textarea scrolls itself — it is the only
 * scrollport in the stack, there being no second glyph layer to keep aligned.
 * Mirror and textarea MUST share font, line-height, padding and wrapping rules
 * or the two heights diverge.
 *
 * @param props - visual variant, draft text, and the field's event handlers.
 * @returns The mirrored auto-growing field.
 */
function AnswerField(props: AnswerFieldProps) {
  const compositionEndAt = useRef<number | null>(null)
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key !== 'Enter' || event.shiftKey || event.defaultPrevented) return
    const native = event.nativeEvent
    // Safari can deliver compositionend before its confirming keydown.
    // Compare event timestamps so a busy main thread cannot widen the guard.
    const endAt = compositionEndAt.current
    if (native.isComposing || Reflect.get(native, 'keyCode') === 229) return
    event.preventDefault()
    if (endAt !== null && Math.abs(native.timeStamp - endAt) < 50) return
    props.onConfirm()
  }
  return (
    <div className={clsx(css.field, props.variant === 'inline' ? css.customInline : css.customBlock)}>
      <div aria-hidden className={css.fieldMirror}>{`${props.value}\n`}</div>
      <textarea
        autoFocus={props.autoFocus}
        aria-labelledby={props.labelledBy}
        className={css.fieldInput}
        value={props.value}
        disabled={props.disabled}
        rows={1}
        placeholder={props.placeholder}
        onFocus={props.onFocus}
        onChange={props.onChange}
        onCompositionEnd={event => { compositionEndAt.current = event.nativeEvent.timeStamp }}
        onKeyDown={onKeyDown}
      />
    </div>
  )
}

export type QuestionPresentationProps = Pick<QuestionComposerProps, 'matched' | 't' | 'useStore' | 'useQuestionCard' | 'actions'> & { foldLabels: FoldLabels; textLabels: TextDisclosureLabels }

export function QuestionPresentation({ matched, ...props }: QuestionPresentationProps) {
  return <QuestionFlow key={matched.key} pending={matched} {...props} />
}

/** Owned by the official `question` dictionaries since 0.3.0-rc.3, the first release that publishes `autoReject`. */
const REJECT_COUNTDOWN = 'wait.rejectCountdown' as Parameters<QuestionComposerProps['t']>[0]

type QuestionFlowProps =
  { pending: PendingQuestion; foldLabels: FoldLabels; textLabels: TextDisclosureLabels } & Pick<QuestionComposerProps, 't' | 'useStore' | 'useQuestionCard' | 'actions'>

function QuestionFlow({ pending, t, useStore, useQuestionCard, actions, foldLabels, textLabels }: QuestionFlowProps) {
  const descriptionIdPrefix = useId()
  const questions = pending.questions
  // A read-only card built from a settled call's transcript: the same panel
  // over the recorded answers, with nothing left to submit.
  const review = pending.review
  const markdownLabels = useMemo(() => ({
    code: { copyLabel: t('copy'), copiedLabel: t('copied'), toolbarLabels: { codeLabel: t('codeBlock.title'), wrapLabel: t('codeBlock.wrap'), unwrapLabel: t('codeBlock.unwrap'), ...foldLabels() } },
    footnotes: t('markdown.footnotes'),
  }), [t, foldLabels])
  const initialDrafts = useMemo<QuestionDraftAnswer[]>(() => {
    // Recorded answers echo the question ids rather than their order.
    const recorded = new Map((review ?? []).map(answer => [answer.id, answer]))
    return questions.map((item) => {
      const answer = recorded.get(item.id)
      const custom = answer?.custom ?? ''
      const recommended = review === undefined ? recommendedFirstOption(item) : undefined
      return {
        selected: answer === undefined && recommended !== undefined ? [recommended] : [...answer?.selected ?? []],
        custom,
        // A recorded answer with no selection and no custom text was skipped.
        skipped: answer !== undefined && answer.selected.length === 0 && custom === '',
      }
    })
  }, [questions, review])
  const stored = useStore(state => state.progressByRequest[pending.key])
  const validStored = isQuestionDraftProgress(stored, questions.length) ? stored : undefined
  // A review card renders the record itself, so a draft its live card left
  // behind can never surface as an answer; only the page position is restored.
  const storedProgress = review === undefined ? validStored : undefined
  const index = validStored?.index ?? 0
  const drafts = storedProgress?.drafts ?? initialDrafts
  const restoredWait = storedProgress?.wait
    ?? (storedProgress?.drafts.some((item, itemIndex) =>
      item.selected.length !== initialDrafts[itemIndex]?.selected.length
      || item.selected.some((label, labelIndex) => label !== initialDrafts[itemIndex]?.selected[labelIndex])
      || item.custom !== '' || item.skipped) === true
      ? 'editing' : undefined)
  const [busy, setBusy] = useState<'answer' | 'cancel' | null>(null)
  const [error, setError] = useState<Feedback | null>(null)
  const card: QuestionCardSnapshot = useQuestionCard(pending.key, snapshot => snapshot ?? REMOVED_CARD)
  const canSubmit = card.channel !== 'none'
  // The answer surface freezes while a submission is in flight, and for good on
  // a review card: its call has already settled.
  const locked = busy !== null || review !== undefined
  // A waterfall submission is only "sent": the gateway drops an outcome that
  // arrives after another Client settled the event, without telling anyone.
  // The draft therefore survives until the projection closes the card, and a
  // card that flips to continued while a submission is in flight re-arms the
  // controls so the same draft can go through the Remote path. A dropped
  // cancellation re-arms them without asking for a resubmission: nothing the
  // reader wrote was lost, and the continued card already says it can still be
  // answered.
  const sentVia = useRef<'answer' | 'cancel' | null>(null)
  const submission = useRef<symbol | null>(null)
  useEffect(() => () => { submission.current = null }, [])
  useEffect(() => {
    if (sentVia.current === null || card.state !== 'continued') return
    const sent = sentVia.current
    sentVia.current = null
    submission.current = null
    setBusy(null)
    setError(sent === 'answer' ? { key: 'error.resubmit' } : null)
  }, [card.state])
  useEffect(() => {
    if (card.closed) actions.clear(pending.key)
  }, [actions, card.closed, pending.key])
  useEffect(() => {
    actions.prune(pending.liveKeys())
  }, [actions, pending])
  const waitDisposition = useRef<'editing' | 'waiting' | undefined>(restoredWait)
  useEffect(() => {
    if (waitDisposition.current === 'waiting') pending.takeTime()
    if (waitDisposition.current === 'editing') pending.engage()
  }, [pending])
  // The countdown belongs to the carrier, not to this component: the user can
  // close the panel and reopen it from the tool call row, and a timer that died
  // with the mount would leave the tool call waiting past its deadline.
  const countdown = card.countdown
  // Collapsed to the header strip so the conversation above stays readable
  // while the user decides; answer drafts live in the Session store above.
  const [minimized, setMinimized] = useState(false)
  // The free-form textarea autofocuses on first presentation; re-expanding a
  // collapsed question must not steal focus from the expand toggle back into
  // the input, so focus is granted once per question index.
  const focusedQuestions = useRef(new Set<number>())
  const answerSurface = useRef<HTMLDivElement>(null)
  // Every navigation write stays in bounds and drafts mirrors questions 1:1.
  // oxlint-disable-next-line typescript/no-non-null-assertion
  const question = questions[index]!
  // oxlint-disable-next-line typescript/no-non-null-assertion
  const draft = drafts[index]!
  const hasOptions = (question.options?.length ?? 0) > 0
  // CSS decides which copy is clipped; only the user's expansions are state,
  // and they apply only while their question is the one shown.
  const [expandedCopy, setExpandedCopy] = useState<ExpandedCopy>({ index, copies: NOTHING_EXPANDED })
  const expanded = expandedCopy.index === index ? expandedCopy.copies : NOTHING_EXPANDED

  const questionToggleLabel = textLabels()[expanded.has('question') ? 'collapse' : 'expand']

  const toggleCopy = (copy: 'question' | number): void => {
    const copies = new Set(expanded)
    if (!copies.delete(copy)) copies.add(copy)
    setExpandedCopy({ index, copies })
  }

  const replaceProgress = (nextIndex: number, nextDrafts: QuestionDraftAnswer[]): void => {
    if (nextIndex !== index) {
      // Another question starts at its top with its long copy collapsed.
      if (answerSurface.current !== null) answerSurface.current.scrollTop = 0
      setExpandedCopy({ index: nextIndex, copies: NOTHING_EXPANDED })
    }
    actions.replace(pending.key, {
      index: nextIndex,
      drafts: nextDrafts,
      ...(waitDisposition.current === undefined ? {} : { wait: waitDisposition.current }),
    })
  }

  const takeTime = (): void => {
    waitDisposition.current = 'waiting'
    pending.takeTime()
    replaceProgress(index, drafts)
  }

  const engage = (): void => {
    if (waitDisposition.current !== undefined) return
    waitDisposition.current = 'editing'
    pending.engage()
  }

  const focusAnswerSurface = (event: FocusEvent<HTMLDivElement>): void => {
    if (!event.currentTarget.contains(event.relatedTarget)) pending.holdFocus()
  }

  const blurAnswerSurface = (event: FocusEvent<HTMLDivElement>): void => {
    if (!event.currentTarget.contains(event.relatedTarget)) pending.releaseFocus()
  }

  useEffect(() => {
    const release = (): void => { pending.releaseFocus() }
    const refocus = (): void => {
      if (waitDisposition.current === 'editing') {
        pending.engage()
        return
      }
      if (answerSurface.current?.contains(document.activeElement) === true) pending.holdFocus()
    }
    const visibilityChanged = (): void => { if (document.hidden) release(); else refocus() }
    window.addEventListener('blur', release)
    window.addEventListener('focus', refocus)
    document.addEventListener('visibilitychange', visibilityChanged)
    return () => {
      release()
      window.removeEventListener('blur', release)
      window.removeEventListener('focus', refocus)
      document.removeEventListener('visibilitychange', visibilityChanged)
    }
  }, [pending])

  const dismissFlow = (): void => {
    if (submission.current !== null) return
    // A tool-call-keyed panel only leaves the seat; nothing is sent and nothing
    // is persisted, and the tool call row brings it back.
    if (pending.dismissal === 'hide') {
      const attempt = Symbol('hide question')
      submission.current = attempt
      setBusy('cancel')
      void pending.dismiss().catch((cause: unknown) => {
        if (submission.current === attempt) setError({ text: cause instanceof Error ? cause.message : String(cause) })
      }).finally(() => {
        if (submission.current !== attempt) return
        submission.current = null
        setBusy(null)
      })
      return
    }
    if (!canSubmit) {
      setError({ key: 'error.unavailable' })
      return
    }
    setBusy('cancel')
    const attempt = Symbol('cancel question')
    submission.current = attempt
    setError(null)
    // A cancellation only travels through the waterfall.
    sentVia.current = 'cancel'
    void pending.dismiss()
      .catch((cause: unknown) => {
        if (submission.current !== attempt) return
        submission.current = null
        sentVia.current = null
        setBusy(null)
        setError({ text: cause instanceof Error ? cause.message : String(cause) })
      })
  }

  const updateDraft = (
    update: (current: QuestionDraftAnswer) => QuestionDraftAnswer,
    nextIndex = index,
  ): void => {
    engage()
    const nextDrafts = drafts.map((item, itemIndex) => itemIndex === index ? update(item) : item)
    replaceProgress(nextIndex, nextDrafts)
    setError(null)
  }

  const choose = (label: string): void => {
    updateDraft((current) => {
      if (question.multiSelect === true) {
        const selected = current.selected.includes(label)
          ? current.selected.filter(item => item !== label)
          : [...current.selected, label]
        return { ...current, selected, skipped: false }
      }
      return { selected: [label], custom: '', skipped: false }
    }, question.multiSelect !== true && index < questions.length - 1 ? index + 1 : index)
  }

  const answered = (item: QuestionDraftAnswer): boolean =>
    item.selected.length > 0 || item.custom.trim() !== ''

  const completed = (item: QuestionDraftAnswer): boolean => answered(item) || item.skipped

  const submitDrafts = (values: QuestionDraftAnswer[]): void => {
    if (submission.current !== null || review !== undefined) return
    const missing = values.findIndex(item => !completed(item))
    if (missing >= 0) {
      replaceProgress(missing, values)
      setError({ key: 'error.incomplete' })
      return
    }
    if (!canSubmit) {
      setError({ key: 'error.unavailable' })
      return
    }
    const answer: QuestionAnswer = {
      answers: questions.map((item, itemIndex) => {
        const value = values[itemIndex] as QuestionDraftAnswer
        if (value.skipped) return { id: item.id, selected: [] }
        const custom = value.custom.trim()
        return {
          id: item.id,
          selected: custom === '' || item.multiSelect === true ? value.selected : [],
          ...(custom === '' ? {} : { custom }),
        }
      }),
    }
    setBusy('answer')
    const attempt = Symbol('answer question')
    submission.current = attempt
    setError(null)
    // The external-store render can lag the carrier as a timed call continues.
    // Read the channel used by answer() in this same event turn.
    const channel = pending.snapshot().channel
    sentVia.current = channel === 'waterfall' ? 'answer' : null
    void pending.answer(answer)
      .then(() => {
        if (submission.current !== attempt) return
        if (channel !== 'rpc') return
        sentVia.current = null
        setBusy(null)
        setError(null)
        void pending.dismiss().catch(() => {
          if (submission.current === attempt) setError({ key: 'status.sent' })
        }).finally(() => {
          if (submission.current === attempt) submission.current = null
        })
      })
      .catch((cause: unknown) => {
        if (submission.current !== attempt) return
        submission.current = null
        sentVia.current = null
        setBusy(null)
        setError({ text: cause instanceof Error ? cause.message : String(cause) })
      })
  }

  const continueFlow = (): void => {
    if (!answered(draft)) {
      setError({ key: 'error.unanswered' })
      return
    }
    if (index < questions.length - 1) {
      replaceProgress(index + 1, drafts)
      setError(null)
      return
    }
    submitDrafts(drafts)
  }

  // Shared by the inline custom field and the optionless one: a multi-select
  // draft retains checked labels, while a single-select custom answer replaces
  // its selection. Enter continues the flow, Shift+Enter breaks a line.
  const draftCustom = (event: ChangeEvent<HTMLTextAreaElement>): void => {
    const value = event.target.value
    updateDraft(current => ({
      ...current,
      selected: question.multiSelect === true ? current.selected : [],
      custom: value,
      skipped: false,
    }))
  }

  const skipQuestion = (): void => {
    engage()
    const nextDrafts = drafts.map((item, itemIndex) => itemIndex === index
      ? { selected: [], custom: '', skipped: true }
      : item)
    replaceProgress(index < questions.length - 1 ? index + 1 : index, nextDrafts)
    setError(null)
    if (index < questions.length - 1) {
      return
    }
    submitDrafts(nextDrafts)
  }

  const questionHeadingId = `${descriptionIdPrefix}-question-${pending.key}-${String(index)}`
  return (
    <div className={css.frame} data-question-key={pending.key}>
      <section
        className={clsx(css.card, minimized && css.cardMinimized)}
        aria-labelledby={questionHeadingId}
        onMouseMove={card.autoReject?.hold}
        onFocusCapture={card.autoReject?.hold}
        onKeyDownCapture={card.autoReject?.hold}
      >
        <header className={css.header}>
          {(question.header !== undefined || minimized) && (
            <div className={css.headingBlock}>
              {question.header !== undefined && <div className={css.eyebrow}>{question.header}</div>}
              {minimized && (
                <h2 className={css.title} id={`${descriptionIdPrefix}-question-${pending.key}-${String(index)}`}>
                  {question.question}
                </h2>
              )}
            </div>
          )}
          <div className={css.headerActions}>
            {card.autoReject !== undefined && (
              <span className={css.waitStatus}>
                {t(REJECT_COUNTDOWN, { seconds: Math.ceil(card.autoReject.remainingMs / 1000) })}
              </span>
            )}
            {countdown !== undefined && card.waitState !== 'waiting' && card.waitState !== 'editing' && card.waitState !== 'continued' && (
              <span className={css.waitStatus}>
                {t(countdown.running ? 'wait.countdown' : 'wait.paused', {
                  seconds: Math.ceil(countdown.remainingMs / 1000),
                })}
              </span>
            )}
            {countdown !== undefined && card.waitState !== 'waiting' && card.waitState !== 'editing' && card.waitState !== 'continued' && (
              <Button variant="outline" className={css.waitButton} onClick={takeTime}>
                {t('wait.takeTime')}
              </Button>
            )}
            {card.state === 'continued' && <span className={css.waitStatus}>{t('wait.continued')}</span>}
            {/* A held or frozen countdown says so; a request that never carried
                one waits silently, as the blocking question always has. */}
            {countdown !== undefined && (card.waitState === 'waiting' || card.waitState === 'editing') && (
              <span className={css.waitStatus}>{t('wait.held')}</span>
            )}
            {review !== undefined && <span className={css.waitStatus}>{t('review.status')}</span>}
            <button
              type="button" className={css.iconButton}
              aria-label={t(minimized ? 'nav.maximize' : 'nav.minimize')}
              title={t(minimized ? 'nav.maximize' : 'nav.minimize')}
              aria-expanded={!minimized}
              disabled={busy !== null}
              onClick={() => { setMinimized(current => !current) }}
            >
              {minimized ? <IconChevronUpOutlineRegular /> : <IconChevronDownOutlineRegular />}
            </button>
            <button
              type="button" className={css.iconButton}
              aria-label={t(pending.dismissal === 'hide' ? 'nav.close' : 'nav.cancel')}
              title={t(pending.dismissal === 'hide' ? 'nav.close' : 'nav.cancel')}
              disabled={busy !== null} onClick={dismissFlow}
            >
              <IconCloseOutlineRegular />
            </button>
          </div>
        </header>

        {!minimized && (
          <>
            <div
              ref={answerSurface}
              className={css.body}
              data-question-scroll
              onFocusCapture={focusAnswerSurface}
              onBlurCapture={blurAnswerSurface}
            >
              <div className={css.questionTitle} data-expanded={expanded.has('question') || undefined}>
                <h2
                  className={clsx(css.title, css.titlePreview)}
                  id={questionHeadingId}
                >
                  {question.question}
                </h2>
                <Tooltip label={questionToggleLabel} side="top" portal>
                  <button
                    type="button"
                    className={clsx(css.iconButton, css.copyToggle, css.questionToggle)}
                    aria-label={questionToggleLabel}
                    aria-expanded={expanded.has('question')}
                    aria-controls={questionHeadingId}
                    aria-describedby={questionHeadingId}
                    onClick={() => { toggleCopy('question') }}
                  >
                    {expanded.has('question') ? <IconChevronUpOutlineRegular /> : <IconChevronDownOutlineRegular />}
                  </button>
                </Tooltip>
              </div>
              {question.detail !== undefined && (
                <div className={css.detail}><MarkdownText text={question.detail} labels={markdownLabels} /></div>
              )}
              <div className={css.options} role="group" aria-labelledby={questionHeadingId}>
                {(question.options ?? []).map((option, optionIndex) => {
                  const selected = draft.selected.includes(option.label)
                  const display = parseRecommendedLabel(option.label)
                  const hasDescription = option.description !== undefined && option.description.trim() !== ''
                  const descriptionExpanded = expanded.has(optionIndex)
                  const descriptionToggleLabel = textLabels()[descriptionExpanded ? 'collapse' : 'expand']
                  const descriptionId = `${descriptionIdPrefix}-question-${String(index)}-option-${String(optionIndex)}-description`
                  return (
                    <div
                      key={`${option.label}-${String(optionIndex)}`}
                      className={clsx(
                        css.optionRow,
                        !locked && css.optionRowInteractive,
                        selected && question.multiSelect !== true && css.optionSelected,
                      )}
                      data-option-row
                      data-expanded={descriptionExpanded || undefined}
                    >
                      <button
                        type="button"
                        className={css.option}
                        role={question.multiSelect === true ? 'checkbox' : undefined}
                        aria-checked={question.multiSelect === true ? selected : undefined}
                        aria-pressed={question.multiSelect === true ? undefined : selected}
                        aria-label={display.label}
                        aria-describedby={hasDescription ? descriptionId : undefined}
                        disabled={locked}
                        onClick={() => { choose(option.label) }}
                      >
                        {question.multiSelect === true
                          ? (
                            <span className={clsx(css.checkbox, selected && css.checkboxChecked)} aria-hidden="true">
                              {selected && <IconCheckOutlineRegular size={12} />}
                            </span>
                          )
                          : <span className={css.number}>{optionIndex + 1}</span>}
                        <span className={css.optionCopy}>
                          <span className={css.optionLine} data-option-line>
                            <span className={css.optionLabel}>{display.label}</span>
                            {display.recommended && (
                              <span className={css.badge}>{t('option.recommended')}</span>
                            )}
                          </span>
                          {hasDescription && (
                            <span id={descriptionId} className={css.description} data-option-description>
                              {option.description}
                            </span>
                          )}
                        </span>
                      </button>
                      {hasDescription && (
                        <Tooltip label={descriptionToggleLabel} side="top" portal>
                          <button
                            type="button"
                            className={clsx(css.iconButton, css.copyToggle, css.descriptionToggle)}
                            aria-label={descriptionToggleLabel}
                            aria-expanded={descriptionExpanded}
                            aria-controls={descriptionId}
                            aria-describedby={descriptionId}
                            onClick={() => { toggleCopy(optionIndex) }}
                          >
                            {descriptionExpanded ? <IconChevronUpOutlineRegular /> : <IconChevronDownOutlineRegular />}
                          </button>
                        </Tooltip>
                      )}
                    </div>
                  )
                })}

                {review !== undefined && draft.skipped && (
                  <p className={css.reviewNote}>{t('review.skipped')}</p>
                )}

                {/* A review card keeps the free-text field only when the
                    recorded answer used it; an empty disabled box with a
                    placeholder would read as somewhere to type. */}
                {(review === undefined || draft.custom !== '') && (hasOptions
                  ? (
                    <div
                      className={clsx(
                        css.customRow,
                        draft.custom !== '' && css.customRowActive,
                        question.multiSelect !== true && draft.selected.length > 0 && css.customRowYielded,
                      )}
                    >
                      {question.multiSelect === true
                        ? (
                          <span
                            className={clsx(css.checkbox, draft.custom !== '' && css.checkboxChecked)}
                            aria-hidden="true"
                          >
                            {draft.custom !== '' && <IconCheckOutlineRegular size={12} />}
                          </span>
                        )
                        : (
                          <span className={css.number} aria-hidden="true">
                            <IconEditOutlineRegular size={12} />
                          </span>
                        )}
                      <AnswerField
                        variant="inline"
                        value={draft.custom}
                        labelledBy={questionHeadingId}
                        disabled={locked}
                        placeholder={t('custom.placeholder')}
                        onChange={draftCustom}
                        onConfirm={continueFlow}
                      />
                    </div>
                  )
                  : (
                    <AnswerField
                      // A missing countdown does not imply an indefinite request:
                      // a timed request can still be awaiting its claim's first frame.
                      autoFocus={canSubmit && countdown === undefined && card.autoReject === undefined
                        && !locked && !focusedQuestions.current.has(index)}
                      variant="block"
                      value={draft.custom}
                      labelledBy={questionHeadingId}
                      disabled={locked}
                      placeholder={t('custom.placeholder')}
                      onFocus={() => { focusedQuestions.current.add(index) }}
                      onChange={draftCustom}
                      onConfirm={continueFlow}
                    />
                  ))}
              </div>
            </div>

            <footer className={css.footer}>
              <div className={css.pager}>
                <button
                  type="button" className={css.iconButton} aria-label={t('nav.prev')}
                  disabled={index === 0 || busy !== null}
                  onClick={() => { replaceProgress(index - 1, drafts); setError(null) }}
                >
                  <IconChevronLeftOutlineRegular />
                </button>
                <span className={css.progress}>{index + 1} / {questions.length}</span>
                <button
                  type="button" className={css.iconButton} aria-label={t('nav.next')}
                  disabled={index === questions.length - 1 || busy !== null}
                  onClick={() => { replaceProgress(index + 1, drafts); setError(null) }}
                >
                  <IconChevronRightOutlineRegular />
                </button>
              </div>
              <div className={css.feedback} role="status">
                {error === null ? null : 'key' in error ? t(error.key) : error.text}
              </div>
              {/* A review card has nothing to send: the pager alone walks the record. */}
              {review === undefined && (
                <div className={css.footerActions}>
                  <Button variant="outline" disabled={busy !== null} onClick={skipQuestion}>
                    {t('action.skip')}
                  </Button>
                  <Button
                    variant="primary"
                    disabled={busy !== null || !answered(draft) || (index === questions.length - 1 && !canSubmit)}
                    onClick={continueFlow}
                  >
                    {busy === 'answer'
                      ? t('submitting')
                      : index === questions.length - 1 ? t('submit') : t('action.next')}
                  </Button>
                </div>
              )}
            </footer>
          </>
        )}
      </section>
    </div>
  )
}
