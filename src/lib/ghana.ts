// Ghana as rows of dots: pairs of [first dot, how many], from the top down.
// Generated from Natural Earth's public domain borders.
export const STEP = 0.088
export const TOP = 11.2
export const LEFT = -3.3
const ROWS: number[][] = [[],[34,2],[33,5],[5,25,31,6],[6,32],[5,32],[5,32],[4,32],[5,33],[5,34],[6,34],[5,36],[6,36],[6,36],[6,36],[6,36],[7,35],[6,35],[7,35],[6,35],[7,35],[6,36],[7,34],[7,33,41,2],[8,36],[7,36],[7,37],[6,37],[7,36],[7,36],[8,36],[8,35],[8,34],[8,34],[9,34],[8,36],[9,36],[9,36],[9,37],[9,35],[8,37],[8,36],[7,38],[6,38],[6,39],[5,39],[5,40],[4,40],[4,40],[4,39],[4,40],[4,41],[4,41],[3,41],[3,42],[2,42],[2,42],[1,42],[1,43],[1,44],[1,44],[1,45],[1,45],[1,46],[2,47],[1,48],[3,47],[2,49],[3,47],[3,46],[4,45],[3,45],[4,36],[4,34],[6,30],[6,27],[7,26],[6,25],[6,23],[6,19],[3,1,5,19],[5,15],[10,9],[12,5],[13,3],[]]

/** Every dot as [longitude, latitude]. */
export const DOTS: [number, number][] = ROWS.flatMap((row, k) => {
  const out: [number, number][] = []
  for (let r = 0; r < row.length; r += 2)
    for (let i = row[r]; i < row[r] + row[r + 1]; i++) out.push([LEFT + (k % 2) * (STEP / 2) + i * STEP, TOP - k * STEP * 0.866])
  return out
})
