// Low stock: shared by the admin panel (badges, filters) and the scheduled
// task that emails the store when a product runs low.

/** Units of the same product allowed in one order. */
export const MAX_QTY_PER_ITEM = 10

/** Products at or below this stock count as low stock. */
export const LOW_STOCK_THRESHOLD = 5

export function isLowStock(stock: number): boolean {
  return stock <= LOW_STOCK_THRESHOLD
}

/**
 * Compares the products that are low right now with the ones already reported
 * by email. New ones get reported; reported ones that recovered are forgotten,
 * so they are reported again if they run low another time.
 */
export function lowStockChanges(lowIds: number[], reportedIds: number[]): { toReport: number[], recovered: number[] } {
  const low = new Set(lowIds)
  const reported = new Set(reportedIds)
  return {
    toReport: lowIds.filter(id => !reported.has(id)),
    recovered: reportedIds.filter(id => !low.has(id)),
  }
}

/** "1 persona espera" / "3 personas esperan" */
export function waitingLabel(count: number): string {
  return count === 1 ? '1 persona espera' : `${count} personas esperan`
}
