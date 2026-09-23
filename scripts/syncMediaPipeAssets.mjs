#!/usr/bin/env node
// Puts everything the tracker worker loads at runtime under public/mediapipe/ (gitignored):
// the wasm runtime copied out of node_modules and the two landmark models, so the app never
// touches a CDN. Runs on postinstall, predev and prebuild; it is quick when nothing changed.
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const wasmSource = path.join(root, 'node_modules/@mediapipe/tasks-vision/wasm')
const wasmTarget = path.join(root, 'public/mediapipe/wasm')
const modelDir = path.join(root, 'public/mediapipe/models')

// Pinned to an exact version path (never /latest/) and to the SHA-256 of the bytes.
const MODELS = [
  {
    file: 'hand_landmarker.task',
    url: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    sha256: 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1',
  },
  {
    file: 'face_landmarker.task',
    url: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
    sha256: '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff',
  },
]

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const rel = (p) => path.relative(root, p)

async function syncWasm() {
  if (!existsSync(wasmSource)) throw new Error(`${rel(wasmSource)} is missing; run npm install first.`)
  await mkdir(wasmTarget, { recursive: true })
  await cp(wasmSource, wasmTarget, { recursive: true, force: true })
  console.log(`wasm   copied to ${rel(wasmTarget)}`)
}

async function syncModel({ file, url, sha256: expected }) {
  const target = path.join(modelDir, file)
  if (existsSync(target)) {
    if (sha256(await readFile(target)) === expected) {
      console.log(`model  ${file} present, hash verified`)
      return
    }
    console.warn(`model  ${file} is present but its hash does not match the pin; replacing it`)
  }
  console.log(`model  ${file} downloading`)
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Download failed: ${url} answered HTTP ${response.status}`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  const actual = sha256(bytes)
  if (actual !== expected) {
    throw new Error(
      [
        `SHA-256 mismatch for ${file}; nothing was written.`,
        `  url:      ${url}`,
        `  expected: ${expected}`,
        `  actual:   ${actual}`,
        'If upstream legitimately changed the file, verify it and update the pin in scripts/syncMediaPipeAssets.mjs.',
      ].join('\n'),
    )
  }
  await mkdir(modelDir, { recursive: true })
  await writeFile(target, bytes)
  console.log(`model  ${file} saved (${bytes.length} bytes, hash verified)`)
}

try {
  await syncWasm()
  for (const model of MODELS) await syncModel(model)
} catch (error) {
  console.error(`\n[syncMediaPipeAssets] ${error instanceof Error ? error.message : error}\n`)
  process.exit(1)
}
