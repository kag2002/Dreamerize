#!/usr/bin/env node
/**
 * Dreamerize Unlimited-Loop QC State & Quota-Aware Session Manager (`qc-session-manager.mjs`)
 *
 * Eliminates premature early-stopping AND protects long multi-pass QC runs from running out
 * of quota mid-edit by maintaining a persistent checkpoint (`qc-state.json`) and estimating
 * rolling per-pass quota burn so sessions land cleanly near ~5% remaining reserve.
 *
 * 100% SANCTIONED USAGE TELEMETRY:
 *   Never probes undocumented local/host services. Consumes usage ONLY from:
 *     1. User-configured command via `--usage-cmd="<cmd>"` or env `QC_USAGE_CMD`
 *        (stdout JSON: { sessionRemainingPct, weeklyRemainingPct, sessionResetAt })
 *     2. User/script JSON file via `--usage-file=<path>`
 *     3. Explicit CLI flags: `--session-pct=<N> --weekly-pct=<M> --reset-at="<ISO>"`
 *
 * Actions:
 *   --action=init            Initialize or load `qc-state.json`
 *   --action=record-pass     Record completed pass scores, defects & actual quota delta
 *   --action=budget-decision Estimate whether next pass stays >= 5% reserve, or pause/switch/reset
 *   --action=check-done      Strictly evaluate whether ALL photorealism/craft stop-gates pass
 *   --action=status          Print concise resume status summary
 *
 * Examples:
 *   node .agents/skills/world-3d-qc-craft/scripts/qc-session-manager.mjs --map=vietnam-heritage --action=init
 *   node .agents/skills/world-3d-qc-craft/scripts/qc-session-manager.mjs --map=vietnam-heritage --action=budget-decision --session-pct=18 --weekly-pct=45 --reset-at="2026-12-04T20:00:00+07:00"
 *   node .agents/skills/world-3d-qc-craft/scripts/qc-session-manager.mjs --map=vietnam-heritage --action=check-done
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

function parseArgs(argv) {
  const opts = {
    map: 'vietnam-heritage',
    action: 'status',
    state: '',
    usageCmd: process.env.QC_USAGE_CMD || '',
    usageFile: process.env.QC_USAGE_FILE || '',
    sessionPct: null,
    weeklyPct: null,
    resetAt: '',
    reservePct: 5.0,
    weeklyMinPct: 10.0,
    safetyFactor: 1.15,
    passSummaryJson: '',
  };
  for (const arg of argv) {
    if (arg.startsWith('--map=')) opts.map = arg.slice(6);
    else if (arg.startsWith('--action=')) opts.action = arg.slice(9);
    else if (arg.startsWith('--state=')) opts.state = arg.slice(8);
    else if (arg.startsWith('--usage-cmd=')) opts.usageCmd = arg.slice(12);
    else if (arg.startsWith('--usage-file=')) opts.usageFile = arg.slice(13);
    else if (arg.startsWith('--session-pct=')) opts.sessionPct = Number(arg.slice(14));
    else if (arg.startsWith('--weekly-pct=')) opts.weeklyPct = Number(arg.slice(13));
    else if (arg.startsWith('--reset-at=')) opts.resetAt = arg.slice(11);
    else if (arg.startsWith('--reserve-pct=')) opts.reservePct = Number(arg.slice(14)) || 5.0;
    else if (arg.startsWith('--weekly-min-pct=')) opts.weeklyMinPct = Number(arg.slice(17)) || 10.0;
    else if (arg.startsWith('--safety-factor=')) opts.safetyFactor = Number(arg.slice(16)) || 1.15;
    else if (arg.startsWith('--pass-json=')) opts.passSummaryJson = arg.slice(12);
    else if (arg.startsWith('--verifier-file=')) opts.verifierFile = arg.slice(16);
    else if (arg.startsWith('--ref-manifest=')) opts.refManifest = arg.slice(15);
  }
  if (!opts.state) {
    opts.state = path.resolve(`test-results/qc/${opts.map}/qc-state.json`);
  }
  return opts;
}

function defaultState(map) {
  return {
    version: 4,
    map,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    passIndex: 0,
    quotaModel: {
      avgPassQuotaPct: 12.0, // Conservative prior before 2 measured passes
      microPassFraction: 0.4,
      samples: [],
    },
    gates: {
      minObjectCraft: 9.0,
      minPhotorealism1to1: 9.0,
      minArtLookUpAwe: 9.0,
      maxP0: 0,
      maxP1: 0,
      maxP2: 0,
    },
    latestMetrics: {
      p0: null,
      p1: null,
      p2: null,
      objectCraft: null,
      photorealism1to1: null,
      artLookUpAwe: null,
      lintErrors: null,
      webglErrors: null,
      proofCount: 0,
      proofArtifactPath: null,
    },
    backlog: [],
    passHistory: [],
  };
}

function loadState(statePath, map) {
  if (fs.existsSync(statePath)) {
    return JSON.parse(fs.readFileSync(statePath, 'utf8'));
  }
  return defaultState(map);
}

function saveState(statePath, state) {
  state.updatedAt = new Date().toISOString();
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
}

/**
 * Parses usage JSON from a sanctioned user-provided command, file, or CLI flags.
 */
function readUsageTelemetry(opts) {
  let raw = {};
  if (opts.usageCmd) {
    const out = execSync(opts.usageCmd, { encoding: 'utf8', timeout: 15000 }).trim();
    try {
      raw = JSON.parse(out);
    } catch {
      // Fallback regex extraction if user's script prints human-readable lines like "session: 42% weekly: 70%"
      const sMatch = out.match(/session[^0-9]*([0-9]+(?:\.[0-9]+)?)\s*%/i);
      const wMatch = out.match(/weekly[^0-9]*([0-9]+(?:\.[0-9]+)?)\s*%/i);
      const rMatch = out.match(/reset[^0-9]*([0-9]{4}-[0-9]{2}-[0-9]{2}T[^\s,]+)/i);
      if (sMatch) raw.sessionRemainingPct = Number(sMatch[1]);
      if (wMatch) raw.weeklyRemainingPct = Number(wMatch[1]);
      if (rMatch) raw.sessionResetAt = rMatch[1];
    }
  } else if (opts.usageFile && fs.existsSync(opts.usageFile)) {
    raw = JSON.parse(fs.readFileSync(opts.usageFile, 'utf8'));
  }

  const sessionRemainingPct =
    opts.sessionPct !== null && Number.isFinite(opts.sessionPct)
      ? opts.sessionPct
      : Number.isFinite(Number(raw.sessionRemainingPct))
      ? Number(raw.sessionRemainingPct)
      : null;

  const weeklyRemainingPct =
    opts.weeklyPct !== null && Number.isFinite(opts.weeklyPct)
      ? opts.weeklyPct
      : Number.isFinite(Number(raw.weeklyRemainingPct))
      ? Number(raw.weeklyRemainingPct)
      : null;

  const sessionResetAt = opts.resetAt || raw.sessionResetAt || null;

  return {
    available: sessionRemainingPct !== null,
    sessionRemainingPct,
    weeklyRemainingPct,
    sessionResetAt,
    source: opts.usageCmd
      ? 'usage-cmd'
      : opts.usageFile
      ? 'usage-file'
      : opts.sessionPct !== null
      ? 'cli-flags'
      : 'none',
  };
}

function updateQuotaEstimate(state, passDeltaPct) {
  if (!Number.isFinite(passDeltaPct) || passDeltaPct <= 0 || passDeltaPct > 80) return;
  const q = state.quotaModel;
  q.samples.push(Number(passDeltaPct.toFixed(2)));
  if (q.samples.length > 10) q.samples.shift();
  // Weighted EMA favoring recent passes while smoothing variance
  if (q.samples.length === 1) {
    q.avgPassQuotaPct = Number(passDeltaPct.toFixed(2));
  } else {
    const ema = q.avgPassQuotaPct * 0.55 + passDeltaPct * 0.45;
    q.avgPassQuotaPct = Number(Math.max(2.0, ema).toFixed(2));
  }
}

function evaluateBudgetDecision(state, usage, opts) {
  if (!usage.available) {
    return {
      decision: 'TELEMETRY_UNAVAILABLE_ASK_OR_CONTINUE',
      message:
        'No sanctioned usage telemetry provided (--usage-cmd / --usage-file / --session-pct). ' +
        'Configure QC_USAGE_CMD or pass --session-pct/--weekly-pct to enable automatic 5% reserve budgeting.',
      statePassIndex: state.passIndex,
      avgPassQuotaPct: state.quotaModel.avgPassQuotaPct,
    };
  }

  const sRem = usage.sessionRemainingPct;
  const wRem = usage.weeklyRemainingPct;
  const avgFull = state.quotaModel.avgPassQuotaPct;
  const estFullWithMargin = Number((avgFull * opts.safetyFactor).toFixed(2));
  const estMicroWithMargin = Number((avgFull * state.quotaModel.microPassFraction * opts.safetyFactor).toFixed(2));
  const projectedAfterFull = Number((sRem - estFullWithMargin).toFixed(2));
  const projectedAfterMicro = Number((sRem - estMicroWithMargin).toFixed(2));

  let waitSeconds = null;
  if (usage.sessionResetAt) {
    const resetMs = Date.parse(usage.sessionResetAt);
    if (Number.isFinite(resetMs)) {
      // Add 90s grace buffer after reset timestamp
      waitSeconds = Math.max(60, Math.ceil((resetMs - Date.now()) / 1000) + 90);
    }
  }

  let decision;
  let guidance;

  if (projectedAfterFull >= opts.reservePct) {
    decision = 'CONTINUE_FULL_PASS';
    guidance =
      `Safe to run Pass ${state.passIndex + 1} (full Critic -> Fixer -> Verifier loop). ` +
      `Projected session remaining after pass: ~${projectedAfterFull}% (>= ${opts.reservePct}% floor).`;
  } else if (projectedAfterMicro >= opts.reservePct) {
    decision = 'RUN_FINAL_MICRO_PASS';
    guidance =
      `Full pass would dip below ${opts.reservePct}% reserve (projected ${projectedAfterFull}%), ` +
      `but a targeted final micro-pass (~${estMicroWithMargin}%) lands cleanly near ~${projectedAfterMicro}%. ` +
      `Execute 1 micro-pass (top 1-2 defects + lint + proofs), then save checkpoint and pause.`;
  } else if (wRem !== null && wRem >= opts.weeklyMinPct) {
    decision = 'PAUSE_FOR_RESET_OR_SWITCH';
    guidance =
      `Session quota (${sRem}%) cannot safely fit another pass above ${opts.reservePct}% reserve, ` +
      `while Weekly quota is healthy (${wRem}% >= ${opts.weeklyMinPct}%). ` +
      `Checkpoint saved to qc-state.json. Offer user: (1) switch account now & reply "continue", OR ` +
      `(2) schedule auto-resume after reset (${usage.sessionResetAt || 'unknown reset time'}${waitSeconds ? `, in ${waitSeconds}s` : ''}).`;
  } else {
    decision = 'SWITCH_ACCOUNT_NOW';
    guidance =
      `Session quota (${sRem}%) near ${opts.reservePct}% floor and Weekly quota (${wRem ?? 'unknown'}%) < ${opts.weeklyMinPct}%. ` +
      `Checkpoint saved to qc-state.json. Ask user to switch account and reply "continue" to resume from Pass ${state.passIndex + 1}.`;
  }

  return {
    decision,
    guidance,
    passIndex: state.passIndex,
    usage,
    estimates: {
      avgPassQuotaPct: avgFull,
      estFullWithMargin,
      estMicroWithMargin,
      projectedAfterFull,
      projectedAfterMicro,
      reserveFloorPct: opts.reservePct,
      weeklyMinPct: opts.weeklyMinPct,
      waitSecondsUntilReset: waitSeconds,
    },
  };
}

function evaluateDoneGate(state, opts = {}) {
  const m = state.latestMetrics;
  const g = state.gates;
  const failures = [];

  if (state.passIndex < 1) failures.push('No verified QC pass recorded yet.');
  if (!m.verifierBacked) {
    failures.push(
      'ANTI-SCORE-INFLATION GATE: Latest pass was NOT backed by an Independent Verifier report (--verifier-file with itemized per-plate diffs).'
    );
  }
  if (Array.isArray(m.failedPlates) && m.failedPlates.length > 0) {
    failures.push(`Independent Verifier rejected ${m.failedPlates.length} plate(s): ${m.failedPlates.join(', ')}.`);
  }
  if (Number(m.refCompareFatalFlags || 0) > 0) {
    failures.push(`${m.refCompareFatalFlags} 1:1 photo plate(s) still trigger telemetry realism flags (TOO_SMOOTH / WASHED_OUT / COLOR_DIVERGENCE).`);
  }
  if (m.p0 === null || m.p0 > g.maxP0) failures.push(`P0 defects must be ${g.maxP0} (current: ${m.p0}).`);
  if (m.p1 === null || m.p1 > g.maxP1) failures.push(`P1 defects must be ${g.maxP1} (current: ${m.p1}).`);
  if (m.p2 === null || m.p2 > g.maxP2) failures.push(`P2 defects must be ${g.maxP2} (current: ${m.p2}).`);
  if (m.objectCraft === null || m.objectCraft < g.minObjectCraft) {
    failures.push(`Object Craft score must be >= ${g.minObjectCraft}/10 (current: ${m.objectCraft}).`);
  }
  if (m.photorealism1to1 === null || m.photorealism1to1 < g.minPhotorealism1to1) {
    failures.push(`Photorealism 1:1 score must be >= ${g.minPhotorealism1to1}/10 (current: ${m.photorealism1to1}).`);
  }
  if (m.artLookUpAwe === null || m.artLookUpAwe < g.minArtLookUpAwe) {
    failures.push(`Art / Look-Up Awe score must be >= ${g.minArtLookUpAwe}/10 (current: ${m.artLookUpAwe}).`);
  }
  if (m.lintErrors === null || m.lintErrors > 0) failures.push(`pnpm lint errors must be 0 (current: ${m.lintErrors}).`);
  if (m.webglErrors === null || m.webglErrors > 0) failures.push(`WebGL/page errors must be 0 (current: ${m.webglErrors}).`);
  if (!m.proofCount || m.proofCount < 1 || !m.proofArtifactPath) {
    failures.push('Mandatory per-object Visual Proof Artifact with embedded screenshots is missing.');
  }

  return {
    canEnd: failures.length === 0,
    passIndex: state.passIndex,
    remainingBacklogCount: (state.backlog || []).length,
    failures,
  };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const state = loadState(opts.state, opts.map);

  if (opts.action === 'init') {
    saveState(opts.state, state);
    console.log(JSON.stringify({ initialized: true, statePath: opts.state, passIndex: state.passIndex }, null, 2));
    return;
  }

  if (opts.action === 'record-pass') {
    if (!opts.passSummaryJson) {
      throw new Error('--action=record-pass requires --pass-json=<path-or-inline-json>');
    }
    const payload = fs.existsSync(opts.passSummaryJson)
      ? JSON.parse(fs.readFileSync(opts.passSummaryJson, 'utf8'))
      : JSON.parse(opts.passSummaryJson);

    state.passIndex += 1;
    const deltaPct =
      Number.isFinite(payload.sessionPctBefore) && Number.isFinite(payload.sessionPctAfter)
        ? payload.sessionPctBefore - payload.sessionPctAfter
        : Number(payload.quotaUsedPct);
    updateQuotaEstimate(state, deltaPct);

    state.latestMetrics = {
      ...state.latestMetrics,
      ...(payload.metrics || {}),
    };

    // Enforce structured Independent Verifier evidence if --verifier-file is supplied (blocks self-rubber-stamping)
    if (opts.verifierFile) {
      if (!fs.existsSync(opts.verifierFile)) {
        throw new Error(`--verifier-file not found: ${opts.verifierFile}`);
      }
      const vReport = JSON.parse(fs.readFileSync(opts.verifierFile, 'utf8'));
      const plates = Array.isArray(vReport.plates) ? vReport.plates : [];
      if (plates.length < 1 || !vReport.verifierAgentId) {
        throw new Error('Verifier report must include verifierAgentId and non-empty plates[] forensic diffs.');
      }
      const failedPlates = [];
      let sumObj = 0;
      let sumPhoto = 0;
      let sumArt = 0;
      for (const pl of plates) {
        if (!pl.whatStillDiffers || String(pl.whatStillDiffers).trim().length < 5) {
          throw new Error(`Plate "${pl.id}" missing honest whatStillDiffers forensic critique.`);
        }
        sumObj += Number(pl.objectCraft || 0);
        sumPhoto += Number(pl.photorealism1to1 || 0);
        sumArt += Number(pl.artLookUpAwe || 0);
        if (
          Number(pl.objectCraft || 0) < 8.5 ||
          Number(pl.photorealism1to1 || 0) < 8.5 ||
          Number(pl.artLookUpAwe || 0) < 8.5 ||
          pl.verdict !== 'PASS'
        ) {
          failedPlates.push(pl.id);
        }
      }
      state.latestMetrics.verifierBacked = true;
      state.latestMetrics.verifierAgentId = vReport.verifierAgentId;
      state.latestMetrics.failedPlates = failedPlates;
      state.latestMetrics.objectCraft = Number((sumObj / plates.length).toFixed(2));
      state.latestMetrics.photorealism1to1 = Number((sumPhoto / plates.length).toFixed(2));
      state.latestMetrics.artLookUpAwe = Number((sumArt / plates.length).toFixed(2));
    } else {
      state.latestMetrics.verifierBacked = false;
    }

    if (opts.refManifest && fs.existsSync(opts.refManifest)) {
      const refM = JSON.parse(fs.readFileSync(opts.refManifest, 'utf8'));
      const fatalCount = refM.filter(
        (x) => Array.isArray(x.metrics?.realismFlags) && x.metrics.realismFlags.length > 0
      ).length;
      state.latestMetrics.refCompareFatalFlags = fatalCount;
    }

    if (Array.isArray(payload.backlog)) {
      state.backlog = payload.backlog;
    }
    state.passHistory.push({
      passIndex: state.passIndex,
      timestamp: new Date().toISOString(),
      quotaDeltaPct: Number.isFinite(deltaPct) ? Number(deltaPct.toFixed(2)) : null,
      subagentCount: payload.subagentCount ?? null,
      metrics: { ...state.latestMetrics },
      notes: payload.notes || '',
    });

    saveState(opts.state, state);
    console.log(
      JSON.stringify(
        {
          recordedPass: state.passIndex,
          avgPassQuotaPct: state.quotaModel.avgPassQuotaPct,
          doneGate: evaluateDoneGate(state),
        },
        null,
        2
      )
    );
    return;
  }

  if (opts.action === 'budget-decision') {
    const usage = readUsageTelemetry(opts);
    const result = evaluateBudgetDecision(state, usage, opts);
    saveState(opts.state, state);
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (opts.action === 'check-done') {
    console.log(JSON.stringify(evaluateDoneGate(state), null, 2));
    return;
  }

  if (opts.action === 'status') {
    console.log(
      JSON.stringify(
        {
          statePath: opts.state,
          map: state.map,
          passIndex: state.passIndex,
          avgPassQuotaPct: state.quotaModel.avgPassQuotaPct,
          latestMetrics: state.latestMetrics,
          remainingBacklogCount: state.backlog.length,
          doneGate: evaluateDoneGate(state),
        },
        null,
        2
      )
    );
    return;
  }

  throw new Error(`Unknown --action=${opts.action}`);
}

main();
