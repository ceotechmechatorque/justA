// The 3D T-shirt models (public/models/mockups/<id>.glb, prepared by scripts/prep-mockups.mjs), per shirt shape
// (the product's fit). The first model of a fit is its default. Kept apart from teeAsset.js so the page can list
// them without loading three.js.
export const MOCKUPS = [
  { id: 'oversized', label: 'Oversized', fit: 'oversized' },
  { id: 'crew-neck', label: 'Crew neck', fit: 'regular' },
  { id: 'mannequin', label: 'Mannequin', fit: 'regular' },
  { id: 'hanger', label: 'Hanger', fit: 'regular' },
];

export function mockupsFor(fit) {
  const f = fit === 'oversized' ? 'oversized' : 'regular';
  return MOCKUPS.filter((m) => m.fit === f);
}
