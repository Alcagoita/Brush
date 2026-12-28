/**
 * achievements.ts — every achievement the app shows: its icon and points.
 *
 * KAN-655: the server decides who earns what (functions/src/rewards.ts); the
 * app only reads. KAN-684: each is earned once and shown only then. The points
 * are the server's (functions/src/achievementDefs.ts), and a test compares them.
 */

import type { AchievementType } from '../types';

export type AchievementIconKey = 'check' | 'sun' | 'flame' | 'pin' | 'star' | 'medal' | 'users' | 'level';

export const ACHIEVEMENTS: Record<AchievementType, { icon: AchievementIconKey; points: number }> = {
  first_task:       { icon: 'check', points: 5 },
  first_brush:      { icon: 'check', points: 10 },
  right_place:      { icon: 'pin',   points: 10 },
  worth_wait:       { icon: 'flame', points: 10 },
  custom_cat:       { icon: 'star',  points: 5 },
  out_about:        { icon: 'pin',   points: 10 },
  task_shared:      { icon: 'users', points: 10 },
  friend_task:      { icon: 'users', points: 10 },
  challenge_winner: { icon: 'medal', points: 5 },
  challenge_tie:    { icon: 'level', points: 5 },

  sushi:            { icon: 'pin',   points: 20 },
  pizza:            { icon: 'pin',   points: 20 },
  bakery:           { icon: 'pin',   points: 20 },
  ice_cream:        { icon: 'pin',   points: 20 },
  coffee_first:     { icon: 'sun',   points: 20 },
  the_usual:        { icon: 'pin',   points: 20 },
  full_cupboards:   { icon: 'pin',   points: 20 },
  flowers:          { icon: 'pin',   points: 20 },
  library:          { icon: 'pin',   points: 20 },
  park:             { icon: 'pin',   points: 20 },
  post:             { icon: 'pin',   points: 20 },
  fresh_cut:        { icon: 'pin',   points: 20 },
  beach:            { icon: 'pin',   points: 20 },
  museum:           { icon: 'pin',   points: 20 },
  landmark:         { icon: 'pin',   points: 20 },
  gym:              { icon: 'pin',   points: 20 },

  ten_kinds:        { icon: 'star',  points: 20 },
  twenty_kinds:     { icon: 'star',  points: 40 },
  before_birds:     { icon: 'sun',   points: 20 },
  night_owl:        { icon: 'star',  points: 20 },
  long_wait:        { icon: 'flame', points: 20 },
  never_forgotten:  { icon: 'flame', points: 40 },
  three_in_one:     { icon: 'check', points: 20 },

  far_10:           { icon: 'pin',   points: 20 },
  far_100:          { icon: 'pin',   points: 40 },
  all_over:         { icon: 'pin',   points: 20 },
  trip_task:        { icon: 'star',  points: 20 },
  day_out:          { icon: 'sun',   points: 20 },
  friends_3:        { icon: 'users', points: 20 },

  strokes_10:       { icon: 'medal', points: 20 },
  strokes_50:       { icon: 'medal', points: 20 },
  strokes_100:      { icon: 'medal', points: 40 },
  strokes_250:      { icon: 'medal', points: 40 },
};
