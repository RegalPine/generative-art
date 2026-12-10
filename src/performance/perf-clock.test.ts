import { describe, expect, it } from 'vitest'
import { createManualClock, fixedClock } from './perf-clock'

describe('createManualClock', () => {
  it('starts at initial value', () => {
    expect(createManualClock(100).clock.now()).toBe(100)
  })
  it('defaults to 0', () => {
    expect(createManualClock().clock.now()).toBe(0)
  })
  it('advance moves the clock forward', () => {
    const m = createManualClock(0)
    m.advance(16)
    m.advance(16)
    expect(m.clock.now()).toBe(32)
    expect(m.current()).toBe(32)
  })
  it('rejects backward motion', () => {
    const m = createManualClock(10)
    expect(() => m.advance(-1)).toThrow(RangeError)
  })
  it('clock.now reflects advances via injected reference', () => {
    const m = createManualClock(0)
    const clock = m.clock
    m.advance(250)
    expect(clock.now()).toBe(250)
  })
})

describe('fixedClock', () => {
  it('always returns the same value', () => {
    const c = fixedClock(42)
    expect(c.now()).toBe(42)
    expect(c.now()).toBe(42)
  })
})
