/**
 * achievementDefs.ts — KAN-684: every achievement, what it gives and how many
 * times its reason has to happen. Each is earned once. The app shows the same
 * points (src/services/achievements.ts); a test there compares the two.
 *
 * Nothing here may reward speed, days in a row, spending or anything done to
 * the body, and nothing about health: friends see these with their dates.
 */
const once = (points: number) => ({ points, target: 1 });

export const ACHIEVEMENT_DEFS = {
  first_task:       once(5),
  first_brush:      once(10),
  right_place:      once(10),
  worth_wait:       once(10),
  custom_cat:       once(5),
  out_about:        { points: 10, target: 3 },
  challenge_winner: once(5),
  challenge_tie:    once(5),
  // KAN-650: a friend took a task you sent; you brushed one a friend sent.
  task_shared:      once(10),
  friend_task:      once(10),

  // Brushed near that kind of place.
  sushi:            once(20),
  pizza:            once(20),
  bakery:           once(20),
  ice_cream:        once(20),
  coffee_first:     once(20),
  the_usual:        { points: 20, target: 5 },
  full_cupboards:   { points: 20, target: 5 },
  flowers:          once(20),
  library:          once(20),
  park:             once(20),
  post:             once(20),
  fresh_cut:        once(20),
  beach:            once(20),
  museum:           once(20),
  landmark:         once(20),
  gym:              once(20),

  // Kinds of place, the time of day, the wait.
  ten_kinds:        { points: 20, target: 10 },
  twenty_kinds:     { points: 40, target: 20 },
  before_birds:     once(20),
  night_owl:        once(20),
  long_wait:        once(20),
  never_forgotten:  once(40),
  three_in_one:     once(20),

  // Distance, trips, friends.
  far_10:           once(20),
  far_100:          once(40),
  all_over:         once(20),
  trip_task:        once(20),
  day_out:          once(20),
  friends_3:        { points: 20, target: 3 },

  // Tasks brushed, ever.
  strokes_10:       { points: 20, target: 10 },
  strokes_50:       { points: 20, target: 50 },
  strokes_100:      { points: 40, target: 100 },
  strokes_250:      { points: 40, target: 250 },
} as const;

export type AchievementType = keyof typeof ACHIEVEMENT_DEFS;

/** They would tell friends when the user is away from home. */
export const NOT_FOR_FRIENDS: readonly string[] = ['far_10', 'far_100'];
