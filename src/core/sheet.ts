/** A row of a spreadsheet. Empty cells are not in the map, whose keys are the letters of the columns. */
export type SheetRow = { line: number; cells: ReadonlyMap<string, string | number> }
