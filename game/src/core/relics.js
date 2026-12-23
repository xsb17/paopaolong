// Pick-1-of-3 Observatory Relic Draft system with real stat/physics modifiers & trade-offs.

export const RELICS = [
  {
    id: 'mirror_prism',
    name: 'Mirror Prism',
    icon: '◇',
    color: '#d49a12',
    reward: '+1 aim bounce & +35% bank pts',
    risk: '1 less press countdown buffer',
  },
  {
    id: 'molten_lens',
    name: 'Molten Lens',
    icon: '◈',
    color: '#e85d1a',
    reward: 'Bank hits crack nearby Frost',
    risk: 'Volatile overheats in 1 hit',
  },
  {
    id: 'pendulum_brake',
    name: 'Pendulum Brake',
    icon: '◐',
    color: '#1f8ab5',
    reward: '+2 press shots each chamber',
    risk: '15% lower falling bucket pts',
  },
  {
    id: 'sunfire_core',
    name: 'Sunfire Core',
    icon: '✦',
    color: '#d94d26',
    reward: 'Bombs grant +20% Overdrive',
    risk: 'Bomb charge cost +5%',
  },
  {
    id: 'refractor_rail',
    name: 'Refractor Rail',
    icon: '⌖',
    color: '#0e9ab8',
    reward: 'Laser pierces +2 extra orbs',
    risk: 'Laser charge cost +5%',
  },
  {
    id: 'gilded_catch',
    name: 'Gilded Catch',
    icon: '♛',
    color: '#c98810',
    reward: 'Center bucket becomes ×7',
    risk: 'Outer ×1 buckets drop to ×0.5',
  },
  {
    id: 'magnet_arc',
    name: 'Magnet Arc',
    icon: '◎',
    color: '#7c4dcc',
    reward: '+22% special charge on pops',
    risk: '12% slower key aim speed',
  },
  {
    id: 'overclock_coil',
    name: 'Overclock Coil',
    icon: '⚡',
    color: '#179b6f',
    reward: 'Overdrive lasts +3.5 seconds',
    risk: '1 less starting press pip',
  },
  {
    id: 'prism_dial',
    name: 'Prism Dial',
    icon: '❋',
    color: '#b83d95',
    reward: 'Prism Orb grants +25% bonus',
    risk: 'Prism cost +5%',
  },
];

export function getRelic(id) {
  return RELICS.find((r) => r.id === id) ?? null;
}

export function hasRelic(relicIds, id) {
  return relicIds.includes(id);
}

/** Compute effective gameplay modifiers from owned relics (real risk-reward trade-offs). */
export function computeRelicMods(relicIds) {
  return {
    extraBounces: hasRelic(relicIds, 'mirror_prism') ? 1 : 0,
    bankBonusScale: hasRelic(relicIds, 'mirror_prism') ? 1.35 : 1,
    pressDelta:
      (hasRelic(relicIds, 'pendulum_brake') ? 2 : 0) -
      (hasRelic(relicIds, 'mirror_prism') ? 1 : 0) -
      (hasRelic(relicIds, 'overclock_coil') ? 1 : 0),
    moltenBank: hasRelic(relicIds, 'molten_lens'),
    volatileHeatLimit: hasRelic(relicIds, 'molten_lens') ? 1 : 2,
    dropScale: hasRelic(relicIds, 'pendulum_brake') ? 0.85 : 1,
    bombOverdriveBonus: hasRelic(relicIds, 'sunfire_core') ? 20 : 0,
    bombCostDelta: hasRelic(relicIds, 'sunfire_core') ? 5 : 0,
    laserExtraHits: hasRelic(relicIds, 'refractor_rail') ? 2 : 0,
    laserCostDelta: hasRelic(relicIds, 'refractor_rail') ? 5 : 0,
    prismBonusScale: hasRelic(relicIds, 'prism_dial') ? 1.25 : 1,
    prismCostDelta: hasRelic(relicIds, 'prism_dial') ? 5 : 0,
    gildedBuckets: hasRelic(relicIds, 'gilded_catch'),
    chargeScale: hasRelic(relicIds, 'magnet_arc') ? 1.22 : 1,
    aimSpeedScale: hasRelic(relicIds, 'magnet_arc') ? 0.88 : 1,
    overdriveExtraSec: hasRelic(relicIds, 'overclock_coil') ? 3.5 : 0,
  };
}

/** Roll 3 distinct unowned relics for the pick-1-of-3 draft screen. */
export function rollRelicDraft(rng, ownedIds) {
  const pool = RELICS.filter((r) => !ownedIds.includes(r.id));
  const source = pool.length >= 3 ? pool.slice() : RELICS.slice();
  const picked = [];
  while (picked.length < 3 && source.length > 0) {
    const idx = rng.int(0, source.length - 1);
    picked.push(source.splice(idx, 1)[0]);
  }
  return picked;
}

export function effectiveSpecialCost(baseDef, mods) {
  if (baseDef.id === 'bomb') return baseDef.cost + mods.bombCostDelta;
  if (baseDef.id === 'laser') return baseDef.cost + mods.laserCostDelta;
  if (baseDef.id === 'prism') return baseDef.cost + mods.prismCostDelta;
  return baseDef.cost;
}
