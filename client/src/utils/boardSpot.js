const GAP = 50
const STEPS = [-3, -2, -1, 0, 1, 2, 3]

// The free place nearest the middle of `view` ({ x, y, width, height }) that is
// inside it, so a new shape neither lands on another nor out of sight.
export function freeSpot(elements, view, { width, height }) {
  const middle = { x: view.x + (view.width - width) / 2, y: view.y + (view.height - height) / 2 }
  const spots = STEPS.flatMap((row) => STEPS.map((column) => ({
    x: middle.x + column * (width + GAP),
    y: middle.y + row * (height + GAP),
  })))
  const distance = (spot) => Math.hypot(spot.x - middle.x, spot.y - middle.y)
  const inView = (spot) => spot.x >= view.x && spot.x + width <= view.x + view.width && spot.y >= view.y && spot.y + height <= view.y + view.height
  const taken = (spot) => elements.some((el) => (
    el.x < spot.x + width && el.x + el.width > spot.x && el.y < spot.y + height && el.y + el.height > spot.y
  ))
  const free = spots.sort((a, b) => distance(a) - distance(b)).find((spot) => inView(spot) && !taken(spot))
  // A full view: offset each new shape so none hides another completely.
  const offset = (1 + (elements.length % 10)) * 12
  return free ?? { x: middle.x + offset, y: middle.y + offset }
}
