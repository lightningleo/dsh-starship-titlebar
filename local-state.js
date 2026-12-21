/**
 * Read-only local fallbacks for the FIT starship bridge.
 *
 * Live DSH Session / Agent objects remain preferred. When a continuable child
 * is inactive (or the live store cannot resolve a member), its last persisted
 * Session log is read from this machine only. The FIT project state is read
 * from its SSOT JSON for top-level gate metrics; this module never writes.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { zstdDecompressSync } from 'node:zlib'

const SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,199}$/

/** Whether a string is a plausible DSH Session id safe to use in a lookup. */
export function isValidSessionId(value) {
  return typeof value === 'string' && SESSION_ID.test(value)
}

function sessionRoots() {
  const roots = []
  if (typeof process.env.DSH_HOME === 'string' && process.env.DSH_HOME.length > 0) {
    roots.push(join(process.env.DSH_HOME, 'sessions'))
  }
  roots.push(join(homedir(), '.dsh', 'sessions'))
  return [...new Set(roots)]
}

/**
 * Create a bounded, read-only Session lookup over this machine's persisted
 * DSH session logs. Results are cached by file identity (mtime + size), and
 * parsed rows expose the same minimal surface `buildSnapshot` consumes.
 */
export function createDiskSessionStore() {
  const files = new Map()
  const parsed = new Map()
  let locationRound = 0

  const locate = (id) => {
    if (!isValidSessionId(id)) return undefined
    const cached = files.get(id)
    if (cached !== undefined && existsSync(cached)) return cached
    locationRound += 1
    for (const root of sessionRoots()) {
      const direct = join(root, id, 'session.v4.jsonl.zstd')
      if (existsSync(direct)) {
        files.set(id, direct)
        return direct
      }
      let entries
      try { entries = readdirSync(root, { withFileTypes: true }) } catch { continue }
      for (const entry of entries) {
        if (!entry.isDirectory()) continue
        const candidate = join(root, entry.name, id, 'session.v4.jsonl.zstd')
        if (existsSync(candidate)) {
          files.set(id, candidate)
          return candidate
        }
      }
    }
    files.delete(id)
    return undefined
  }

  const read = (file) => {
    let stat
    try { stat = statSync(file) } catch { return undefined }
    const previous = parsed.get(file)
    if (previous !== undefined && previous.mtimeMs === stat.mtimeMs && previous.size === stat.size) {
      return previous.session
    }
    let text
    try {
      const raw = readFileSync(file)
      if (file.endsWith('.zstd')) text = zstdDecompressSync(raw).toString('utf8')
      else text = raw.toString('utf8')
    } catch {
      // A file can be caught mid-append; keep the last complete parse if any.
      return previous?.session
    }
    let rows
    try {
      rows = text.split(/\r?\n/).filter(Boolean).map(line => {
        try { return JSON.parse(line) } catch { return null }
      }).filter(Boolean)
    } catch {
      return previous?.session
    }
    const headerRow = rows.find(row => row && row.type === 'session')
    if (headerRow === undefined) return previous?.session
    const header = { ...headerRow, id: headerRow.id ?? basename(dirname(file)) }
    const events = rows.filter(row => row && row.type !== 'session' && typeof row.seq === 'number')
    const session = {
      __fromDisk: true,
      header,
      ownEvents: () => events,
    }
    parsed.set(file, { mtimeMs: stat.mtimeMs, size: stat.size, session })
    return session
  }

  return {
    /** Read one persisted Session by id, or return undefined when unavailable. */
    get(id) {
      const file = locate(id)
      return file === undefined ? undefined : read(file)
    },
    /** Number of parsed files kept in memory; useful to bound diagnostics. */
    get size() { return parsed.size },
    get locationProbes() { return locationRound },
  }
}

function readJson(file) {
  try {
    return { value: JSON.parse(readFileSync(file, 'utf8')), mtimeMs: statSync(file).mtimeMs }
  } catch {
    return { value: undefined, mtimeMs: 0 }
  }
}

/**
 * Optional FIT project progress tracker. Local, read-only, null-safe: the
 * right-side mission HUD shows clearly marked placeholders until the human
 * gives progress, project milestone and discipline-node data to the Manager.
 * milestones/nodes shape: { id?, name, status: 'done'|'current'|'pending'|'blocked', note? }
 */
function readProjectTracker(root) {
  const { value } = readJson(join(root, 'ssot', 'PROJECT_TRACKER.json'))
  const empty = {
    available: false,
    schema: null,
    project: { progressPercent: null, statusLabel: '待录入', statusNote: '等待用户向设总提供项目进度与里程碑', milestones: [] },
    discipline: { key: null, label: null, nodes: [] },
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return empty
  const cleanNodes = list => (Array.isArray(list) ? list : [])
    .filter(node => node !== null && typeof node === 'object' && typeof node.name === 'string' && node.name.trim().length > 0)
    .slice(0, 24)
    .map((node, index) => ({
      id: typeof node.id === 'string' ? node.id.slice(0, 32) : `node-${index + 1}`,
      name: node.name.trim().slice(0, 48),
      status: ['done', 'completed'].includes(node.status) ? 'done'
        : ['current', 'active', 'in_progress'].includes(node.status) ? 'current'
        : node.status === 'blocked' ? 'blocked' : 'pending',
      note: typeof node.note === 'string' ? node.note.trim().slice(0, 120) : '',
    }))
  const p = value.project !== null && typeof value.project === 'object' ? value.project : {}
  const d = value.discipline !== null && typeof value.discipline === 'object' ? value.discipline : {}
  const rawPercent = p.progressPercent
  const percent = typeof rawPercent === 'number' && Number.isFinite(rawPercent) ? Math.max(0, Math.min(100, Math.round(rawPercent * 10) / 10)) : null
  return {
    available: true,
    schema: typeof value.schema === 'string' ? value.schema : null,
    updatedAt: typeof value.updated_at === 'string' ? value.updated_at : null,
    project: {
      progressPercent: percent,
      statusLabel: typeof p.statusLabel === 'string' && p.statusLabel.trim() ? p.statusLabel.trim().slice(0, 64) : (percent === null ? '待录入' : '进行中'),
      statusNote: typeof p.statusNote === 'string' ? p.statusNote.trim().slice(0, 160) : '',
      milestones: cleanNodes(p.milestones),
    },
    discipline: {
      key: typeof d.key === 'string' ? d.key.trim().slice(0, 48) : null,
      label: typeof d.label === 'string' ? d.label.trim().slice(0, 64) : null,
      nodes: cleanNodes(d.nodes),
    },
  }
}

/**
 * Read the FIT project's current SSOT summary for display. Only read-only
 * access to `ssot/SSOT.json`; an absent or malformed file yields unavailable
 * metrics without affecting the rest of the bridge.
 */
export function readProjectState(projectRoot) {
  const root = typeof projectRoot === 'string' && projectRoot.length > 0 ? projectRoot : 'F:/FIT/Harness'
  const tracker = readProjectTracker(root)
  const ssotFile = join(root, 'ssot', 'SSOT.json')
  const { value, mtimeMs } = readJson(ssotFile)
  if (value === null || typeof value !== 'object') {
    return { available: false, projectRoot: root, ssot: null, pendingDecisions: null, tracker }
  }
  const activeKey = typeof value.active_discipline === 'string' ? value.active_discipline : null
  const discipline = activeKey !== null && value.disciplines !== null && typeof value.disciplines === 'object'
    ? value.disciplines[activeKey]
    : undefined
  const pendingDecisions = Array.isArray(discipline?.pending_decisions) ? discipline.pending_decisions.length : null
  return {
    available: true,
    projectRoot: root,
    pendingDecisions,
    tracker,
    ssot: {
      version: typeof value.ssot_version === 'string' ? value.ssot_version : null,
      frozen: value.frozen === true,
      activeDiscipline: activeKey,
      systemName: typeof discipline?.system_name === 'string' ? discipline.system_name : null,
      formEnum: typeof discipline?.hot_water_form_enum === 'string' ? discipline.hot_water_form_enum : null,
      pendingDecisions,
      baseStandard: typeof value.base_standard === 'string' ? value.base_standard : null,
      targetStandards: Array.isArray(value.target_standards) ? value.target_standards.filter(item => typeof item === 'string') : [],
      updatedAt: mtimeMs,
    },
  }
}
