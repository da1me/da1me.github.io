// What the pages do with notes and requests that people shared, apart from showing them.

/** The limits of firestore.rules, so that nobody writes in vain. */
export const LONGEST = { notes: 5000, asks: 1500, name: 40 }

/** Votes this low close a text. Whoever wants to can still open it. */
const LOW = -3
export const isHidden = post => post.score <= LOW

export const newest = (a, b) => b.at - a.at
export const best = (a, b) => b.score - a.score || newest(a, b)

/** Requests still waiting, and those that got an answer for good. */
export const isSettled = ask => ask.state === 'done' || ask.state === 'no'

/** The count of a text after someone who had voted `was` votes `now`. */
export function counted ({ up, down }, was, now) {
  const one = (vote, side) => (vote === side ? 1 : 0)
  const count = { up: up + one(now, 1) - one(was, 1), down: down + one(now, -1) - one(was, -1) }
  return { ...count, score: count.up - count.down }
}
