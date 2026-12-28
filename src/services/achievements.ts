/**
 * achievements.ts — every achievement the app shows: its icon and points.
 *
 * KAN-655: the server decides who earns what (functions/src/rewards.ts); the
 * app only reads. KAN-684: each is earned once. One that tapping alone can bring
 * is `secret` (owner): its name and what it takes show only once earned. The
 * points are the server's (functions/src/achievementDefs.ts), and a test compares them.
 */

import type { AchievementType } from '../types';

export type AchievementIconKey = 'check' | 'sun' | 'flame' | 'pin' | 'star' | 'medal' | 'users' | 'level';

export const ACHIEVEMENTS: Record<AchievementType, { icon: AchievementIconKey; points: number; secret?: true }> = {
  first_task:       { icon: 'check', points: 5 },
  first_brush:      { icon: 'check', points: 10 },
  right_place:      { icon: 'pin',   points: 10 },
  worth_wait:       { icon: 'flame', points: 10, secret: true },
  custom_cat:       { icon: 'star',  points: 5, secret: true },
  out_about:        { icon: 'pin',   points: 10, secret: true },
  task_shared:      { icon: 'users', points: 10, secret: true },
  friend_task:      { icon: 'users', points: 10, secret: true },
  challenge_winner: { icon: 'medal', points: 5 },
  challenge_tie:    { icon: 'level', points: 5, secret: true },

  sushi:            { icon: 'pin',   points: 20 },
  pizza:            { icon: 'pin',   points: 20 },
  bakery:           { icon: 'pin',   points: 20 },
  ice_cream:        { icon: 'pin',   points: 20 },
  coffee_first:     { icon: 'sun',   points: 20 },
  the_usual:        { icon: 'pin',   points: 20, secret: true },
  full_cupboards:   { icon: 'pin',   points: 20, secret: true },
  flowers:          { icon: 'pin',   points: 20 },
  library:          { icon: 'pin',   points: 20 },
  park:             { icon: 'pin',   points: 20 },
  post:             { icon: 'pin',   points: 20 },
  fresh_cut:        { icon: 'pin',   points: 20 },
  beach:            { icon: 'pin',   points: 20 },
  museum:           { icon: 'pin',   points: 20 },
  landmark:         { icon: 'pin',   points: 20 },
  gym:              { icon: 'pin',   points: 20 },

  ten_kinds:        { icon: 'star',  points: 20, secret: true },
  twenty_kinds:     { icon: 'star',  points: 40, secret: true },
  before_birds:     { icon: 'sun',   points: 20, secret: true },
  night_owl:        { icon: 'star',  points: 20, secret: true },
  long_wait:        { icon: 'flame', points: 20, secret: true },
  never_forgotten:  { icon: 'flame', points: 40, secret: true },
  three_in_one:     { icon: 'check', points: 20, secret: true },

  far_10:           { icon: 'pin',   points: 20 },
  far_100:          { icon: 'pin',   points: 40 },
  all_over:         { icon: 'pin',   points: 20 },
  trip_task:        { icon: 'star',  points: 20, secret: true },
  day_out:          { icon: 'sun',   points: 20, secret: true },
  friends_3:        { icon: 'users', points: 20, secret: true },

  strokes_10:       { icon: 'medal', points: 20, secret: true },
  strokes_50:       { icon: 'medal', points: 20, secret: true },
  strokes_100:      { icon: 'medal', points: 40, secret: true },
  strokes_250:      { icon: 'medal', points: 40, secret: true },
};
