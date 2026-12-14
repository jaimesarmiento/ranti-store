import { describe, expect, it } from 'vitest'
import { DEPARTAMENTOS } from '../../shared/utils/shipping'
import { districtsOf, provincesOf } from '../../shared/utils/ubigeo'

describe('ubigeo', () => {
  it('covers every department, province and district without repeated names', () => {
    const districts = DEPARTAMENTOS.flatMap(d => provincesOf(d).map(p => districtsOf(d, p)))
    expect(districts).toHaveLength(196)
    expect(districts.flat()).toHaveLength(1893)
    for (const list of districts) expect(new Set(list).size).toBe(list.length)
  })

  it('tells apart places with the same name', () => {
    expect(districtsOf('Lima', 'Lima')).toContain('Miraflores')
    expect(districtsOf('Arequipa', 'Arequipa')).toContain('Miraflores')
    expect(districtsOf('Cusco', 'Cusco')).not.toContain('Miraflores')
  })

  it('returns nothing until the previous level is chosen', () => {
    expect(provincesOf(undefined)).toEqual([])
    expect(districtsOf('Lima', undefined)).toEqual([])
    expect(districtsOf('Lima', 'Arequipa')).toEqual([])
  })
})
