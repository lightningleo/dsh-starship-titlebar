/**
 * Client half of the FIT starship.
 *
 * A compact constellation lives in the current Session's header. Each of the
 * five core members is a small star with a state-specific orbit; delegation
 * and return events send a comet along the formation's links. Hovering or
 * focusing the constellation expands a read-only holographic fleet map.
 * No network, storage, or business-file writes happen here.
 */
window.__ModuleLoader__.load({
  id: 'dsh-starship-titlebar',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'fitStarshipBridge';

    /** Roster used only if the snapshot has not arrived yet. */
    const CREW = [
      { key: 'lead', callsign: '天枢', title: '设总 Agent' },
      { key: 'calc-draw', callsign: '玄工', title: '计算与系统设计 Agent' },
      { key: 'review', callsign: '明鉴', title: '审核员 Agent' },
      { key: 'translator', callsign: '通译', title: '翻译员 Agent' },
      { key: 'ppt', callsign: '星幕', title: '汇报／PPT Agent' },
    ];

    const STATE_META = {
      online: { color: '#77d5ae', speed: '3.4s' },
      thinking: { color: '#5fe0d0', speed: '1.4s' },
      tool: { color: '#7ac8ff', speed: '1.8s' },
      waiting: { color: '#ffc45b', speed: '2.4s' },
      standby: { color: '#7bc9b0', speed: '4.2s' },
      done: { color: '#7fbfae', speed: '4.2s' },
      blocked: { color: '#ff7b7b', speed: '1.8s' },
      offline: { color: '#7a858e', speed: '0s' },
    };

    /** Darker state pigments keep text, rings and tiny stars legible on a light host. */
    const STATE_COLOR_LIGHT = {
      online: '#157a5d',
      thinking: '#0b7f86',
      tool: '#1f6fb2',
      waiting: '#986300',
      standby: '#277865',
      done: '#24735f',
      blocked: '#c23a3a',
      offline: '#6b7783',
    };

    const ROLE_META = {
      lead: { title: '设总 Agent' },
      'calc-draw': { title: '计算与系统设计 Agent' },
      review: { title: '审核员 Agent' },
      translator: { title: '翻译员 Agent' },
      ppt: { title: '汇报／PPT Agent' },
    };

    const INTERACTION_META = {
      delegate: { color: '#62e7ff', speed: 110 },
      return: { color: '#ffd27a', speed: 110 },
      completion: { color: '#ffd27a', speed: 110 },
      user: { color: '#8ea6bf', speed: 0 },
    };

    const HUD_WIDTH = 392;
    const MAP_W = 360;
    const MAP_H = 152;
    const MAP_NODES = {
      lead: { x: 180, y: 121 },
      'calc-draw': { x: 54, y: 73 },
      review: { x: 116, y: 35 },
      translator: { x: 244, y: 35 },
      ppt: { x: 306, y: 73 },
    };
    const MAP_PATHS = {
      'calc-draw': 'M180 121 Q116 96 54 73',
      review: 'M180 121 Q148 76 116 35',
      translator: 'M180 121 Q212 76 244 35',
      ppt: 'M180 121 Q244 96 306 73',
    };

    const DICTS = {
      zh: {
        trigger: '星舰',
        brand: 'FIT 星舰',
        loading: '正在连接星舰…',
        linkLive: '实时',
        linkReconnecting: '重连中',
        linkOffline: '未连接',
        recent: '最近交互',
        active: '活跃',
        'state.online': '在线',
        'state.thinking': '思考中',
        'state.tool': '调用工具',
        'state.waiting': '等待',
        'state.standby': '待命',
        'state.done': '已完成',
        'state.blocked': '阻塞',
        'state.offline': '离线',
        hudTitle: '舰桥星图',
        hudEyebrow: '实时编队',
        hudCount: '活跃',
        hudConnected: '已连接',
        hudOpen: '打开舰桥星图',
        hudClose: '关闭舰桥星图',
        hudTask: '当前任务',
        hudNoTask: '暂无进行中的任务',
        hudNoState: '等待下一次任务',
        hudNoInteraction: '暂无委派或回传',
        hudHint: '移入查看 · 点击成员固定',
        hudPinned: '已固定 · Esc 关闭',
        'kind.delegate': '委派',
        'kind.return': '回传',
        'kind.completion': '完成',
        'kind.user': '消息',
        'task.pending': '待处理',
        'task.in_progress': '进行中',
        'task.completed': '已完成',
        'task.blocked': '已阻塞',
        'time.justNow': '刚刚',
      },
      en: {
        trigger: 'Starship',
        brand: 'FIT Starship',
        loading: 'Connecting starship…',
        linkLive: 'Live',
        linkReconnecting: 'Reconnecting',
        linkOffline: 'Offline',
        recent: 'Latest interaction',
        active: 'active',
        'state.online': 'Online',
        'state.thinking': 'Thinking',
        'state.tool': 'Using tool',
        'state.waiting': 'Waiting',
        'state.standby': 'Standby',
        'state.done': 'Done',
        'state.blocked': 'Blocked',
        'state.offline': 'Offline',
        hudTitle: 'Fleet Constellation',
        hudEyebrow: 'Live formation',
        hudCount: 'Active',
        hudConnected: 'Linked',
        hudOpen: 'Open the fleet constellation',
        hudClose: 'Close the fleet constellation',
        hudTask: 'Current task',
        hudNoTask: 'No active task',
        hudNoState: 'Standing by for the next task',
        hudNoInteraction: 'No delegation or return yet',
        hudHint: 'Hover to inspect · Click a member to pin',
        hudPinned: 'Pinned · Esc to close',
        'kind.delegate': 'Delegation',
        'kind.return': 'Return',
        'kind.completion': 'Completed',
        'kind.user': 'Message',
        'task.pending': 'Pending',
        'task.in_progress': 'In progress',
        'task.completed': 'Completed',
        'task.blocked': 'Blocked',
        'time.justNow': 'just now',
      },
    };

    const CSS = `
.fleet-starship {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  height: 30px;
  padding: 0 4px;
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  line-height: 1;
  -webkit-app-region: no-drag;
  user-select: none;
  border-radius: 999px;
  transition: background 180ms ease, box-shadow 180ms ease;
}
.fleet-starship:hover {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #5ad8ca) 7%, transparent);
}
.fleet-launcher {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 1px;
  height: 24px;
  padding: 0 2px;
  margin: 0;
  border: 0;
  border-radius: 7px;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  -webkit-app-region: no-drag;
}
.fleet-launcher:hover { background: color-mix(in srgb, var(--dsw-alias-brand-primary, #5ad8ca) 10%, transparent); }
.fleet-launcher:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.fleet-chevron {
  display: inline-block;
  margin-top: 1px;
  color: var(--dsw-alias-label-secondary);
  font-size: 8px;
  line-height: 1;
  opacity: .72;
  transition: transform 180ms ease, color 180ms ease;
}
.fleet-starship[data-fleet-open="true"] .fleet-chevron {
  color: var(--fleet-accent, #5ad8ca);
  transform: rotate(180deg);
}
.fleet-brand {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 15px;
  height: 18px;
  flex: none;
  color: var(--fleet-accent, #5ad8ca);
  transition: color 180ms ease;
}
.fleet-brand svg { display: block; width: 13px; height: 13px; }
.fleet-starship.is-pulsing .fleet-brand {
  color: var(--fleet-pulse-color, #62e7ff);
  animation: fleet-brand-pulse 900ms ease-out both;
}
.fleet-crew { display: inline-flex; align-items: center; height: 26px; }
.fleet-item { display: inline-flex; align-items: center; }
.fleet-node {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 24px;
  padding: 0 2px;
  margin: 0;
  border: 0;
  border-radius: 7px;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  transition: color 160ms ease, background 160ms ease;
}
.fleet-node:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.fleet-node.is-focus {
  color: var(--dsw-alias-label-primary);
  background: color-mix(in srgb, var(--fleet-color) 11%, transparent);
}
.fleet-node.is-focus .fleet-name { text-shadow: 0 0 10px color-mix(in srgb, var(--fleet-color) 32%, transparent); }
.fleet-name {
  white-space: nowrap;
  letter-spacing: .01em;
  transition: color 140ms ease, text-shadow 180ms ease;
}
.fleet-node.is-lead .fleet-name { font-size: 12px; font-weight: 600; }
.fleet-node.is-member .fleet-name { font-size: 11.5px; }

.fleet-star {
  position: relative;
  display: inline-grid;
  place-items: center;
  width: 16px;
  height: 16px;
  flex: none;
  vertical-align: middle;
}
.fleet-dot {
  position: relative;
  z-index: 2;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: radial-gradient(circle at 34% 30%, #fff 0 8%, color-mix(in srgb, var(--fleet-color) 72%, #fff) 24%, var(--fleet-color) 55%, color-mix(in srgb, var(--fleet-color) 48%, transparent) 100%);
  box-shadow: 0 0 5px color-mix(in srgb, var(--fleet-color) 76%, transparent), 0 0 11px color-mix(in srgb, var(--fleet-color) 35%, transparent);
  animation: fleet-breathe var(--fleet-speed, 3.6s) ease-in-out infinite;
}
.fleet-node.is-lead .fleet-dot { width: 8px; height: 8px; }
.fleet-orbit {
  position: absolute;
  inset: 0;
  z-index: 1;
  box-sizing: border-box;
  border-radius: 50%;
  opacity: 0;
  pointer-events: none;
}
.fleet-star[data-state="online"] .fleet-orbit { opacity: .3; border: 1px solid var(--fleet-color); }
.fleet-star[data-state="standby"] .fleet-orbit { opacity: .3; border: 1px dashed var(--fleet-color); }
.fleet-star[data-state="done"] .fleet-orbit {
  opacity: .44;
  border: 1px solid var(--fleet-color);
  animation: fleet-settle 950ms cubic-bezier(.2,.7,.3,1) both;
}
.fleet-star[data-state="thinking"] .fleet-orbit {
  opacity: 1;
  border: 1.4px solid transparent;
  border-top-color: var(--fleet-color);
  border-right-color: color-mix(in srgb, var(--fleet-color) 60%, transparent);
  filter: drop-shadow(0 0 2px var(--fleet-color));
  animation: fleet-spin 1.1s linear infinite;
}
.fleet-star[data-state="tool"] .fleet-orbit {
  opacity: 1;
  border: 1.4px solid transparent;
  border-top-color: var(--fleet-color);
  border-right-color: var(--fleet-color);
  border-bottom-color: color-mix(in srgb, var(--fleet-color) 45%, transparent);
  filter: drop-shadow(0 0 2px var(--fleet-color));
  animation: fleet-spin 1.65s linear infinite;
}
.fleet-star[data-state="thinking"] .fleet-orbit::before,
.fleet-star[data-state="thinking"] .fleet-orbit::after,
.fleet-star[data-state="tool"] .fleet-orbit::after {
  content: "";
  position: absolute;
  width: 2px;
  height: 2px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 4px var(--fleet-color);
}
.fleet-star[data-state="thinking"] .fleet-orbit::before { top: -1px; left: 50%; }
.fleet-star[data-state="thinking"] .fleet-orbit::after { bottom: -1px; left: 50%; width: 1.5px; height: 1.5px; }
.fleet-star[data-state="tool"] .fleet-orbit::after { top: -1px; left: 50%; }
.fleet-star[data-state="waiting"] .fleet-orbit {
  opacity: .82;
  border: 1px solid var(--fleet-color);
  animation: fleet-ping 2.15s cubic-bezier(.2,.65,.3,1) infinite;
}
.fleet-star[data-state="blocked"] .fleet-orbit {
  opacity: 1;
  border: 1.4px dotted var(--fleet-color);
  animation: fleet-spin 3.2s linear infinite reverse;
}
.fleet-star[data-state="blocked"] .fleet-dot { animation: fleet-alert .95s ease-in-out infinite; }
.fleet-star[data-state="offline"] .fleet-dot { animation: none; opacity: .48; box-shadow: none; filter: saturate(.3); }
.fleet-starship.is-light .fleet-star[data-state="online"] .fleet-orbit,
.fleet-starship.is-light .fleet-star[data-state="standby"] .fleet-orbit,
.fleet-starship.is-light .fleet-star[data-state="done"] .fleet-orbit { opacity: .55; }
.fleet-star::after {
  content: "";
  position: absolute;
  inset: 1px;
  z-index: 0;
  border: 1px solid var(--fleet-color);
  border-radius: 50%;
  opacity: 0;
  pointer-events: none;
}
.fleet-node.is-hit .fleet-star::after,
.fleet-map-node.is-hit .fleet-star::after {
  animation: fleet-impact 900ms ease-out var(--fleet-arrival, 0ms) both;
}

.fleet-link {
  position: relative;
  display: inline-block;
  width: 22px;
  height: 12px;
  flex: none;
  margin: 0 1px;
  color: var(--dsw-alias-label-secondary);
}
.fleet-link::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 2px;
  margin-top: -1px;
  background-image: repeating-linear-gradient(to right, currentColor 0 3px, transparent 3px 6px);
  opacity: .44;
  pointer-events: none;
  transition: opacity 160ms ease, color 160ms ease;
}
.fleet-link.is-transit::before {
  color: var(--fleet-route-color, #62e7ff);
  opacity: .95;
  background-image: repeating-linear-gradient(to right, currentColor 0 4px, transparent 4px 7px);
  background-size: 14px 2px;
  filter: drop-shadow(0 0 2px var(--fleet-route-color, #62e7ff));
  animation: fleet-flow 1.05s linear infinite;
}
.fleet-comet {
  position: absolute;
  top: 50%;
  left: -8px;
  z-index: 3;
  width: 7px;
  height: 7px;
  margin-top: -3.5px;
  border-radius: 50%;
  pointer-events: none;
  opacity: 0;
  background: radial-gradient(circle, #fff 0 18%, var(--fleet-comet-color, #62e7ff) 45%, color-mix(in srgb, var(--fleet-comet-color, #62e7ff) 55%, transparent) 72%, transparent 100%);
  box-shadow: 0 0 8px 1px var(--fleet-comet-color, #62e7ff), 0 0 16px color-mix(in srgb, var(--fleet-comet-color, #62e7ff) 45%, transparent);
  animation: fleet-warp-out 620ms cubic-bezier(.22,.68,.32,1) var(--fleet-delay, 0ms) both;
}
.fleet-comet::before {
  content: "";
  position: absolute;
  right: 3px;
  top: 50%;
  width: 18px;
  height: 2px;
  margin-top: -1px;
  border-radius: 99px;
  background: linear-gradient(90deg, transparent, var(--fleet-comet-color, #62e7ff));
  opacity: .9;
}
.fleet-comet.is-in { animation-name: fleet-warp-in; }
.fleet-comet.is-in::before {
  right: auto;
  left: 3px;
  background: linear-gradient(270deg, transparent, var(--fleet-comet-color, #62e7ff));
}
.fleet-starship.is-stale .fleet-dot,
.fleet-starship.is-stale .fleet-orbit { animation: none !important; }
.fleet-starship.is-stale .fleet-orbit { opacity: .15 !important; border-color: #7a858e !important; background: none !important; }
.fleet-starship.is-stale .fleet-dot { opacity: .38; box-shadow: none; filter: saturate(.25); }
.fleet-starship.is-stale .fleet-link::before { animation: none !important; opacity: .22 !important; color: #7a858e !important; filter: none !important; }
.fleet-starship.is-stale .fleet-brand { opacity: .55; }
.fleet-starship.is-stale .fleet-comet,
.fleet-starship.is-stale .fleet-map-energy { display: none; }
.fleet-starship.is-stale .fleet-map-wire.is-live { animation: none !important; stroke: #7a858e; filter: none; opacity: .5; }
.fleet-starship.is-stale .fleet-star::after { animation: none !important; opacity: 0 !important; }
.fleet-starship.is-stale .fleet-hud-map .fleet-star { filter: grayscale(.55) saturate(.55); opacity: .74; }
.fleet-starship.is-stale .fleet-hud-map .fleet-map-links { filter: grayscale(.55) saturate(.5); opacity: .7; }
.fleet-starship.is-stale .fleet-hud { border-color: rgba(255,196,91,.36); }
.fleet-starship.is-stale .fleet-hud-status { color: #ffd58a; border-color: rgba(255,196,91,.36); background: rgba(52,38,10,.46); }
.fleet-starship.is-stale.is-light .fleet-hud-status { color: #744b00; border-color: rgba(152,99,0,.3); background: rgba(255,196,91,.16); }

.fleet-hud {
  position: fixed;
  z-index: 2147483000;
  box-sizing: border-box;
  width: min(${HUD_WIDTH}px, calc(100vw - 24px));
  max-height: calc(100vh - 24px);
  overflow: auto;
  padding: 14px 14px 11px;
  border-radius: 18px;
  color: #dceeff;
  font-family: inherit;
  font-size: 12px;
  line-height: 1.45;
  letter-spacing: 0;
  text-align: left;
  cursor: default;
  user-select: none;
  color-scheme: dark;
  scrollbar-color: rgba(126,180,220,.36) transparent;
  background:
    radial-gradient(110% 130% at 15% 0%, rgba(66,204,255,.15), transparent 43%),
    radial-gradient(100% 120% at 100% 100%, rgba(144,111,255,.13), transparent 50%),
    linear-gradient(155deg, rgba(10,21,38,.975), rgba(4,10,22,.985));
  border: 1px solid rgba(126,217,255,.2);
  box-shadow: 0 22px 60px rgba(0,6,18,.55), 0 0 0 1px rgba(255,255,255,.03) inset, 0 1px 0 rgba(255,255,255,.09) inset;
  backdrop-filter: blur(18px) saturate(130%);
  animation: fleet-hud-in 180ms ease-out both;
}
.fleet-hud::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  opacity: .62;
  background-image:
    radial-gradient(circle at 18% 26%, rgba(255,255,255,.8) 0 1px, transparent 1.3px),
    radial-gradient(circle at 72% 60%, rgba(141,226,255,.65) 0 .8px, transparent 1.2px),
    radial-gradient(circle at 42% 84%, rgba(255,255,255,.5) 0 .7px, transparent 1.1px);
  background-size: 92px 78px, 137px 111px, 61px 67px;
  background-position: 0 0, 23px 17px, 11px 41px;
  mix-blend-mode: screen;
}
.fleet-hud::after {
  content: "";
  position: absolute;
  top: 0;
  left: 22px;
  right: 22px;
  height: 1px;
  pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(98,231,255,.7), transparent);
}
.fleet-hud > * { position: relative; z-index: 1; }
.fleet-hud-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 12px; margin-bottom: 3px; }
.fleet-hud-heading { display: flex; flex: 1 1 140px; flex-direction: column; gap: 2px; min-width: 0; }
.fleet-hud-actions { display: inline-flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; flex: 0 0 auto; gap: 6px; max-width: 100%; }
.fleet-hud-title { display: flex; align-items: center; flex-wrap: wrap; gap: 2px 6px; margin: 0; color: #effbff; font-size: 13px; font-weight: 650; letter-spacing: .08em; line-height: 1.3; overflow-wrap: anywhere; }
.fleet-hud-title svg { width: 14px; height: 14px; color: #82ebff; filter: drop-shadow(0 0 4px rgba(98,231,255,.8)); }
.fleet-hud-eyebrow { color: #7596b6; font-size: 9.5px; line-height: 1.2; letter-spacing: .16em; text-transform: uppercase; }
.fleet-hud-status { display: inline-flex; align-items: center; gap: 6px; flex: none; padding: 4px 8px; border-radius: 999px; background: rgba(8,22,38,.66); border: 1px solid rgba(126,217,255,.14); color: #a9c8df; font-size: 10.5px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.fleet-hud-live-dot { width: 6px; height: 6px; border-radius: 50%; flex: none; background: var(--fleet-link-color, #5fe0d0); box-shadow: 0 0 8px var(--fleet-link-color, #5fe0d0); }
.fleet-hud-count { margin-left: 2px; color: #e8f8ff; font-weight: 600; }
.fleet-hud-close {
  display: inline-grid;
  place-items: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 1px solid rgba(126,217,255,.16);
  border-radius: 8px;
  outline: none;
  background: rgba(8,22,38,.5);
  color: #a9c8df;
  font: inherit;
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
  transition: background 160ms ease, color 160ms ease, border-color 160ms ease;
}
.fleet-hud-close:hover { color: #effbff; background: rgba(98,231,255,.14); border-color: rgba(126,217,255,.34); }
.fleet-hud-close:focus-visible { outline: 2px solid #7ee8ff; outline-offset: 1px; }
.fleet-hud-map { position: relative; width: 100%; aspect-ratio: 360 / 152; margin: 0; }
.fleet-map-links { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.fleet-map-wire { fill: none; stroke: rgba(125,158,204,.24); stroke-width: 1.2; stroke-linecap: round; stroke-dasharray: 2.5 5.5; transition: stroke 180ms ease, opacity 180ms ease; }
.fleet-map-wire.is-live { stroke: var(--fleet-route-color, #62e7ff); stroke-width: 1.8; opacity: .96; stroke-dasharray: 4 5; filter: drop-shadow(0 0 3px var(--fleet-route-color, #62e7ff)); animation: fleet-dash 1.05s linear infinite; }
.fleet-map-wire.is-preview { stroke: var(--dsw-alias-label-secondary, #9ab8d1); stroke-width: 1.6; opacity: .72; stroke-dasharray: 2 4; filter: none; }
.fleet-map-energy { fill: none; stroke: var(--fleet-comet-color, #62e7ff); stroke-width: 2.8; stroke-linecap: round; stroke-dasharray: 9 108; opacity: 0; filter: drop-shadow(0 0 4px var(--fleet-comet-color, #62e7ff)); animation: fleet-map-out 780ms cubic-bezier(.22,.68,.32,1) both; }
.fleet-map-energy.is-in { animation-name: fleet-map-in; }
.fleet-map-node {
  position: absolute;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  margin: 0;
  padding: 4px 5px 3px;
  border: 0;
  border-radius: 12px;
  outline: none;
  background: transparent;
  color: #a8c4db;
  font: inherit;
  cursor: pointer;
  transform: translate(-50%, -50%);
  transition: background 160ms ease, color 160ms ease, opacity 160ms ease;
}
.fleet-map-node:hover,
.fleet-map-node.is-focus { color: #f2fcff; background: radial-gradient(circle at 50% 38%, color-mix(in srgb, var(--fleet-color) 14%, transparent), transparent 72%); }
.fleet-map-node:focus-visible { box-shadow: 0 0 0 2px rgba(98,231,255,.8); }
.fleet-map-node .fleet-star { width: 28px; height: 28px; }
.fleet-map-node .fleet-dot { width: 9px; height: 9px; }
.fleet-map-node.is-lead .fleet-star { width: 34px; height: 34px; }
.fleet-map-node.is-lead .fleet-dot { width: 12px; height: 12px; }
.fleet-map-node.is-lead .fleet-star::before {
  content: "";
  position: absolute;
  inset: -5px;
  z-index: 0;
  border: 1px solid color-mix(in srgb, var(--fleet-color) 30%, transparent);
  border-radius: 50%;
  background: radial-gradient(circle, color-mix(in srgb, var(--fleet-color) 15%, transparent), transparent 68%);
  box-shadow: 0 0 14px color-mix(in srgb, var(--fleet-color) 25%, transparent);
  pointer-events: none;
}
.fleet-map-node[data-state="offline"] .fleet-dot { opacity: .62; }
.fleet-map-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: inherit;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: .04em;
  white-space: nowrap;
  text-shadow: 0 0 9px color-mix(in srgb, var(--fleet-color) 28%, transparent);
}
.fleet-map-node.is-focus .fleet-map-label { text-shadow: 0 0 10px var(--fleet-color); }
.fleet-map-node.is-selected .fleet-map-label {
  color: #f2fcff;
  text-decoration: underline;
  text-decoration-color: color-mix(in srgb, var(--fleet-color) 68%, transparent);
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
}

.fleet-hud-detail { margin-top: 2px; padding: 10px 11px 9px; border-radius: 13px; background: linear-gradient(135deg, rgba(114,215,255,.07), rgba(255,255,255,.028)); border: 1px solid rgba(126,217,255,.12); box-shadow: inset 0 1px 0 rgba(255,255,255,.03); }
.fleet-hud-detail-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.fleet-hud-ident { display: flex; align-items: baseline; gap: 7px; min-width: 0; }
.fleet-hud-name { flex: none; color: var(--fleet-color, #8cecff); font-size: 13px; font-weight: 650; letter-spacing: .04em; text-shadow: 0 0 10px color-mix(in srgb, var(--fleet-color) 30%, transparent); }
.fleet-hud-role { overflow: hidden; color: #8eabc5; font-size: 10.5px; white-space: nowrap; text-overflow: ellipsis; }
.fleet-hud-state { display: inline-flex; align-items: center; gap: 5px; flex: none; padding: 3px 8px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--fleet-color) 24%, transparent); color: var(--fleet-color); background: color-mix(in srgb, var(--fleet-color) 12%, transparent); font-size: 10.5px; font-weight: 600; }
.fleet-hud-state-dot { width: 5px; height: 5px; border-radius: 50%; background: currentColor; box-shadow: 0 0 6px currentColor; }
.fleet-hud-taskline { display: flex; align-items: flex-start; gap: 8px; min-height: 18px; margin-top: 7px; }
.fleet-hud-key { flex: none; padding-top: 1px; color: #6f90ae; font-size: 10px; line-height: 1.5; letter-spacing: .08em; white-space: nowrap; }
.fleet-hud-task { display: -webkit-box; overflow: hidden; color: #d6ebfa; font-size: 11.5px; line-height: 1.5; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.fleet-hud-feed { display: flex; align-items: center; gap: 7px; min-height: 20px; margin-top: 9px; padding: 0 2px; color: #9ab8d1; font-size: 10.5px; }
.fleet-hud-kind { flex: none; padding: 2px 6px; border-radius: 5px; border: 1px solid color-mix(in srgb, var(--fleet-kind-color) 24%, transparent); color: var(--fleet-kind-color); background: color-mix(in srgb, var(--fleet-kind-color) 13%, transparent); font-size: 9.5px; font-weight: 650; letter-spacing: .08em; }
.fleet-hud-route { flex: none; color: #d2eafb; font-weight: 550; white-space: nowrap; }
.fleet-hud-summary { flex: 1; min-width: 0; overflow: hidden; color: #9bb7ce; white-space: nowrap; text-overflow: ellipsis; }
.fleet-hud-ago { flex: none; color: #6f8eaa; font-variant-numeric: tabular-nums; white-space: nowrap; }
.fleet-hud-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 7px; padding: 0 2px; color: #7f9eb9; font-size: 10px; letter-spacing: .035em; }
.fleet-hud-pin { display: inline-flex; align-items: center; gap: 4px; color: #91b2cd; }
.fleet-sr-only {
  position: absolute !important;
  width: 1px !important;
  height: 1px !important;
  padding: 0 !important;
  margin: -1px !important;
  overflow: hidden !important;
  clip: rect(0, 0, 0, 0) !important;
  white-space: nowrap !important;
  border: 0 !important;
}

/* Light theme: pearl glass instead of a dark box over a bright workspace. */
.fleet-starship.is-light .fleet-hud {
  color: #183a52;
  color-scheme: light;
  scrollbar-color: rgba(42,106,132,.38) transparent;
  background:
    radial-gradient(110% 130% at 15% 0%, rgba(26,170,205,.12), transparent 45%),
    radial-gradient(100% 120% at 100% 100%, rgba(123,92,230,.10), transparent 52%),
    linear-gradient(155deg, rgba(255,255,255,.96), rgba(238,248,255,.95));
  border-color: rgba(26,125,157,.22);
  box-shadow: 0 22px 60px rgba(36,80,110,.20), 0 0 0 1px rgba(255,255,255,.45) inset, 0 1px 0 rgba(255,255,255,.95) inset;
}
.fleet-starship.is-light .fleet-hud::before {
  opacity: .34;
  mix-blend-mode: multiply;
  background-image:
    radial-gradient(circle at 18% 26%, rgba(28,111,146,.7) 0 1px, transparent 1.3px),
    radial-gradient(circle at 72% 60%, rgba(25,121,152,.55) 0 .8px, transparent 1.2px),
    radial-gradient(circle at 42% 84%, rgba(49,101,135,.45) 0 .7px, transparent 1.1px);
}
.fleet-starship.is-light .fleet-hud::after { background: linear-gradient(90deg, transparent, rgba(24,164,190,.7), transparent); }
.fleet-starship.is-light .fleet-hud-title { color: #102f47; }
.fleet-starship.is-light .fleet-hud-title svg { color: #078ba3; filter: drop-shadow(0 0 4px rgba(10,145,170,.35)); }
.fleet-starship.is-light .fleet-hud-eyebrow { color: #4d7590; }
.fleet-starship.is-light .fleet-hud-status { color: #315f79; background: rgba(255,255,255,.65); border-color: rgba(25,107,138,.15); }
.fleet-starship.is-light .fleet-hud-close { color: #315f79; background: rgba(255,255,255,.55); border-color: rgba(25,107,138,.18); }
.fleet-starship.is-light .fleet-hud-close:hover { color: #0d314a; background: rgba(12,152,184,.12); border-color: rgba(25,107,138,.34); }
.fleet-starship.is-light .fleet-hud-close:focus-visible { outline-color: #087f98; }
.fleet-starship.is-light .fleet-hud-live-dot { filter: brightness(.72) saturate(1.25); box-shadow: 0 0 6px rgba(23,165,145,.45); }
.fleet-starship.is-light .fleet-hud-count { color: #0c3049; }
.fleet-starship.is-light .fleet-map-wire { stroke: rgba(41,107,142,.24); }
.fleet-starship.is-light .fleet-map-wire.is-live { filter: brightness(.72) saturate(1.25) drop-shadow(0 0 2px rgba(20,130,155,.28)); }
.fleet-starship.is-light .fleet-map-wire.is-preview { stroke: #4d7690; opacity: .72; }
.fleet-starship.is-light .fleet-map-node { color: #4a708c; }
.fleet-starship.is-light .fleet-map-node:hover,
.fleet-starship.is-light .fleet-map-node.is-focus { color: #0d314a; background: radial-gradient(circle at 50% 38%, color-mix(in srgb, var(--fleet-color) 18%, transparent), transparent 72%); }
.fleet-starship.is-light .fleet-map-node.is-selected .fleet-map-label { color: #0d314a; }
.fleet-starship.is-light .fleet-map-label { text-shadow: 0 1px 8px rgba(255,255,255,.95); }
.fleet-starship.is-light .fleet-map-node.is-focus .fleet-map-label { text-shadow: 0 0 8px color-mix(in srgb, var(--fleet-color) 45%, white); }
.fleet-starship.is-light .fleet-hud-detail { background: linear-gradient(135deg, rgba(12,152,184,.08), rgba(255,255,255,.55)); border-color: rgba(16,110,140,.16); box-shadow: inset 0 1px 0 rgba(255,255,255,.78); }
.fleet-starship.is-light .fleet-hud-name { color: color-mix(in srgb, var(--fleet-color) 42%, #0b324a); text-shadow: none; }
.fleet-starship.is-light .fleet-hud-role { color: #426780; }
.fleet-starship.is-light .fleet-hud-state { color: color-mix(in srgb, var(--fleet-color) 44%, #0a3044); background: color-mix(in srgb, var(--fleet-color) 17%, white); border-color: color-mix(in srgb, var(--fleet-color) 32%, transparent); }
.fleet-starship.is-light .fleet-hud-key { color: #426780; }
.fleet-starship.is-light .fleet-hud-task { color: #143a54; }
.fleet-starship.is-light .fleet-hud-feed { color: #426a82; }
.fleet-starship.is-light .fleet-hud-kind { color: color-mix(in srgb, var(--fleet-kind-color) 42%, #0b324a); background: color-mix(in srgb, var(--fleet-kind-color) 16%, white); border-color: color-mix(in srgb, var(--fleet-kind-color) 32%, transparent); }
.fleet-starship.is-light .fleet-hud-route { color: #12364e; }
.fleet-starship.is-light .fleet-hud-summary { color: #4a6d84; }
.fleet-starship.is-light .fleet-hud-ago { color: #426780; }
.fleet-starship.is-light .fleet-hud-foot { color: #42677f; }
.fleet-starship.is-light .fleet-hud-pin { color: #315c77; }

@keyframes fleet-breathe {
  0%, 100% { opacity: .68; transform: scale(.92); box-shadow: 0 0 4px color-mix(in srgb, var(--fleet-color) 58%, transparent), 0 0 8px color-mix(in srgb, var(--fleet-color) 26%, transparent); }
  50% { opacity: 1; transform: scale(1.08); box-shadow: 0 0 8px 1px var(--fleet-color), 0 0 15px color-mix(in srgb, var(--fleet-color) 48%, transparent); }
}
@keyframes fleet-spin { to { transform: rotate(360deg); } }
@keyframes fleet-alert {
  0%, 100% { opacity: .52; transform: scale(.9); }
  50% { opacity: 1; transform: scale(1.09); }
}
@keyframes fleet-ping {
  0% { transform: scale(.35); opacity: .9; }
  70% { opacity: .55; }
  100% { transform: scale(1.25); opacity: 0; }
}
@keyframes fleet-settle {
  0% { opacity: .95; transform: scale(.45); box-shadow: 0 0 8px var(--fleet-color); }
  55% { opacity: .78; }
  100% { opacity: .44; transform: scale(1); box-shadow: 0 0 0 transparent; }
}
@keyframes fleet-flow { from { background-position: 0 0; } to { background-position: 14px 0; } }
@keyframes fleet-impact {
  0% { opacity: .96; transform: scale(.45); }
  65% { opacity: .52; }
  100% { opacity: 0; transform: scale(2.15); }
}
@keyframes fleet-brand-pulse {
  0% { filter: drop-shadow(0 0 1px transparent); transform: rotate(0deg) scale(1); }
  32% { filter: drop-shadow(0 0 6px var(--fleet-pulse-color, #62e7ff)); transform: rotate(18deg) scale(1.14); }
  100% { filter: drop-shadow(0 0 1px transparent); transform: rotate(0deg) scale(1); }
}
@keyframes fleet-warp-out {
  0% { left: -8px; opacity: 0; transform: scale(.35); }
  12% { opacity: 1; }
  76% { opacity: 1; }
  100% { left: calc(100% + 1px); opacity: 0; transform: scale(1.15); }
}
@keyframes fleet-warp-in {
  0% { left: calc(100% + 1px); opacity: 0; transform: scale(.35); }
  12% { opacity: 1; }
  76% { opacity: 1; }
  100% { left: -8px; opacity: 0; transform: scale(1.15); }
}
@keyframes fleet-dash { to { stroke-dashoffset: -18; } }
@keyframes fleet-map-out {
  0% { stroke-dashoffset: 0; opacity: 0; }
  8% { opacity: 1; }
  88% { opacity: 1; }
  100% { stroke-dashoffset: -108; opacity: 0; }
}
@keyframes fleet-map-in {
  0% { stroke-dashoffset: -108; opacity: 0; }
  8% { opacity: 1; }
  88% { opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 0; }
}
@keyframes fleet-hud-in {
  0% { opacity: 0; transform: translateY(-6px) scale(.97); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}

@media (max-width: 1000px) {
  .fleet-brand { display: none; }
  .fleet-link { width: 12px; margin: 0; }
  .fleet-node { gap: 3px; }
}
@media (max-width: 760px) {
  .fleet-node.is-member .fleet-name { display: none; }
  .fleet-node { gap: 0; padding: 0 1px; }
  .fleet-link { width: 8px; }
  .fleet-starship { gap: 2px; padding: 0 2px; }
}
@media (prefers-reduced-motion: reduce) {
  .fleet-dot, .fleet-orbit, .fleet-link::before, .fleet-link.is-transit::before,
  .fleet-map-wire.is-live, .fleet-hud, .fleet-starship.is-pulsing .fleet-brand,
  .fleet-node.is-hit .fleet-star::after, .fleet-map-node.is-hit .fleet-star::after {
    animation: none !important;
  }
  .fleet-comet, .fleet-map-energy { display: none !important; }
  .fleet-node.is-hit .fleet-star::after,
  .fleet-map-node.is-hit .fleet-star::after { opacity: 0; }
}
    `;

    function StarCore({ state }) {
      return h(
        'span',
        { className: 'fleet-star', 'data-state': state, 'aria-hidden': 'true' },
        h('span', { className: 'fleet-orbit' }),
        h('span', { className: 'fleet-dot' }),
      );
    }

    function BrandGlyph() {
      return h(
        'svg',
        { viewBox: '0 0 16 16', fill: 'none', focusable: 'false', 'aria-hidden': 'true' },
        h('path', { d: 'M8 1.1l1.5 5.4L15 8l-5.5 1.5L8 14.9 6.5 9.5 1 8l5.5-1.5L8 1.1z', fill: 'currentColor' }),
      );
    }

    function clip(text, max) {
      const value = String(text ?? '').replace(/\s+/g, ' ').trim();
      return value.length <= max ? value : `${value.slice(0, Math.max(0, max - 1))}…`;
    }

    function timeAgo(time, now, tr, isZh) {
      const timestamp = Number(time);
      if (!Number.isFinite(timestamp) || timestamp <= 0) return '';
      const diff = Math.max(0, Number(now) - timestamp);
      if (diff < 10000) return tr('time.justNow');
      if (diff < 60000) {
        const n = Math.max(1, Math.floor(diff / 1000));
        return isZh ? `${n} 秒前` : `${n}s ago`;
      }
      if (diff < 3600000) {
        const n = Math.max(1, Math.floor(diff / 60000));
        return isZh ? `${n} 分钟前` : `${n}m ago`;
      }
      if (diff < 86400000) {
        const n = Math.max(1, Math.floor(diff / 3600000));
        return isZh ? `${n} 小时前` : `${n}h ago`;
      }
      const n = Math.max(1, Math.floor(diff / 86400000));
      return isZh ? `${n} 天前` : `${n}d ago`;
    }

    function useFleetSnapshot(sessionId, fleet, activityRef, setPulse) {
      const [snapshot, setSnapshot] = React.useState(null);
      const [linkState, setLinkState] = React.useState('connecting');

      React.useEffect(() => {
        if (typeof sessionId !== 'string' || sessionId.length === 0 || !fleet || typeof fleet.load !== 'function') {
          setSnapshot(null);
          setLinkState('offline');
          return undefined;
        }
        let disposed = false;
        let timer = null;
        let inflight = null;

        const accept = (data) => {
          if (disposed || !data || !Array.isArray(data.members)) return;
          setSnapshot(data);
          setLinkState('live');

          const latest = Array.isArray(data.interactions)
            ? data.interactions.find((item) => item && item.kind !== 'user')
            : null;
          const activity = activityRef.current;
          if (activity.sessionId !== sessionId) {
            activity.sessionId = sessionId;
            activity.lastId = latest?.id ?? null;
          } else if (latest && latest.id !== activity.lastId) {
            activity.lastId = latest.id;
            setPulse({
              id: latest.id,
              from: latest.from,
              to: latest.to,
              kind: latest.kind,
            });
          }
        };

        const load = async () => {
          if (disposed) return;
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
            timer = setTimeout(load, 1500);
            return;
          }
          let abortTimer = null;
          try {
            const controller = new AbortController();
            inflight = controller;
            abortTimer = setTimeout(() => controller.abort(), 5000);
            const result = await fleet.load(sessionId, controller.signal);
            if (!disposed && result && result.ok === true) accept(result.value);
            else if (!disposed) setLinkState('reconnecting');
          } catch {
            if (!disposed) setLinkState('reconnecting');
          } finally {
            if (abortTimer !== null) clearTimeout(abortTimer);
            inflight = null;
          }
          if (!disposed) timer = setTimeout(load, 1500);
        };
        void load();

        return () => {
          disposed = true;
          if (timer !== null) clearTimeout(timer);
          try { inflight?.abort?.(); } catch { /* noop */ }
        };
      }, [sessionId, fleet]);

      return [snapshot, linkState];
    }

    function FleetStarship({ sessionId, t, fleet, theme }) {
      const tr = typeof t === 'function' ? t : (key) => DICTS.zh[key] || key;
      const isZh = tr('trigger') === '星舰';
      const reactId = typeof React.useId === 'function' ? React.useId() : 'fleet';
      const hudId = `fleet-hud-${String(reactId).replace(/[^a-zA-Z0-9_-]/g, '')}`;
      const [colorScheme, setColorScheme] = React.useState(() => theme?.getScheme?.() === 'light' ? 'light' : 'dark');
      const activityRef = React.useRef({ sessionId: null, lastId: null });
      const [pulse, setPulse] = React.useState(null);
      const [snapshot, linkState] = useFleetSnapshot(sessionId, fleet, activityRef, setPulse);
      const [hoverKey, setHoverKey] = React.useState(null);
      const [selectedKey, setSelectedKey] = React.useState(null);
      const [hovering, setHovering] = React.useState(false);
      const [pinned, setPinned] = React.useState(false);
      const [hudPos, setHudPos] = React.useState(null);
      const rootRef = React.useRef(null);
      const triggerRef = React.useRef(null);
      const suppressFocusOpenRef = React.useRef(false);
      const leaveTimerRef = React.useRef(null);
      const isOpen = hovering || pinned;

      React.useEffect(() => {
        if (!theme || typeof theme.subscribe !== 'function') return undefined;
        const sync = () => setColorScheme(theme.getScheme() === 'light' ? 'light' : 'dark');
        sync();
        return theme.subscribe(sync);
      }, [theme]);

      React.useEffect(() => {
        if (!pulse) return undefined;
        const timer = setTimeout(() => {
          setPulse((current) => (current && current.id === pulse.id ? null : current));
        }, 1900);
        return () => clearTimeout(timer);
      }, [pulse]);

      React.useEffect(() => () => {
        if (leaveTimerRef.current !== null) clearTimeout(leaveTimerRef.current);
      }, []);

      React.useEffect(() => {
        if (!isOpen) return undefined;
        const place = () => {
          const node = rootRef.current;
          if (!node) return;
          const rect = node.getBoundingClientRect();
          const viewportWidth = window.innerWidth || 1024;
          const viewportHeight = window.innerHeight || 768;
          const width = Math.min(HUD_WIDTH, viewportWidth - 24);
          const left = Math.max(12, Math.min(rect.right - width, viewportWidth - width - 12));
          const preferredTop = rect.bottom + 10;
          const top = Math.min(Math.max(8, preferredTop), Math.max(12, viewportHeight - 380));
          setHudPos({ left: Math.round(left), top: Math.round(top) });
        };
        place();
        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, true);
        const positionTimer = setInterval(place, 500);
        let resizeObserver = null;
        if (typeof ResizeObserver !== 'undefined' && rootRef.current) {
          resizeObserver = new ResizeObserver(place);
          resizeObserver.observe(rootRef.current);
        }
        return () => {
          clearInterval(positionTimer);
          window.removeEventListener('resize', place);
          window.removeEventListener('scroll', place, true);
          resizeObserver?.disconnect();
        };
      }, [isOpen]);

      const current = new Map(
        (Array.isArray(snapshot?.members) ? snapshot.members : []).map((member) => [member.key, member]),
      );
      const crew = CREW.map((fallback) => {
        const member = current.get(fallback.key);
        const state = member && STATE_META[member.state] !== undefined ? member.state : 'offline';
        return {
          key: fallback.key,
          callsign: member?.callsign || fallback.callsign,
          title: member?.title || ROLE_META[fallback.key]?.title || fallback.title,
          state,
          stateLabel: tr(`state.${state}`),
          detail: member?.stateDetail || '',
          currentTask: member?.currentTask || null,
          lastInteraction: member?.lastInteraction || null,
          lastInteractionLabel: member?.lastInteractionLabel || '',
        };
      });

      const latestInteraction = Array.isArray(snapshot?.interactions)
        ? snapshot.interactions.find((item) => item && item.kind !== 'user')
        : null;
      let activeKey = null;
      if (latestInteraction) {
        if (latestInteraction.from === 'lead' && latestInteraction.to !== 'lead') activeKey = latestInteraction.to;
        else if (latestInteraction.to === 'lead' && latestInteraction.from !== 'lead' && latestInteraction.from !== 'user') activeKey = latestInteraction.from;
      }
      const isLight = colorScheme === 'light';
      const isStale = linkState === 'reconnecting' || linkState === 'offline';
      const hasActiveKey = crew.some((member) => member.key === activeKey);
      const preferredKey = hoverKey || (pinned ? selectedKey : null) || (hasActiveKey ? activeKey : null) || 'lead';
      const displayKey = preferredKey;
      const focusKey = preferredKey;
      const callsignFor = (key) => crew.find((member) => member.key === key)?.callsign
        || (key === 'user' ? (isZh ? '用户' : 'User') : key);
      const latestRouteLabel = latestInteraction
        ? `${callsignFor(latestInteraction.from)} → ${callsignFor(latestInteraction.to)}`
        : '';
      const activeCount = snapshot?.counts?.activeMembers;
      const connectedCount = snapshot?.counts?.connected;
      const crewCount = snapshot?.counts?.members ?? crew.length;
      const linkLabel = linkState === 'live' ? tr('linkLive') : linkState === 'reconnecting' ? tr('linkReconnecting') : linkState === 'offline' ? tr('linkOffline') : tr('loading');
      const barTitle = snapshot
        ? `${tr('brand')} · ${linkLabel} · ${tr('active')} ${activeCount ?? '–'}/${crewCount}${latestInteraction ? ` · ${tr('recent')}: ${latestRouteLabel}` : ''}`
        : `${tr('brand')} · ${linkLabel}`;

      const indexOf = (key) => crew.findIndex((member) => member.key === key);
      let pulseInfo = null;
      if (pulse) {
        const fromIndex = indexOf(pulse.from);
        const toIndex = indexOf(pulse.to);
        if (pulse.kind === 'delegate' && fromIndex === 0 && toIndex > 0) {
          pulseInfo = { dir: 'out', memberKey: pulse.to, targetIndex: toIndex, destKey: pulse.to, color: '#62e7ff', speed: 110 };
        } else if ((pulse.kind === 'return' || pulse.kind === 'completion') && fromIndex > 0 && toIndex === 0) {
          pulseInfo = { dir: 'in', memberKey: pulse.from, targetIndex: fromIndex, destKey: 'lead', color: '#ffd27a', speed: 110 };
        }
      }

      const routeColor = latestInteraction?.kind === 'return' || latestInteraction?.kind === 'completion' ? '#ffd27a' : '#62e7ff';
      const linkColor = linkState === 'live' ? '#5fe0d0' : linkState === 'reconnecting' ? '#ffc45b' : '#7a858e';
      const rootStyle = {
        '--fleet-accent': linkState === 'live' ? (isLight ? '#087f8c' : '#5ad8ca') : '#7a858e',
        '--fleet-route-color': routeColor,
        '--fleet-pulse-color': pulseInfo?.color ?? '#62e7ff',
        '--fleet-link-color': linkColor,
      };

      const closeFleet = (restoreFocus = false) => {
        if (leaveTimerRef.current !== null) {
          clearTimeout(leaveTimerRef.current);
          leaveTimerRef.current = null;
        }
        const active = typeof document !== 'undefined' ? document.activeElement : null;
        const activeInHud = !!(active && typeof active.closest === 'function' && active.closest('[data-fleet-hud]'));
        setPinned(false);
        setHovering(false);
        setHoverKey(null);
        setSelectedKey(null);
        if (restoreFocus && activeInHud) {
          const fallbackKey = selectedKey || activeKey || 'lead';
          const restore = () => {
            const trigger = triggerRef.current && triggerRef.current.isConnected ? triggerRef.current : null;
            const target = trigger || rootRef.current?.querySelector(`[data-fleet-node][data-agent-key="${fallbackKey}"]`);
            if (!target || typeof target.focus !== 'function') return;
            suppressFocusOpenRef.current = true;
            try { target.focus({ preventScroll: true }); } catch { target.focus(); }
            setTimeout(() => { suppressFocusOpenRef.current = false; }, 0);
          };
          if (typeof requestAnimationFrame === 'function') requestAnimationFrame(restore);
          else restore();
        }
      };

      // Escape works even after focus moves to the editor; outside clicks dismiss a pinned HUD.
      React.useEffect(() => {
        if (!isOpen) return undefined;
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          event.stopPropagation();
          closeFleet(true);
        };
        const onPointerDown = (event) => {
          if (rootRef.current && !rootRef.current.contains(event.target)) closeFleet(false);
        };
        document.addEventListener('keydown', onKeyDown, true);
        document.addEventListener('pointerdown', onPointerDown, true);
        return () => {
          document.removeEventListener('keydown', onKeyDown, true);
          document.removeEventListener('pointerdown', onPointerDown, true);
        };
      }, [isOpen, selectedKey, activeKey]);

      const nodeTitle = (member) => {
        const parts = [`${member.callsign} · ${member.stateLabel}`];
        if (member.detail) parts.push(member.detail);
        if (member.currentTask?.subject) parts.push(clip(member.currentTask.subject, 46));
        if (member.lastInteractionLabel) {
          const summary = member.lastInteraction?.summary ? `: ${clip(member.lastInteraction.summary, 42)}` : '';
          parts.push(`${tr('recent')}: ${member.lastInteractionLabel}${summary}`);
        }
        return parts.join(' — ');
      };

      const node = (member) => {
        const meta = STATE_META[member.state] || STATE_META.offline;
        const color = isLight ? (STATE_COLOR_LIGHT[member.state] || meta.color) : meta.color;
        const focus = focusKey === member.key;
        const hit = pulseInfo?.destKey === member.key;
        const pressed = pinned && selectedKey === member.key;
        const arrival = pulseInfo ? Math.max(0, (pulseInfo.targetIndex - 1) * pulseInfo.speed) + 520 : 0;
        return h(
          'span',
          { key: member.key, className: 'fleet-item', role: 'listitem' },
          h(
            'button',
            {
              type: 'button',
              className: `fleet-node ${member.key === 'lead' ? 'is-lead' : 'is-member'}${focus ? ' is-focus' : ''}${hit ? ' is-hit' : ''}`,
              'data-agent-key': member.key,
              'data-state': member.state,
              'data-fleet-node': '',
              'aria-label': nodeTitle(member),
              'aria-pressed': pressed,
              style: { '--fleet-color': color, '--fleet-speed': meta.speed, '--fleet-arrival': `${arrival}ms` },
              onMouseEnter: () => setHoverKey(member.key),
              onFocus: (event) => {
                if (suppressFocusOpenRef.current) return;
                triggerRef.current = event.currentTarget;
                setHoverKey(member.key);
              },
              onClick: (event) => {
                triggerRef.current = event.currentTarget;
                if (pinned && selectedKey === member.key) {
                  closeFleet(false);
                } else {
                  setSelectedKey(member.key);
                  setHoverKey(member.key);
                  setPinned(true);
                }
              },
            },
            h(StarCore, { state: member.state }),
            h('span', { className: 'fleet-name' }, member.callsign),
          ),
        );
      };

      const link = (before, after, edgeIndex) => {
        const transit = pulseInfo !== null && edgeIndex < pulseInfo.targetIndex;
        const delay = pulseInfo === null
          ? 0
          : pulseInfo.dir === 'out'
            ? edgeIndex * pulseInfo.speed
            : (pulseInfo.targetIndex - 1 - edgeIndex) * pulseInfo.speed;
        return h(
          'span',
          {
            key: `link-${before.key}-${after.key}`,
            className: `fleet-link${transit ? ' is-transit' : ''}`,
            'aria-hidden': 'true',
            'data-fleet-link': '',
            'data-link-state': transit ? 'transit' : 'idle',
          },
          transit
            ? h('span', {
              key: `${pulse.id}-${pulseInfo.dir}-${edgeIndex}`,
              className: `fleet-comet is-${pulseInfo.dir}`,
              'data-fleet-comet': pulseInfo.dir,
              style: { '--fleet-delay': `${delay}ms`, '--fleet-comet-color': pulseInfo.color },
            })
            : null,
        );
      };

      const selected = crew.find((member) => member.key === displayKey) || crew[0];
      const selectedMeta = STATE_META[selected.state] || STATE_META.offline;
      const selectedColor = isLight ? (STATE_COLOR_LIGHT[selected.state] || selectedMeta.color) : selectedMeta.color;
      const selectedStatusKey = selected.currentTask?.status ? `task.${selected.currentTask.status}` : '';
      const translatedStatus = selectedStatusKey ? tr(selectedStatusKey) : '';
      const selectedStatus = translatedStatus === selectedStatusKey
        ? String(selected.currentTask?.status || '').replace(/_/g, ' ')
        : translatedStatus;
      const taskText = selected.currentTask?.subject
        || tr('hudNoTask');
      const feedMeta = INTERACTION_META[latestInteraction?.kind] || INTERACTION_META.user;
      const feedKindLabel = latestInteraction ? tr(`kind.${latestInteraction.kind}`) : '';
      const feedRoute = latestRouteLabel;
      const feedAgo = latestInteraction
        ? timeAgo(latestInteraction.time, snapshot?.generatedAt ?? Date.now(), tr, isZh)
        : '';
      const liveText = pulseInfo && latestInteraction
        ? `${feedKindLabel} · ${feedRoute}`
        : '';

      const hud = isOpen && hudPos
        ? h(
          'div',
          {
            id: hudId,
            className: 'fleet-hud',
            'data-fleet-hud': '',
            'data-fleet-stale': isStale ? 'true' : 'false',
            role: 'region',
            'aria-label': tr('hudTitle'),
            style: { left: hudPos.left, top: hudPos.top, maxHeight: `calc(100vh - ${hudPos.top + 12}px)` },
            onClick: (event) => event.stopPropagation(),
          },
          h(
            'div',
            { className: 'fleet-hud-head' },
            h(
              'div',
              { className: 'fleet-hud-heading' },
              h('div', { className: 'fleet-hud-title' }, h(BrandGlyph), h('span', null, tr('hudTitle'))),
              h('div', { className: 'fleet-hud-eyebrow' }, tr('hudEyebrow')),
            ),
            h(
              'div',
              { className: 'fleet-hud-actions' },
              h(
                'div',
                { className: 'fleet-hud-status' },
                h('span', { className: 'fleet-hud-live-dot', 'aria-hidden': 'true' }),
                h('span', null, linkLabel),
                h('span', { className: 'fleet-hud-count' }, `${tr('hudCount')} ${activeCount ?? '–'}/${crewCount}`),
              ),
              h('button', {
                type: 'button',
                className: 'fleet-hud-close',
                'aria-label': tr('hudClose'),
                title: tr('hudClose'),
                onClick: () => closeFleet(true),
              }, '×'),
            ),
          ),
          h(
            'div',
            { className: 'fleet-hud-map' },
            h(
              'svg',
              { className: 'fleet-map-links', viewBox: `0 0 ${MAP_W} ${MAP_H}`, 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMid meet' },
              crew.filter((member) => member.key !== 'lead').map((member) => {
                const wireKey = `wire-${member.key}`;
                const live = activeKey !== null && member.key === activeKey;
                const preview = hoverKey !== null && hoverKey !== activeKey && member.key === hoverKey;
                const energy = pulseInfo !== null && pulseInfo.memberKey === member.key;
                return h(
                  React.Fragment,
                  { key: wireKey },
                  h('path', {
                    className: `fleet-map-wire${live ? ' is-live' : ''}${preview ? ' is-preview' : ''}`,
                    d: MAP_PATHS[member.key],
                    'data-fleet-wire': member.key,
                    'data-link-state': live ? 'live' : preview ? 'preview' : 'idle',
                  }),
                  energy
                    ? h('path', {
                      key: `${pulse.id}-map-${member.key}`,
                      className: `fleet-map-energy is-${pulseInfo.dir}`,
                      d: MAP_PATHS[member.key],
                      pathLength: 100,
                      'data-fleet-energy': pulseInfo.dir,
                      style: { '--fleet-comet-color': pulseInfo.color },
                    })
                    : null,
                );
              }),
            ),
            crew.map((member) => {
              const meta = STATE_META[member.state] || STATE_META.offline;
              const color = isLight ? (STATE_COLOR_LIGHT[member.state] || meta.color) : meta.color;
              const position = MAP_NODES[member.key] || MAP_NODES.lead;
              const focus = displayKey === member.key;
              const pressed = pinned && selectedKey === member.key;
              const hit = pulseInfo?.destKey === member.key;
              return h(
                'button',
                {
                  key: `map-${member.key}`,
                  type: 'button',
                  className: `fleet-map-node ${member.key === 'lead' ? 'is-lead' : 'is-member'}${focus ? ' is-focus' : ''}${pressed ? ' is-selected' : ''}${hit ? ' is-hit' : ''}`,
                  'data-agent-key': member.key,
                  'data-state': member.state,
                  'data-fleet-map-node': '',
                  'aria-label': nodeTitle(member),
                  'aria-pressed': pressed,
                  style: {
                    left: `${(position.x / MAP_W) * 100}%`,
                    top: `${(position.y / MAP_H) * 100}%`,
                    '--fleet-color': color,
                    '--fleet-speed': meta.speed,
                    '--fleet-arrival': `${pulseInfo ? 640 : 0}ms`,
                  },
                  onMouseEnter: () => setHoverKey(member.key),
                  onFocus: () => {
                    if (suppressFocusOpenRef.current) return;
                    setHoverKey(member.key);
                  },
                  onClick: () => {
                    setSelectedKey(member.key);
                    setHoverKey(member.key);
                    setPinned(true);
                  },
                },
                h(StarCore, { state: member.state }),
                h('span', { className: 'fleet-map-label' }, member.callsign),
              );
            }),
          ),
          h(
            'div',
            { className: 'fleet-hud-detail', style: { '--fleet-color': selectedColor }, 'data-fleet-detail': selected.key },
            h(
              'div',
              { className: 'fleet-hud-detail-top' },
              h(
                'div',
                { className: 'fleet-hud-ident' },
                h('span', { className: 'fleet-hud-name' }, selected.callsign),
                h('span', { className: 'fleet-hud-role' }, selected.title),
              ),
              h(
                'span',
                { className: 'fleet-hud-state' },
                h('span', { className: 'fleet-hud-state-dot', 'aria-hidden': 'true' }),
                h('span', null, selectedStatus ? `${selected.stateLabel} · ${selectedStatus}` : selected.stateLabel),
              ),
            ),
            h(
              'div',
              { className: 'fleet-hud-taskline' },
              h('span', { className: 'fleet-hud-key' }, tr('hudTask')),
              h('span', { className: 'fleet-hud-task' }, taskText),
            ),
          ),
          h(
            'div',
            { className: 'fleet-hud-feed', 'data-fleet-feed': '' },
            latestInteraction
              ? h(
                React.Fragment,
                null,
                h('span', { className: 'fleet-hud-kind', style: { '--fleet-kind-color': feedMeta.color } }, feedKindLabel),
                h('span', { className: 'fleet-hud-route' }, feedRoute),
                h('span', { className: 'fleet-hud-summary', title: latestInteraction.summary || '' }, latestInteraction.summary || ''),
                h('span', { className: 'fleet-hud-ago' }, feedAgo),
              )
              : h('span', { className: 'fleet-hud-summary' }, tr('hudNoInteraction')),
          ),
          h(
            'div',
            { className: 'fleet-hud-foot' },
            h('span', { className: 'fleet-hud-pin' }, pinned ? tr('hudPinned') : tr('hudHint')),
            h('span', null, `${tr('hudConnected')} ${connectedCount ?? '–'}/${crewCount}`),
          ),
        )
        : null;

      return h(
        React.Fragment,
        null,
        h('style', { key: 'fleet-starship-style' }, CSS),
        h(
          'div',
          {
            ref: rootRef,
            className: `fleet-starship is-${colorScheme}${isStale ? ' is-stale' : ''}${pulseInfo ? ' is-pulsing' : ''}`,
            'data-fleet-starship': '',
            'data-fleet-link-state': linkState,
            'data-fleet-scheme': colorScheme,
            'data-fleet-open': isOpen ? 'true' : 'false',
            'data-fleet-pulse': pulseInfo?.dir || 'idle',
            role: 'group',
            'aria-label': barTitle,
            style: rootStyle,
            onMouseEnter: () => {
              if (leaveTimerRef.current !== null) {
                clearTimeout(leaveTimerRef.current);
                leaveTimerRef.current = null;
              }
              setHovering(true);
            },
            onMouseLeave: () => {
              if (leaveTimerRef.current !== null) clearTimeout(leaveTimerRef.current);
              leaveTimerRef.current = setTimeout(() => {
                leaveTimerRef.current = null;
                const active = typeof document !== 'undefined' ? document.activeElement : null;
                if (active && rootRef.current && rootRef.current.contains(active)) return;
                setHovering(false);
                setHoverKey(null);
              }, 180);
            },
            onFocus: () => {
              if (leaveTimerRef.current !== null) {
                clearTimeout(leaveTimerRef.current);
                leaveTimerRef.current = null;
              }
              if (!suppressFocusOpenRef.current) setHovering(true);
            },
            onBlur: (event) => {
              const next = event.relatedTarget;
              if (next && rootRef.current && rootRef.current.contains(next)) return;
              setHovering(false);
              setHoverKey(null);
            },
          },
          h(
            'button',
            {
              type: 'button',
              className: 'fleet-launcher',
              'aria-label': tr('hudOpen'),
              'aria-expanded': isOpen,
              'aria-controls': hudId,
              title: tr('hudOpen'),
              onFocus: (event) => {
                if (suppressFocusOpenRef.current) return;
                triggerRef.current = event.currentTarget;
              },
              onClick: (event) => {
                triggerRef.current = event.currentTarget;
                if (pinned) closeFleet(false);
                else {
                  if (!selectedKey) setSelectedKey(activeKey || 'lead');
                  setPinned(true);
                }
              },
            },
            h('span', { className: 'fleet-brand', 'aria-hidden': 'true' }, h(BrandGlyph)),
            h('span', { className: 'fleet-chevron', 'aria-hidden': 'true' }, '▾'),
          ),
          h(
            'span',
            { className: 'fleet-crew', role: 'list', 'aria-label': tr('brand') },
            crew.map((member, index) => h(
              React.Fragment,
              { key: member.key },
              index > 0 ? link(crew[index - 1], member, index) : null,
              node(member),
            )),
          ),
          h('span', {
            className: 'fleet-sr-only',
            role: 'status',
            'aria-live': 'polite',
            'aria-atomic': 'true',
            'data-fleet-live': '',
          }, liveText),
          hud,
        ),
      );
    }

    return {
      inject: ['slots', 'locale', 'connection', 'theme'],
      apply(ctx) {
        const fleet = {
          load: (sessionId, signal) => ctx.connection.rpc.call('/fit-starship', 'snapshot', { sessionId }, signal),
        };
        const themeState = { scheme: ctx.theme.getTheme().active.colorScheme === 'light' ? 'light' : 'dark' };
        const themeListeners = new Set();
        ctx.effect(() => ctx.on('theme/change', (snapshot) => {
          const next = snapshot?.active?.colorScheme === 'light' ? 'light' : 'dark';
          if (next === themeState.scheme) return;
          themeState.scheme = next;
          for (const listener of themeListeners) listener();
        }), 'fleet-starship: theme listener');
        const theme = {
          getScheme: () => themeState.scheme,
          subscribe: (listener) => {
            themeListeners.add(listener);
            return () => themeListeners.delete(listener);
          },
        };
        ctx.effect(() => ctx.locale.register(NS, { zh: DICTS.zh, en: DICTS.en }), 'fleet-starship: locale dictionaries');
        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities',
          id: 'dsh-starship-titlebar',
          order: -3,
          label: () => ctx.locale.bind(NS)('trigger'),
          locale: NS,
          inject: () => ({ fleet, theme }),
        }, FleetStarship));
      },
    };
  },
});
