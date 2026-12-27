/**
 * achievements.ts — Achievement definitions.
 *
 * KAN-129: points come from achievements only, each with its own value.
 * KAN-655: the server decides who earns what (functions/src/rewards.ts). The
 * app only reads; these definitions are what it shows.
 */

import type { AchievementType } from '../types';
import { COPY } from '../constants/copy';

// ─── V1 achievement definitions ───────────────────────────────────────────────

const c = COPY.achievements.catalogue;

export interface AchievementDef {
  id:          AchievementType;
  label:       string;
  desc:        string;
  /** Icon key — maps to an AppIcon component in the UI layer. */
  icon:        'check' | 'sun' | 'flame' | 'pin' | 'star' | 'users' | 'medal' | 'level';
  /** Points awarded when this achievement is unlocked (or re-earned). */
  points:      number;
  /** Condition threshold — progress must reach this value to unlock. */
  target:      number;
  /**
   * Whether this achievement can be earned more than once.
   * Repeatable achievements re-award `points` each time they are earned.
   */
  repeatable:  boolean;
}

export const ACHIEVEMENT_DEFS: Record<string, AchievementDef> = {
  // ── Tin tier (KAN-150) — 50 pts total = Bronze threshold ─────────────────
  first_task:   { id: 'first_task',   label: c.firstTaskLabel,   desc: c.firstTaskCondition,   icon: 'check', points: 5,  target: 1,  repeatable: false },
  first_brush:  { id: 'first_brush',  label: c.firstBrushLabel,  desc: c.firstBrushCondition,  icon: 'check', points: 10, target: 1,  repeatable: false },
  right_place:  { id: 'right_place',  label: c.rightPlaceLabel,  desc: c.rightPlaceCondition,  icon: 'pin',   points: 10, target: 1,  repeatable: false },
  worth_wait:   { id: 'worth_wait',   label: c.worthWaitLabel,   desc: c.worthWaitCondition,   icon: 'flame', points: 10, target: 1,  repeatable: false },
  custom_cat:   { id: 'custom_cat',   label: c.customCatLabel,   desc: c.customCatCondition,   icon: 'star',  points: 5,  target: 1,  repeatable: false },
  out_about:    { id: 'out_about',    label: c.outAboutLabel,    desc: c.outAboutCondition,    icon: 'pin',   points: 10, target: 3,  repeatable: false },
  // ── With friends (KAN-650) ────────────────────────────────────────────────
  task_shared:  { id: 'task_shared',  label: c.taskSharedLabel,  desc: c.taskSharedCondition,  icon: 'users', points: 10, target: 1,  repeatable: false },
  friend_task:  { id: 'friend_task',  label: c.friendTaskLabel,  desc: c.friendTaskCondition,  icon: 'users', points: 10, target: 1,  repeatable: false },
  challenge_winner: { id: 'challenge_winner', label: c.challengeWinnerLabel, desc: c.challengeWinnerCondition, icon: 'medal', points: 5, target: 1, repeatable: false },
  challenge_tie:    { id: 'challenge_tie',    label: c.challengeTieLabel,    desc: c.challengeTieCondition,    icon: 'level', points: 5, target: 1, repeatable: false },
  // ── Legacy V1 (kept for existing user data — no longer awarded to new users)
  early_bird:   { id: 'early_bird',   label: c.earlyBirdLabel,   desc: c.earlyBirdCondition,   icon: 'sun',   points: 10, target: 1,   repeatable: true  },
  day_complete: { id: 'day_complete', label: c.dayCompleteLabel, desc: c.dayCompleteCondition, icon: 'check', points: 15, target: 1,   repeatable: true  },
  on_a_roll:    { id: 'on_a_roll',    label: c.onARollLabel,    desc: c.onARollCondition,      icon: 'flame', points: 20, target: 3,   repeatable: true  },
  explorer:     { id: 'explorer',     label: c.explorerLabel,   desc: c.explorerCondition,     icon: 'pin',   points: 25, target: 10,  repeatable: false },
  centurion:    { id: 'centurion',    label: c.centurionLabel,  desc: c.centurionCondition,    icon: 'star',  points: 30, target: 100, repeatable: false },
} as const;
