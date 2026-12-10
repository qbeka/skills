// Blend by assignment: each facet of a taste is taken whole from one reference, so every value is one a real source uses.
// Pure functions with no imports: the canvas inlines `assign` to re-assign live from a weight slider.

export const FACETS = ['structure', 'ink', 'accent', 'display', 'body', 'measure', 'motion', 'scroll', 'shape', 'density']

/**
 * list: [{ i, w (0..1), s: { facet: strength 0..1 }, L?: { ground, ink }, d?: { facet: 0..1 how much the refs differ } }]
 * → { facet: i | null }
 * By distinctiveness. A facet where the refs differ by under 0.15 is shared: it goes with the structure and counts for nobody.
 * The facets that differ are dealt in proportion to weight (Sainte-Laguë seats), and each goes where it is most distinctive:
 * the deal that maximises strength × difference wins, with three hard rules:
 * a ref only takes a facet it has, ink stays readable on the ground it lands on, and a ref at 30% or more owns a
 * signature facet (accent, display type or shape; a ref with no display size counts its body face as its display type).
 */
export function assign(list) {
  const FACETS = ['structure', 'ink', 'accent', 'display', 'body', 'measure', 'motion', 'scroll', 'shape', 'density']
  const owner = {}
  for (const f of FACETS) owner[f] = null
  if (!list.length) return owner
  const has = (r, f) => (r.s[f] || 0) > 0
  const D = (list.find((r) => r.d) || {}).d || null
  const diff = (f) => (list.filter((r) => has(r, f)).length < 2 ? 1 : D && D[f] != null ? D[f] : 1)
  const order = [...list].sort((a, b) => b.w - a.w || a.i - b.i)
  const avail = FACETS.filter((f) => list.some((r) => has(r, f)))
  const shared = avail.filter((f) => diff(f) < 0.15)
  const open = avail.filter((f) => !shared.includes(f))
  // seats: Sainte-Laguë over the facets that differ
  const seats = new Map(order.map((r) => [r.i, 0]))
  for (let n = 0; n < open.length; n++) {
    const r = order.reduce((a, b) => (b.w / (seats.get(b.i) + 0.5) > a.w / (seats.get(a.i) + 0.5) + 1e-9 ? b : a))
    seats.set(r.i, seats.get(r.i) + 1)
  }
  const sig = (r) => ['accent', 'shape', has(r, 'display') ? 'display' : 'body']
  const lead = (r, f) => (r.s[f] || 0) - Math.max(0, ...list.filter((o) => o !== r).map((o) => o.s[f] || 0))
  // signature facets weigh a fifth more: they are what a person recognises a source by
  // and the page itself (ground, layers) leans to the heaviest ref: at 60/40 the page should look like the 60
  const top = Math.max(...list.map((r) => r.w))
  const value = (r, f) => diff(f) * ((r.s[f] || 0) + lead(r, f)) * (sig(r).includes(f) ? 1.2 : 1) * (f === 'structure' && r.w >= top - 1e-9 && list.some((o) => o.w < top - 0.05) ? 2 : 1)
  // a clear lead (60/40, not 55/45) keeps the page outright: scores alone gave a 40% ref the ground and ink of a 60/40 blend
  const second = order[1]?.w ?? 0
  const keeps = (r, f) => f !== 'structure' || order[0].w - second < 0.15 || !has(order[0], 'structure') || r === order[0]
  const choices = open.map((f) => order.filter((r) => has(r, f) && keeps(r, f)))
  const shareOwner = (pick) => {
    const s = pick.structure ?? null
    return s != null ? s : (order.find((r) => has(r, 'structure')) || order[0]).i
  }
  const score = (pick) => {
    let v = 0
    const held = new Map(order.map((r) => [r.i, 0]))
    for (const f of open) { const r = list.find((x) => x.i === pick[f]); v += value(r, f); held.set(r.i, held.get(r.i) + 1) }
    for (const r of order) v -= 4 * Math.abs(held.get(r.i) - seats.get(r.i))
    for (const r of order) if (r.w >= 0.3 && sig(r).some((f) => open.includes(f) && has(r, f)) && !sig(r).some((f) => pick[f] === r.i)) v -= 20
    const S = list.find((x) => x.i === shareOwner(pick))
    const K = list.find((x) => x.i === (pick.ink ?? (shared.includes('ink') ? S.i : null)))
    if (S && K && S !== K && S.L && K.L && Math.abs(K.L.ink - S.L.ground) < 0.4) v -= 50
    return v
  }
  // every deal when there are few (2 refs: at most 1024), else a greedy draft in seat order
  const total = choices.reduce((n, c) => n * c.length, 1)
  let best = null, bestV = -Infinity
  if (total <= 60000) {
    const idx = choices.map(() => 0)
    for (let k = 0; k < total; k++) {
      const pick = {}
      open.forEach((f, j) => { pick[f] = choices[j][idx[j]].i })
      const v = score(pick)
      if (v > bestV + 1e-9) { bestV = v; best = pick }
      for (let j = 0; j < idx.length; j++) { idx[j]++; if (idx[j] < choices[j].length) break; idx[j] = 0 }
    }
  } else {
    best = {}
    const held = new Map(order.map((r) => [r.i, 0]))
    for (let n = 0; n < open.length; n++) {
      const left = open.filter((f) => best[f] == null)
      const cand = order.filter((r) => left.some((f) => has(r, f)))
      const r = cand.reduce((a, b) => (b.w / (held.get(b.i) + 0.5) > a.w / (held.get(a.i) + 0.5) + 1e-9 ? b : a))
      const f = left.filter((x) => has(r, x)).sort((a, b) => value(r, b) - value(r, a))[0]
      best[f] = r.i
      held.set(r.i, held.get(r.i) + 1)
    }
  }
  Object.assign(owner, best)
  const so = shareOwner(owner)
  for (const f of shared) owner[f] = has(list.find((r) => r.i === so), f) ? so : order.find((r) => has(r, f)).i
  return owner
}

/** the facets whose values differ: only these count as owned */
export const owned = (list, owner) => {
  const has = (r, f) => (r.s[f] || 0) > 0
  const D = (list.find((r) => r.d) || {}).d || null
  return Object.keys(owner).filter((f) => owner[f] != null && (list.filter((r) => has(r, f)).length < 2 || !D || D[f] == null || D[f] >= 0.15))
}
