// lib/ascii/canvas-editor.ts
/**
 * Pure 2D character-grid model for the Advanced ASCII Canvas Editor.
 * Supports brush painting, erasing, flood fill, selection copy, resizing,
 * and importing/exporting plain TXT ASCII art.
 */

export interface CanvasCell {
  char: string;
  color: string;
}

export interface AsciiCanvasGrid {
  cols: number;
  rows: number;
  cells: CanvasCell[][];
}

export const DEFAULT_BRUSH_CHARS = ["#", "@", "*", "+", "=", "-", ".", "█", "▓", "▒", "░", "/", "\\", "|", "_"];

export function createEmptyGrid(
  cols: number,
  rows: number,
  defaultColor = "#e6edf3"
): AsciiCanvasGrid {
  const safeCols = Math.max(4, Math.min(160, Math.round(cols)));
  const safeRows = Math.max(4, Math.min(80, Math.round(rows)));
  const cells: CanvasCell[][] = Array.from({ length: safeRows }, () =>
    Array.from({ length: safeCols }, () => ({ char: " ", color: defaultColor }))
  );
  return { cols: safeCols, rows: safeRows, cells };
}

export function cloneGrid(grid: AsciiCanvasGrid): AsciiCanvasGrid {
  return {
    cols: grid.cols,
    rows: grid.rows,
    cells: grid.cells.map((row) => row.map((c) => ({ ...c }))),
  };
}

export function resizeGrid(
  grid: AsciiCanvasGrid,
  newCols: number,
  newRows: number,
  defaultColor = "#e6edf3"
): AsciiCanvasGrid {
  const next = createEmptyGrid(newCols, newRows, defaultColor);
  const copyRows = Math.min(grid.rows, next.rows);
  const copyCols = Math.min(grid.cols, next.cols);
  for (let y = 0; y < copyRows; y++) {
    for (let x = 0; x < copyCols; x++) {
      next.cells[y][x] = { ...grid.cells[y][x] };
    }
  }
  return next;
}

export function paintCell(
  grid: AsciiCanvasGrid,
  x: number,
  y: number,
  char: string,
  color: string
): AsciiCanvasGrid {
  if (y < 0 || y >= grid.rows || x < 0 || x >= grid.cols) return grid;
  const next = cloneGrid(grid);
  next.cells[y][x] = { char: char.slice(0, 1) || " ", color };
  return next;
}

export function eraseCell(
  grid: AsciiCanvasGrid,
  x: number,
  y: number,
  defaultColor = "#e6edf3"
): AsciiCanvasGrid {
  return paintCell(grid, x, y, " ", defaultColor);
}

export function floodFillGrid(
  grid: AsciiCanvasGrid,
  startX: number,
  startY: number,
  fillChar: string,
  fillColor: string
): AsciiCanvasGrid {
  if (startY < 0 || startY >= grid.rows || startX < 0 || startX >= grid.cols) {
    return grid;
  }
  const target = grid.cells[startY][startX];
  const nextChar = fillChar.slice(0, 1) || " ";
  if (target.char === nextChar && target.color === fillColor) return grid;

  const next = cloneGrid(grid);
  const stack: Array<[number, number]> = [[startX, startY]];
  const visited = new Uint8Array(next.rows * next.cols);

  while (stack.length > 0) {
    const [cx, cy] = stack.pop()!;
    const idx = cy * next.cols + cx;
    if (visited[idx]) continue;
    visited[idx] = 1;

    const cell = next.cells[cy][cx];
    if (cell.char !== target.char || cell.color !== target.color) continue;

    next.cells[cy][cx] = { char: nextChar, color: fillColor };

    if (cx + 1 < next.cols) stack.push([cx + 1, cy]);
    if (cx - 1 >= 0) stack.push([cx - 1, cy]);
    if (cy + 1 < next.rows) stack.push([cx, cy + 1]);
    if (cy - 1 >= 0) stack.push([cx, cy - 1]);
  }

  return next;
}

export function extractSelectionText(
  grid: AsciiCanvasGrid,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): string {
  const minX = Math.max(0, Math.min(x1, x2));
  const maxX = Math.min(grid.cols - 1, Math.max(x1, x2));
  const minY = Math.max(0, Math.min(y1, y2));
  const maxY = Math.min(grid.rows - 1, Math.max(y1, y2));

  const lines: string[] = [];
  for (let y = minY; y <= maxY; y++) {
    let line = "";
    for (let x = minX; x <= maxX; x++) {
      line += grid.cells[y][x]?.char || " ";
    }
    lines.push(line);
  }
  return lines.join("\n");
}

export function gridToPlainText(grid: AsciiCanvasGrid): string {
  return grid.cells
    .map((row) => row.map((c) => c.char || " ").join("").replace(/\s+$/, ""))
    .join("\n");
}

export function importPlainTextToGrid(
  text: string,
  minCols = 40,
  minRows = 16,
  defaultColor = "#e6edf3"
): AsciiCanvasGrid {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rawLines = normalized.split("\n");
  const maxLineLen = rawLines.reduce((m, l) => Math.max(m, l.length), 0);
  const cols = Math.max(minCols, Math.min(160, maxLineLen));
  const rows = Math.max(minRows, Math.min(80, rawLines.length));

  const grid = createEmptyGrid(cols, rows, defaultColor);
  for (let y = 0; y < Math.min(rows, rawLines.length); y++) {
    const line = rawLines[y];
    for (let x = 0; x < Math.min(cols, line.length); x++) {
      grid.cells[y][x] = { char: line[x] || " ", color: defaultColor };
    }
  }
  return grid;
}
