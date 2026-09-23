import type { HandFixture, TrackerResult } from '../tracking/types'

/**
 * Writes the latest result in the exact shape of tests/fixtures/hands/*.json to the console and clipboard,
 * so a real recording can replace a synthetic fixture file as-is.
 */
export function recordFixture(result: TrackerResult | null): void {
  if (!result) {
    console.info('[fixture] nothing to record: start tracking and show a hand first')
    return
  }
  const fixture: HandFixture = {
    synthetic: false,
    note: '',
    recordedAt: new Date().toISOString(),
    timestamp: result.timestamp,
    width: result.width,
    height: result.height,
    hands: result.hands,
  }
  const json = JSON.stringify(fixture, null, 2)
  console.log(json)
  navigator.clipboard?.writeText(json).then(
    () => console.info(`[fixture] copied ${result.hands.length} hand(s) to the clipboard`),
    () => console.info('[fixture] clipboard unavailable; copy the JSON above'),
  )
}
