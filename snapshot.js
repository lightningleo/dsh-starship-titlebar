/**
 * Read-only derivation of the FIT starship bridge telemetry from live DSH
 * session state. This module has no filesystem, network, or persistence
 * access: the Host route passes the live `sessions` and `agents` maps in.
 */

/** Fixed five-member roster supplied by the accepted FIT team setup. */
export const ROSTER = Object.freeze([
  Object.freeze({
    key: 'lead',
    agentName: 'lead',
    callsign: '天枢',
    title: '设总 Agent',
    duty: '总控与用户唯一接口',
    hints: ['lead', 'ManagerAgent', '天枢'],
  }),
  Object.freeze({
    key: 'calc-draw',
    agentName: 'calc-draw',
    callsign: '玄工',
    title: '计算与系统设计 Agent',
    duty: '计算书、系统图、暖通提资与接力站',
    hints: ['calc-draw', 'CalcDrawAgent', '玄工'],
  }),
  Object.freeze({
    key: 'review',
    agentName: 'review',
    callsign: '明鉴',
    title: '审核员 Agent',
    duty: '独立审核、脚本复算、一票否决',
    hints: ['review', 'ReviewAgent', '明鉴'],
  }),
  Object.freeze({
    key: 'translator',
    agentName: 'translator',
    callsign: '通译',
    title: '翻译员 Agent',
    duty: '仅翻译冻结版',
    hints: ['translator', 'TranslatorAgent', '通译'],
  }),
  Object.freeze({
    key: 'ppt',
    agentName: 'ppt',
    callsign: '星幕',
    title: '汇报／PPT Agent',
    duty: '基于冻结版与译文制作汇报',
    hints: ['ppt', 'PPTAgent', '星幕'],
  }),
])

/** FIT gate labels used when a task subject carries a STAGE prefix. */
export const STAGES = Object.freeze([
  Object.freeze({ index: 0, name: '需求确认' }),
  Object.freeze({ index: 1, name: '计算与系统图' }),
  Object.freeze({ index: 2, name: '独立审核与冻结' }),
  Object.freeze({ index: 3, name: '英文翻译' }),
  Object.freeze({ index: 4, name: 'PPT 生成' }),
  Object.freeze({ index: 5, name: '最终复审与交付' }),
])

const WAIT_TOOLS = new Map([
  ['wait_agent', '等待成员消息'],
  ['ask_user_question', '等待用户回复'],
  ['user_questions', '等待用户回复'],
])
const SUMMARY_LENGTH = 118
const FEED_LIMIT = 10
const MAX_TASKS = 60
const COMPLETION_MERGE_WINDOW_MS = 10_000

const TASK_NUMBER = /^task-(\d+)$/

function get(map, id) {
  if (id === null || id === undefined) return undefined
  try {
    return typeof map?.get === 'function' ? map.get(id) : undefined
  } catch {
    return undefined
  }
}

function taskNumber(id) {
  const match = TASK_NUMBER.exec(String(id ?? ''))
  return match === null ? -1 : Number(match[1])
}

function latestByNumber(items) {
  return [...items].sort((a, b) => taskNumber(b.id) - taskNumber(a.id) || String(b.id).localeCompare(String(a.id)))[0]
}

function contentText(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .filter(block => block && block.type === 'text' && typeof block.text === 'string')
    .map(block => block.text)
    .join('\n')
}

function stripMarkdown(text) {
  return String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/```[a-zA-Z0-9_-]*\n?/g, '')
    .replace(/`{1,3}/g, '')
    .replace(/\*\*|__/g, '')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function clip(text, max = SUMMARY_LENGTH) {
  const value = String(text ?? '').trim()
  if (value.length <= max) return value
  return `${value.slice(0, Math.max(0, max - 1)).trimEnd()}…`
}

function summarizeAgentText(text) {
  let body = stripMarkdown(text)
  body = body.replace(/^Agent\s+[^\s:]+(?:\s*\/\s*\S+)?\s+sent a message:\s*/i, '')
  const closingAt = body.lastIndexOf('Its closing message:')
  if (closingAt !== -1) body = body.slice(closingAt + 'Its closing message:'.length).trim()
  return clip(body)
}

function normalizeTask(task) {
  const subject = String(task?.subject ?? '')
  return {
    id: String(task?.id ?? ''),
    revision: Number(task?.revision ?? 0),
    subject,
    description: typeof task?.description === 'string' ? task.description : '',
    status: String(task?.status ?? 'pending'),
    ownerName: typeof task?.ownerName === 'string' ? task.ownerName : undefined,
    ownerId: typeof task?.ownerId === 'string' ? task.ownerId : undefined,
    blockedBy: Array.isArray(task?.blockedBy) ? task.blockedBy.map(String) : [],
    writeScopes: Array.isArray(task?.writeScopes) ? task.writeScopes.map(String) : [],
    stage: parseTaskStage(subject),
  }
}

function parseTaskStage(subject) {
  const match = /^\s*STAGE\s*(\d+)(?:\s*[-_.]\s*(\d+))?/i.exec(subject)
  if (match !== null) {
    const index = Number(match[1])
    const suffix = match[2] === undefined ? '' : `-${match[2]}`
    return {
      index,
      code: `STAGE ${index}${suffix}`,
      name: STAGES.find(stage => stage.index === index)?.name ?? '未登记阶段',
      known: STAGES.some(stage => stage.index === index),
    }
  }
  const prefix = subject.split(/[｜|]/)[0]?.trim() ?? ''
  if (/^ROLE-INIT\b/i.test(prefix)) {
    return { index: null, code: 'ROLE-INIT', name: '角色初始化', known: false }
  }
  return {
    index: null,
    code: clip(prefix || 'TASK', 18),
    name: '',
    known: false,
  }
}

function foldTasks(rootEvents, rootId) {
  const byId = new Map()
  for (const event of rootEvents) {
    if (event?.type !== 'team/task') continue
    if (event.data?.teamId !== undefined && event.data.teamId !== rootId) continue
    const task = event.data?.task
    if (task === null || typeof task !== 'object' || typeof task.id !== 'string') continue
    byId.set(task.id, normalizeTask(task))
  }
  const tasks = [...byId.values()].filter(task => task.status !== 'deleted')
  const statusById = new Map(tasks.map(task => [task.id, task.status]))
  for (const task of tasks) {
    const blockers = task.blockedBy.map(id => statusById.get(id))
    task.ready = blockers.every(status => status === 'completed')
  }
  return tasks
}

function foldCatalog(rootEvents) {
  const byName = new Map()
  for (const event of rootEvents) {
    if (event?.type !== 'subagent/catalog') continue
    const name = event.data?.name
    if (typeof name !== 'string' || name.length === 0) continue
    const childId = event.data?.childId
    if (typeof childId !== 'string' || childId.length === 0) continue
    byName.set(name, {
      childId,
      label: typeof event.data?.label === 'string' ? event.data.label : '',
      createdAt: event.data?.childCreatedAt ?? null,
      seq: event.seq,
    })
  }
  return byName
}

function resolveRoot(requestedId, sessions, agents) {
  let current = requestedId
  const seen = new Set()
  for (let depth = 0; depth < 32; depth++) {
    if (seen.has(current)) break
    seen.add(current)
    const session = get(sessions, current) ?? get(agents, current)?.session
    const parent = session?.header?.parentSession
    if (typeof parent !== 'string' || parent.length === 0) break
    current = parent
  }
  return current
}

function chooseTask(member, sessionId, tasks, isLead) {
  const owned = tasks.filter(task =>
    (task.ownerName !== undefined && task.ownerName === member.agentName)
    || (sessionId !== null && task.ownerId !== undefined && task.ownerId === sessionId))
  const inProgress = latestByNumber(owned.filter(task => task.status === 'in_progress'))
  if (inProgress !== undefined) return { task: inProgress, role: 'active' }
  const pendingOwned = latestByNumber(owned.filter(task => task.status === 'pending'))
  if (pendingOwned !== undefined) return { task: pendingOwned, role: 'waiting' }
  const completed = latestByNumber(owned.filter(task => task.status === 'completed'))

  if (isLead) {
    const globalInProgress = latestByNumber(tasks.filter(task => task.status === 'in_progress'))
    if (globalInProgress !== undefined) return { task: globalInProgress, role: 'observed' }
    const globalPending = latestByNumber(tasks.filter(task => task.status === 'pending'))
    if (globalPending !== undefined) return { task: globalPending, role: 'observed' }
    return completed === undefined ? { task: undefined, role: 'none' } : { task: completed, role: 'last_completed' }
  }

  if (completed === undefined) {
    const mentioned = latestByNumber(tasks.filter(task => {
      if (task.status !== 'pending') return false
      const haystack = `${task.subject} ${task.description ?? ''}`.toLowerCase()
      return member.hints.some(hint => haystack.includes(hint.toLowerCase()))
    }))
    if (mentioned !== undefined) return { task: mentioned, role: 'assigned_pending' }
  }
  return completed === undefined ? { task: undefined, role: 'none' } : { task: completed, role: 'last_completed' }
}

function analyzeEvents(events, agent) {
  const pendingCalls = new Map()
  let lastTurn = null
  let lastTurnStartSeq = -1
  let turnEnd = null
  let inboxSeq = -1
  let inboxTarget = null
  let approvalAskedSeq = -1
  let approvalDecidedSeq = -1
  let assistantSeen = false
  let agentError = null
  let latestEvent = null

  for (const event of events) {
    if (event === null || typeof event !== 'object' || typeof event.type !== 'string') continue
    latestEvent = event
    switch (event.type) {
      case 'agent/inbox/spliced': {
        const inserted = Array.isArray(event.data?.inserted) ? event.data.inserted.length : 0
        if (inserted > 0) {
          inboxSeq = event.seq
          inboxTarget = event.data?.target ?? null
        } else if ((event.data?.removedCount ?? 0) > 0 && inboxSeq <= event.seq) {
          inboxSeq = -1
          inboxTarget = null
        }
        break
      }
      case 'turn/start': {
        if (Number.isFinite(event.data?.turn)) lastTurn = event.data.turn
        lastTurnStartSeq = event.seq
        inboxSeq = -1
        inboxTarget = null
        break
      }
      case 'turn/end': {
        const reason = event.data?.reason
        turnEnd = {
          seq: event.seq,
          time: event.time,
          kind: typeof reason?.kind === 'string' ? reason.kind : 'unknown',
          reason,
        }
        pendingCalls.clear()
        break
      }
      case 'tool/call': {
        if (event.data?.callId) {
          pendingCalls.set(event.data.callId, {
            name: typeof event.data.name === 'string' ? event.data.name : 'tool',
            seq: event.seq,
            time: event.time,
          })
        }
        break
      }
      case 'tool/result': {
        const callId = event.data?.message?.toolCallId ?? event.data?.toolCallId
        if (callId) pendingCalls.delete(callId)
        break
      }
      case 'approval/asked': {
        approvalAskedSeq = event.seq
        break
      }
      case 'approval/decided': {
        approvalDecidedSeq = event.seq
        break
      }
      case 'assistant/message': {
        assistantSeen = true
        break
      }
      case 'agent/error': {
        const error = event.data?.error
        agentError = typeof error?.message === 'string'
          ? error.message
          : typeof error === 'string' ? error : 'Agent 运行错误'
        break
      }
      default:
        break
    }
  }

  const approvalPending = approvalAskedSeq >= 0
    && approvalAskedSeq > approvalDecidedSeq
    && (turnEnd === null || approvalAskedSeq > turnEnd.seq)
  const inboxWaiting = !approvalPending
    && inboxSeq >= 0
    && inboxTarget === 'next-turn'
    && inboxSeq > lastTurnStartSeq
  const pendingList = [...pendingCalls.values()].sort((a, b) => a.seq - b.seq)

  return {
    running: agent?.status === 'running',
    lastTurn,
    turnEnd,
    inboxWaiting,
    approvalPending,
    pendingCalls: pendingList,
    assistantSeen,
    agentError,
    latestEvent,
    lastTurnStartSeq,
  }
}

function failureDetail(reason, fallback) {
  const error = reason?.error
  if (typeof error?.message === 'string' && error.message.trim() !== '') {
    return clip(stripMarkdown(error.message), 84)
  }
  if (typeof reason?.message === 'string' && reason.message.trim() !== '') {
    return clip(stripMarkdown(reason.message), 84)
  }
  return fallback
}

function shortPath(value) {
  const parts = String(value ?? '').split(/[\\/]+/).filter(Boolean)
  return parts.slice(-2).join('/')
}

function actionSummary(name, args) {
  const text = (value, max = 86) => clip(stripMarkdown(typeof value === 'string' ? value : String(value ?? '')), max)
  switch (name) {
    case 'send_message':
      return `→ ${text(args.agent ?? args.target ?? args.recipient ?? '成员', 24)}：${text(args.message ?? args.description ?? '', 62)}`.trim()
    case 'team_task_get':
      return `读取 ${text(args.task_id ?? '任务', 28)}`
    case 'team_task_update':
      return `${text(args.action ?? '更新', 16)} ${text(args.task_id ?? args.id ?? '任务', 28)}`
    case 'team_task_create':
      return `新建任务：${text(args.subject ?? '', 64)}`.trim()
    case 'read':
      return `读取 ${text(shortPath(args.file_path ?? args.path ?? ''), 68)}`.trim()
    case 'write':
    case 'edit':
      return `写入 ${text(shortPath(args.file_path ?? args.path ?? ''), 68)}`.trim()
    case 'apply_patch': {
      const input = typeof args.input === 'string' ? args.input : ''
      const files = [...input.matchAll(/\*\*\* (?:Add|Update|Delete) File: ([^\r\n]+)/g)].map(match => shortPath(match[1]))
      if (files.length > 0) return `补丁 ${files.slice(0, 2).join('、')}${files.length > 2 ? ` 等 ${files.length} 个文件` : ''}`
      return text(args.description ?? '应用变更', 78)
    }
    case 'pwsh':
    case 'bash':
      return text(args.description ?? args.command ?? '执行终端命令', 78)
    case 'subagent':
    case 'subagent_fork':
      return `委派子任务：${text(args.description ?? args.name ?? '', 62)}`.trim()
    case 'present':
      return `交付 ${Array.isArray(args.files) ? args.files.length : 0} 个文件`
    default: {
      const candidate = args.description ?? args.purpose ?? args.title ?? args.subject ?? args.name
        ?? args.file_path ?? args.path ?? args.command ?? args.query ?? args.id
      return candidate !== undefined && candidate !== null && String(candidate).length > 0
        ? text(candidate, 80)
        : ''
    }
  }
}

/**
 * Compact, reasoning-free tool telemetry for one member. Only tool names,
 * short argument summaries, completion state, and timestamps are derived;
 * assistant reasoning/text is never read here.
 */
function collectActions(events, limit = 8) {
  const calls = new Map()
  const ordered = []
  for (const event of events) {
    if (event?.type === 'tool/call') {
      const callId = event.data?.callId
      if (typeof callId !== 'string' || callId.length === 0) continue
      let args = {}
      try {
        const parsed = JSON.parse(typeof event.data?.arguments === 'string' ? event.data.arguments : '{}')
        if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) args = parsed
      } catch { args = {} }
      const name = typeof event.data?.name === 'string' ? event.data.name : 'tool'
      const entry = {
        callId,
        name,
        summary: actionSummary(name, args),
        status: 'running',
        time: Number(event.time) || 0,
        durationMs: null,
      }
      calls.set(callId, entry)
      ordered.push(entry)
    } else if (event?.type === 'tool/result') {
      const callId = event.data?.message?.toolCallId ?? event.data?.toolCallId
      const entry = typeof callId === 'string' ? calls.get(callId) : undefined
      if (entry === undefined) continue
      const failed = event.data?.error !== undefined || event.data?.message?.isError === true
      entry.status = failed ? 'error' : 'ok'
      const finished = Number(event.time)
      if (Number.isFinite(finished) && entry.time > 0) entry.durationMs = Math.max(0, finished - entry.time)
    }
  }
  const actions = ordered
    .filter(entry => entry.name !== 'wait_agent' || entry.status !== 'running')
    .slice(-limit)
    .reverse()
    .map(({ callId: _callId, ...entry }) => entry)
  return { actions, total: ordered.length }
}

function deriveStatus({ isLead, agent, session, hasEvents, analysis, taskChoice }) {
  const connected = agent !== undefined || session !== undefined
  const running = analysis.running
  const { turnEnd, inboxWaiting, approvalPending, pendingCalls, agentError } = analysis

  if (running) {
    if (approvalPending) return { state: 'waiting', detail: '等待审批确认' }
    if (pendingCalls.length > 0) {
      const tool = pendingCalls[pendingCalls.length - 1]
      const waitDetail = WAIT_TOOLS.get(tool.name)
      if (waitDetail !== undefined) return { state: 'waiting', detail: waitDetail }
      return { state: 'tool', detail: tool.name }
    }
    if (agentError !== null && turnEnd === null) {
      return { state: 'blocked', detail: clip(stripMarkdown(agentError), 84) }
    }
    return { state: 'thinking', detail: '推理与决策中' }
  }

  if (inboxWaiting) return { state: 'waiting', detail: '已收到消息，等待启动' }

  if (turnEnd !== null) {
    if (turnEnd.kind === 'completed') {
      if (isLead) {
        if (!connected) return { state: 'offline', detail: '当前会话未在线' }
        return agent !== undefined
          ? { state: 'online', detail: '待命中' }
          : { state: 'standby', detail: '待命 · 本机会话日志已连接' }
      }
      if (taskChoice.task !== undefined && taskChoice.role === 'active') {
        return { state: 'waiting', detail: '任务进行中，等待下一步' }
      }
      if (!connected) return { state: 'offline', detail: '尚未接入当前会话' }
      return { state: 'standby', detail: '已连接，无进行中任务' }
    }
    if (turnEnd.kind === 'aborted' && turnEnd.reason?.reason?.kind === 'user') {
      return { state: 'waiting', detail: '用户中止，等待新指令' }
    }
    if (turnEnd.kind === 'aborted') {
      return { state: 'blocked', detail: '轮次被中止' }
    }
    if (turnEnd.kind === 'blocked') {
      return { state: 'blocked', detail: '轮次被门禁阻塞' }
    }
    if (turnEnd.kind === 'max-tokens') {
      return { state: 'blocked', detail: '达到最大输出，轮次中断' }
    }
    if (turnEnd.kind === 'interrupted') {
      return { state: 'blocked', detail: '轮次被中断' }
    }
    if (turnEnd.kind === 'error') {
      return {
        state: 'blocked',
        detail: failureDetail(turnEnd.reason, agentError !== null ? clip(stripMarkdown(agentError), 84) : '轮次执行失败'),
      }
    }
    return { state: 'blocked', detail: '轮次未正常结束' }
  }

  if (!connected && !hasEvents) {
    if (taskChoice.task !== undefined && taskChoice.role !== 'last_completed') {
      return { state: 'waiting', detail: '已分配任务，等待接入' }
    }
    return { state: 'offline', detail: '尚未接入当前会话' }
  }

  if (connected) {
    if (isLead) {
      return agent !== undefined
        ? { state: 'online', detail: '待命中' }
        : { state: 'standby', detail: '待命 · 本机会话日志已连接' }
    }
    if (taskChoice.task !== undefined && taskChoice.role === 'active') {
      return { state: 'waiting', detail: '任务进行中，等待下一步' }
    }
    return { state: 'standby', detail: '已连接，无进行中任务' }
  }

  if (analysis.assistantSeen) return { state: 'done', detail: '当前无进行中的轮次' }
  return { state: 'offline', detail: '当前会话未在线' }
}

function publicTask(task, role, isLead) {
  if (task === undefined) return null
  return {
    id: task.id,
    revision: task.revision,
    subject: task.subject,
    status: task.status,
    stage: task.stage,
    role,
    ownerName: task.ownerName ?? null,
    assignedToLead: isLead ? role === 'active' || role === 'waiting' : false,
  }
}

function userSummary(event) {
  const text = contentText(event.data?.content)
  if (text.trim().length === 0) return ''
  if (text.trimStart().startsWith('<')) return ''
  if (/^Agent\s+\S+\s+sent a message:/i.test(text)) return ''
  if (/^Background subagent\s+\S+\s+finished/i.test(text)) return ''
  return clip(stripMarkdown(text))
}

function collectInteractions(memberSessions, memberBySessionId, rootId, rootName) {
  const raw = []
  for (const { member, sessionId, events } of memberSessions) {
    for (const event of events) {
      if (event?.type !== 'user/message') continue
      const source = event.data?.source
      const kind = source?.kind
      if (kind === 'agent-message') {
        const fromMember = memberBySessionId.get(source.senderSessionId)
        const toKey = member.key
        if (fromMember === undefined) continue
        if (fromMember.key !== 'lead' && toKey !== 'lead') continue
        if (fromMember.key === toKey) continue
        const summary = summarizeAgentText(contentText(event.data?.content))
        raw.push({
          time: Number(event.time) || 0,
          seq: Number(event.seq) || 0,
          from: fromMember.key,
          to: toKey,
          kind: toKey === 'lead' ? 'return' : 'delegate',
          summary: summary || (toKey === 'lead' ? `${fromMember.callsign} 已回传` : `向 ${member.callsign} 下达任务`),
        })
      } else if (kind === 'subagent-settled') {
        const fromMember = memberBySessionId.get(source.senderSessionId)
        if (fromMember === undefined) continue
        const text = contentText(event.data?.content)
        const summary = summarizeAgentText(text)
        raw.push({
          time: Number(event.time) || 0,
          seq: Number(event.seq) || 0,
          from: fromMember.key,
          to: 'lead',
          kind: 'completion',
          summary: summary || `${fromMember.callsign} 已完成本轮并结束`,
        })
      } else if (kind === 'user') {
        if (member.key !== 'lead' || sessionId !== rootId) continue
        const summary = userSummary(event)
        if (summary.length === 0) continue
        raw.push({
          time: Number(event.time) || 0,
          seq: Number(event.seq) || 0,
          from: 'user',
          to: rootName,
          kind: 'user',
          summary,
        })
      }
    }
  }

  raw.sort((a, b) => a.time - b.time || a.seq - b.seq)
  const returnTimes = new Map()
  for (const item of raw) {
    if (item.kind !== 'return') continue
    const times = returnTimes.get(item.from) ?? []
    times.push(item.time)
    returnTimes.set(item.from, times)
  }
  const deduped = raw.filter(item => {
    if (item.kind !== 'completion') return true
    const times = returnTimes.get(item.from) ?? []
    return !times.some(time => Math.abs(time - item.time) <= COMPLETION_MERGE_WINDOW_MS)
  })

  return deduped.map((item, index) => ({
    id: `${item.time}-${item.from}-${item.to}-${item.kind}-${index}`,
    time: item.time,
    from: item.from,
    to: item.to,
    kind: item.kind,
    summary: item.summary,
  }))
}

function memberLabel(key) {
  if (key === 'user') return '用户'
  return ROSTER.find(member => member.key === key)?.callsign ?? key
}

function buildPhase(tasks) {
  const withStage = tasks.filter(task => task.stage.index !== null)
  const candidates = [
    ...withStage.filter(task => task.status === 'in_progress'),
    ...withStage.filter(task => task.status === 'pending'),
    ...withStage.filter(task => task.status === 'completed'),
  ]
  const stageTask = candidates.find(task => task.stage.known) ?? candidates[0]
  if (stageTask !== undefined) {
    return {
      stageIndex: stageTask.stage.index,
      code: stageTask.stage.index === null ? stageTask.stage.code : `STAGE ${stageTask.stage.index}`,
      name: stageTask.stage.name || '进行中',
      taskId: stageTask.id,
      source: 'task-subject',
    }
  }
  const activity = latestByNumber(tasks.filter(task => task.status === 'in_progress'))
    ?? latestByNumber(tasks.filter(task => task.status === 'pending'))
  if (activity !== undefined) {
    return {
      stageIndex: null,
      code: activity.stage.code,
      name: activity.stage.name || '任务进行中',
      taskId: activity.id,
      source: 'task-subject',
    }
  }
  return { stageIndex: null, code: 'STANDBY', name: '待命', taskId: null, source: 'none' }
}

/** Return whether a live session exists for a root tree member, used only for tests. */
export function resolveTreeRoot(requestedId, sessions, agents) {
  return resolveRoot(requestedId, sessions, agents)
}

/**
 * Build one complete read-only snapshot for the root team of the requested
 * session. Returns `null` when the live root session cannot be read.
 */
export function buildSnapshot(requestedId, sessions, agents, options = {}) {
  if (typeof requestedId !== 'string' || requestedId.length === 0 || requestedId.length > 200) return null
  const rootId = resolveRoot(requestedId, sessions, agents)
  const rootAgent = get(agents, rootId)
  const rootSession = get(sessions, rootId) ?? rootAgent?.session
  if (rootSession === undefined || rootSession === null) return null

  const rootEvents = typeof rootSession.ownEvents === 'function' ? rootSession.ownEvents() : []
  const tasks = foldTasks(rootEvents, rootId)
  const catalog = foldCatalog(rootEvents)

  const memberSessions = []
  const memberBySessionId = new Map()
  const sessionIdsByKey = new Map()
  sessionIdsByKey.set('lead', rootId)
  for (const member of ROSTER) {
    if (member.key === 'lead') continue
    const childId = catalog.get(member.agentName)?.childId
    if (childId !== undefined) {
      sessionIdsByKey.set(member.key, childId)
      memberBySessionId.set(childId, member)
    }
  }
  memberBySessionId.set(rootId, ROSTER[0])

  let iterations = 0
  for (const event of rootEvents) {
    if (event?.type === 'turn/start' && Number.isFinite(event.data?.turn)) {
      iterations = Math.max(iterations, event.data.turn)
    }
  }

  const phase = buildPhase(tasks)
  const members = []
  const graphNodes = []
  const project = options.project !== null && typeof options.project === 'object'
    ? options.project
    : { available: false, projectRoot: null, ssot: null, pendingDecisions: null }

  for (const member of ROSTER) {
    const isLead = member.key === 'lead'
    const sessionId = sessionIdsByKey.get(member.key) ?? null
    const agent = isLead ? rootAgent ?? null : get(agents, sessionId)
    const session = isLead
      ? rootSession
      : get(sessions, sessionId) ?? agent?.session ?? null
    const events = session !== undefined && session !== null && typeof session.ownEvents === 'function'
      ? (isLead ? rootEvents : session.ownEvents())
      : []
    const analysis = analyzeEvents(events, agent ?? undefined)
    const taskChoice = chooseTask(member, sessionId, tasks, isLead)
    const actionInfo = collectActions(events)
    const status = deriveStatus({
      isLead,
      agent: agent ?? undefined,
      session: session ?? undefined,
      hasEvents: events.length > 0,
      analysis,
      taskChoice,
    })
    const lastEventTime = Number(analysis.latestEvent?.time)
    const latestTime = Number.isFinite(lastEventTime) ? lastEventTime : null
    memberSessions.push({ member, sessionId, events })
    graphNodes.push({
      key: member.key,
      agentName: member.agentName,
      callsign: member.callsign,
      title: member.title,
      duty: member.duty,
      sessionId,
      connected: (session !== undefined && session !== null) || (agent !== undefined && agent !== null),
      live: agent !== undefined && agent !== null,
      state: status.state,
      stateDetail: status.detail,
      lastTurn: analysis.lastTurn,
      updatedAt: latestTime,
      currentTask: publicTask(taskChoice.task, taskChoice.role, isLead),
      taskRole: taskChoice.role,
      latestEventType: analysis.latestEvent?.type ?? null,
      actions: actionInfo.actions,
      actionsTotal: actionInfo.total,
    })
  }

  const interactions = collectInteractions(memberSessions, memberBySessionId, rootId, 'lead')
  for (const node of graphNodes) {
    const isLead = node.key === 'lead'
    const last = [...interactions].reverse().find(item => item.from === node.key || item.to === node.key) ?? null
    const delegatedItems = interactions.filter(item =>
      item.kind === 'delegate' && (isLead ? item.from === 'lead' : item.to === node.key))
    const returnedItems = interactions.filter(item =>
      (item.kind === 'return' || item.kind === 'completion') && (isLead ? item.to === 'lead' : item.from === node.key))
    const delegatedCount = delegatedItems.length
    const returnedCount = returnedItems.length
    const firstDelegated = delegatedItems[delegatedItems.length - 1]
    const firstReturned = returnedItems[returnedItems.length - 1]
    node.lastInteraction = last
    node.lastInteractionLabel = last === null ? null : `${memberLabel(last.from)} → ${memberLabel(last.to)}`
    node.delegated = delegatedCount
    node.returned = returnedCount
    node.lastDelegatedAt = firstDelegated?.time ?? null
    node.lastReturnedAt = firstReturned?.time ?? null
  }

  const statusCounts = {
    online: 0,
    thinking: 0,
    tool: 0,
    waiting: 0,
    standby: 0,
    done: 0,
    blocked: 0,
    offline: 0,
  }
  for (const node of graphNodes) statusCounts[node.state] = (statusCounts[node.state] ?? 0) + 1

  const sortedTasks = [...tasks].sort((a, b) => {
    const rank = status => status === 'in_progress' ? 0 : status === 'pending' ? 1 : 2
    return rank(a.status) - rank(b.status) || taskNumber(b.id) - taskNumber(a.id) || String(b.id).localeCompare(String(a.id))
  })
  const publicTasks = sortedTasks.slice(0, MAX_TASKS).map(task => ({
    id: task.id,
    revision: task.revision,
    subject: task.subject,
    status: task.status,
    ownerName: task.ownerName ?? null,
    ownerLabel: task.ownerName === undefined ? null : memberLabel(task.ownerName),
    blockedBy: task.blockedBy,
    ready: task.ready === true,
    stage: task.stage,
  }))

  return {
    generatedAt: Date.now(),
    rootId,
    requestedId,
    stages: STAGES.map(stage => ({ index: stage.index, name: stage.name })),
    phase,
    projectRoot: project.projectRoot ?? null,
    ssot: project.available === true ? project.ssot : null,
    tracker: project.tracker ?? null,
    stageTotal: STAGES.length,
    iterations,
    counts: {
      ...statusCounts,
      activeMembers: statusCounts.online + statusCounts.thinking + statusCounts.tool + statusCounts.waiting,
      totalTasks: tasks.length,
      pending: tasks.filter(task => task.status === 'pending').length,
      pendingTasks: tasks.filter(task => task.status === 'pending').length,
      pendingDecisions: project.pendingDecisions ?? null,
      inProgress: tasks.filter(task => task.status === 'in_progress').length,
      completed: tasks.filter(task => task.status === 'completed').length,
      blocked: tasks.filter(task => (task.status === 'pending' || task.status === 'in_progress') && task.ready === false).length,
      memberBlocked: statusCounts.blocked,
      members: ROSTER.length,
      connected: graphNodes.filter(node => node.connected).length,
    },
    members: graphNodes,
    tasks: publicTasks,
    interactions: interactions
      .filter((item) => item && item.kind !== 'user')
      .slice(-FEED_LIMIT)
      .reverse(),
    interactionTotal: interactions.length,
  }
}
