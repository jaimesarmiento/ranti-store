import ubigeo from '../data/ubigeo.json'

// Provinces and districts of each department, with the same department names
// as DEPARTAMENTOS. The list weighs about 30 KB: import it only where the
// address is filled in or checked.

const UBIGEO: Record<string, Record<string, string[]>> = ubigeo

export function provincesOf(departamento?: string): string[] {
  return Object.keys(UBIGEO[departamento ?? ''] ?? {})
}

export function districtsOf(departamento?: string, provincia?: string): string[] {
  return UBIGEO[departamento ?? '']?.[provincia ?? ''] ?? []
}
