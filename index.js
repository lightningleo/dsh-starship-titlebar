/** Host half of the FIT starship titlebar status lights.
 *
 * Exposes one authenticated, read-only Connection RPC endpoint. The desktop
 * page is served from the dsh-app scheme and cannot call the loopback HTTP
 * origin directly; the Connection RPC carries the same snapshot over the
 * already-authenticated browser transport. No HTML, no standalone page, no
 * command capability.
 */
import { buildSnapshot } from './snapshot.js'
import { createDiskSessionStore, isValidSessionId } from './local-state.js'

export const inject = ['connection', 'sessions', 'agents']

export function apply(ctx) {
  const { connection, sessions, agents } = ctx
  const disk = createDiskSessionStore()
  const effectiveSessions = {
    get(id) {
      let live
      try { live = typeof sessions?.get === 'function' ? sessions.get(id) : undefined } catch { live = undefined }
      if (live !== undefined && live !== null) return live
      try {
        const throughAgent = typeof agents?.get === 'function' ? agents.get(id)?.session : undefined
        if (throughAgent !== undefined && throughAgent !== null) return throughAgent
      } catch { /* fall through to persisted copy */ }
      return disk.get(id)
    },
  }

  const snapshotFor = (requestedId) => {
    try {
      return buildSnapshot(requestedId, effectiveSessions, agents, {
        project: { available: false, projectRoot: null, ssot: null, pendingDecisions: null },
      })
    } catch {
      return null
    }
  }

  /** Keep only the fields the titlebar needs; task details stay in hover titles. */
  const titlebarSnapshot = (full) => ({
    generatedAt: full.generatedAt,
    members: full.members.map((member) => ({
      key: member.key,
      callsign: member.callsign,
      title: member.title,
      state: member.state,
      stateDetail: member.stateDetail,
      currentTask: member.currentTask === null
        ? null
        : { subject: member.currentTask.subject, status: member.currentTask.status },
      lastInteraction: member.lastInteraction === null
        ? null
        : {
          from: member.lastInteraction.from,
          to: member.lastInteraction.to,
          kind: member.lastInteraction.kind,
          summary: member.lastInteraction.summary,
        },
      lastInteractionLabel: member.lastInteractionLabel,
    })),
    counts: {
      members: full.counts.members,
      activeMembers: full.counts.activeMembers,
      connected: full.counts.connected,
    },
    // The titlebar only visualises delegation traffic. Drop user messages
    // before the bounded slice so they cannot hide a real interaction.
    interactions: full.interactions
      .filter((item) => item && item.kind !== 'user')
      .slice(0, 4),
  })

  connection.rpc.handle('/fit-starship', async (endpoint, payload) => {
    if (endpoint !== 'snapshot') {
      return {
        ok: false,
        error: { code: 'starship/not-found', message: 'Unknown starship endpoint', details: {} },
      }
    }
    const sessionId = payload && typeof payload === 'object' ? payload.sessionId : ''
    if (!isValidSessionId(sessionId)) {
      return {
        ok: false,
        error: { code: 'starship/bad-session', message: 'A valid sessionId is required', details: {} },
      }
    }
    const full = snapshotFor(sessionId)
    if (full === null) {
      return {
        ok: false,
        error: { code: 'starship/session-unavailable', message: 'Session telemetry is unavailable', details: {} },
      }
    }
    return { ok: true, value: titlebarSnapshot(full) }
  })
}
