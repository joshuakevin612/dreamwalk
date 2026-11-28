import { describe, expect, it } from 'vitest'
import { inventedNumbers, textOf } from './numbers.js'

const source = 'Stars: 25475\nForks: 3132\nOpen issues: 145\nDays dead: 2481\nCreated: 2011-01-23'

describe('inventedNumbers', () => {
  it('accepts numbers from the source, with or without commas', () => {
    expect(inventedNumbers('25,475 stars, 3132 forks, 2,481 days.', source)).toEqual([])
  })
  it('reads thin-space and no-break-space thousands groups as one number', () => {
    expect(inventedNumbers('Dead for 2 481 days, 25 475 stars.', source)).toEqual([])
  })
  it('flags large numbers that are not in the source', () => {
    expect(inventedNumbers('It has 1,432 forks and 145 issues.', source)).toEqual(['1432'])
  })
  it('ignores small numbers, versions and years', () => {
    expect(inventedNumbers('Use Node 20, bump to v2.88.0, deprecated in 2020, tag 2026-11-28.', source)).toEqual([])
  })
  it('reports each invented number once', () => {
    expect(inventedNumbers('999 and 999 again', source)).toEqual(['999'])
  })
})

describe('textOf', () => {
  it('collects strings from nested objects and arrays', () => {
    expect(textOf({ a: 'x', b: [{ c: 'y' }, 'z'], d: 3 })).toBe('x\ny\nz\n')
  })
})
