const GAP = 60
const STEPS = [0, 1, -1, 2, -2]

// The free place nearest the middle of the view, so new shapes do not land on others.
export function freeSpot(elements, center, { width, height }) {
  const spots = STEPS.flatMap((row) => STEPS.map((column) => ({
    x: center.x - width / 2 + column * (width + GAP),
    y: center.y - height / 2 + row * (height + GAP),
  })))
  const hits = (spot) => elements.some((el) => (
    el.x < spot.x + width && el.x + el.width > spot.x && el.y < spot.y + height && el.y + el.height > spot.y
  ))
  // A full view: offset each new shape so none hides another completely.
  return spots.find((spot) => !hits(spot)) ?? { x: spots[0].x + (elements.length % 10) * 12, y: spots[0].y + (elements.length % 10) * 12 }
}
