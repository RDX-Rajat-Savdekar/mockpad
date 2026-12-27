import { CaptureUpdateAction, convertToExcalidrawElements } from '@excalidraw/excalidraw'
import { freeSpot } from '../../utils/boardSpot'
import '../../styles/rounds.css'

const SIZE = { width: 150, height: 70 }

const SHAPES = [
  { name: 'Client', type: 'rectangle', roundness: { type: 3 }, strokeColor: '#e2e2e2' },
  { name: 'Service', type: 'rectangle', strokeColor: '#7ab3f5' },
  { name: 'Database', type: 'ellipse', strokeColor: '#8fd88f' },
  { name: 'Queue', type: 'rectangle', strokeColor: '#e0a552', strokeStyle: 'dashed' },
  { name: 'Cache', type: 'diamond', strokeColor: '#f59ac0' },
]

// Adds ordinary shapes, so they move, copy, undo and sync like anything drawn by hand.
export default function BoardShapes({ api }) {
  function add({ name, ...style }) {
    const elements = api.getSceneElements()
    const appState = api.getAppState()
    const zoom = appState.zoom.value
    const spot = freeSpot(elements, {
      x: appState.width / 2 / zoom - appState.scrollX,
      y: appState.height / 2 / zoom - appState.scrollY,
    }, SIZE)
    const added = convertToExcalidrawElements([{
      ...SIZE, ...spot, ...style, strokeWidth: 2, roughness: 0,
      label: { text: name, fontSize: 16, fontFamily: 2, strokeColor: '#e2e2e2' },
    }])
    api.updateScene({
      elements: [...api.getSceneElementsIncludingDeleted(), ...added],
      appState: { selectedElementIds: { [added[0].id]: true } },
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    })
  }

  return (
    <div className="rd-shapes" role="group" aria-label="Add a shape to the whiteboard">
      <span>Add</span>
      {SHAPES.map((shape) => (
        <button key={shape.name} className="rd-btn" onClick={() => add(shape)}>{shape.name}</button>
      ))}
    </div>
  )
}
