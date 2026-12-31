#!/usr/bin/env node
/**
 * Records a portfolio demo of MockPad (home → room → collab → run).
 * Requires client on :5173 and y-websocket server on :1234.
 *
 *   cd scripts && npm install && npx playwright install chromium
 *   node record-demo.mjs
 */

import { chromium } from 'playwright'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const RAW_DIR = path.join(ROOT, 'media', 'raw')
const FRAMES_DIR = path.join(RAW_DIR, 'frames')
const BASE = process.env.MOCKPAD_URL ?? 'http://127.0.0.1:5173'
const VIEWPORT = { width: 1440, height: 900 }

const FULL_DEMO_CODE = `def solve(nums, target):
    left, right = 0, len(nums) - 1
    while left < right:
        total = nums[left] + nums[right]
        if total == target:
            return [left, right]
        elif total < target:
            left += 1
        else:
            right -= 1
    return []

print(solve([2, 7, 11, 15], 9))
`

async function sleep(ms) {
  await new Promise((r) => setTimeout(r, ms))
}

async function moveTo(page, locator, steps = 16) {
  const el = locator.first()
  await el.waitFor({ state: 'visible', timeout: 20000 })
  const box = await el.boundingBox()
  if (!box) return
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps })
}

async function click(page, locator, steps = 16) {
  await moveTo(page, locator, steps)
  await sleep(160)
  await locator.first().click()
}

function cursorInitScript() {
  return () => {
    const style = document.createElement('style')
    style.textContent = `
      #mockpad-demo-cursor {
        position: fixed; top: 0; left: 0;
        width: 18px; height: 18px;
        margin-left: -3px; margin-top: -3px;
        border-radius: 50%;
        background: rgba(59, 130, 246, 0.35);
        border: 2px solid #93c5fd;
        box-shadow: 0 0 0 1px rgba(0,0,0,0.45), 0 4px 12px rgba(0,0,0,0.4);
        pointer-events: none;
        z-index: 2147483647;
        transform: translate(-50%, -50%);
      }
      #mockpad-demo-cursor.down {
        background: rgba(59, 130, 246, 0.7);
        transform: translate(-50%, -50%) scale(0.82);
      }
    `
    const cursor = document.createElement('div')
    cursor.id = 'mockpad-demo-cursor'
    const mount = () => {
      if (!document.getElementById('mockpad-demo-cursor')) {
        document.documentElement.appendChild(style)
        document.documentElement.appendChild(cursor)
      }
    }
    document.addEventListener('DOMContentLoaded', mount)
    mount()
    document.addEventListener('mousemove', (e) => {
      cursor.style.left = `${e.clientX}px`
      cursor.style.top = `${e.clientY}px`
    }, { passive: true })
    document.addEventListener('mousedown', () => cursor.classList.add('down'))
    document.addEventListener('mouseup', () => cursor.classList.remove('down'))
  }
}

async function waitForRoom(page) {
  await page.waitForFunction(
    () => document.body?.innerText?.includes('▶ Run') || document.body?.innerText?.includes('Got it'),
    null,
    { timeout: 30000 },
  )
}

async function dismissTips(page) {
  const gotIt = page.getByRole('button', { name: /Got it/i })
  try {
    await gotIt.waitFor({ state: 'visible', timeout: 8000 })
    await sleep(600)
    await click(page, gotIt)
    await gotIt.waitFor({ state: 'hidden', timeout: 5000 })
  } catch {
    // already dismissed
  }
}

async function startCapture(page, dir) {
  await rm(dir, { recursive: true, force: true })
  await mkdir(dir, { recursive: true })
  const session = await page.context().newCDPSession(page)
  let i = 0
  session.on('Page.screencastFrame', async (frame) => {
    const name = `f${String(i).padStart(5, '0')}.jpg`
    i += 1
    try {
      await writeFile(path.join(dir, name), Buffer.from(frame.data, 'base64'))
      await session.send('Page.screencastFrameAck', { sessionId: frame.sessionId })
    } catch {
      // page already closed
    }
  })
  await session.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 88,
    maxWidth: VIEWPORT.width,
    maxHeight: VIEWPORT.height,
    everyNthFrame: 1,
  })
  return {
    stop: async () => {
      try { await session.send('Page.stopScreencast') } catch { /* ignore */ }
      await sleep(300)
      return i
    },
  }
}

async function main() {
  await mkdir(RAW_DIR, { recursive: true })

  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-dev-shm-usage'],
  })

  const recorded = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
    colorScheme: 'dark',
  })
  await recorded.addInitScript(cursorInitScript())

  const peer = await browser.newContext({
    viewport: VIEWPORT,
    colorScheme: 'dark',
  })

  const page = await recorded.newPage()
  const peerPage = await peer.newPage()
  const capture = await startCapture(page, FRAMES_DIR)

  try {
    await page.goto(BASE, { waitUntil: 'networkidle' })
    await page.waitForSelector('text=MockPad')
    await sleep(800)

    const nameInput = page.getByPlaceholder('Enter your name...')
    await click(page, nameInput)
    await nameInput.fill('')
    await page.keyboard.type('Rajat', { delay: 70 })
    await sleep(350)

    await click(page, page.getByRole('button', { name: 'Create New Room' }))
    await waitForRoom(page)
    await dismissTips(page)
    await sleep(500)

    const roomUrl = page.url()

    await peerPage.goto(roomUrl, { waitUntil: 'domcontentloaded' })
    await waitForRoom(peerPage)
    await dismissTips(peerPage)
    await sleep(1200)

    await click(page, page.getByRole('button', { name: 'Resources' }))
    await sleep(450)
    await click(page, page.getByRole('button', { name: /Two Pointers/i }))
    await sleep(600)
    await click(page, page.getByRole('button', { name: 'Insert into editor' }))
    await sleep(1000)

    await page.evaluate((code) => {
      const ed = window.monaco?.editor?.getEditors?.()?.[0]
      if (ed) ed.setValue(code)
    }, FULL_DEMO_CODE)
    await sleep(500)
    const source = await page.evaluate(() => window.monaco?.editor?.getEditors?.()?.[0]?.getValue?.() ?? '')
    console.log('line3:', JSON.stringify(source.split('\n')[2]))
    console.log('has top-level print:', /^\s*print\(solve/m.test(source))

    await click(page, page.getByRole('button', { name: '45m' }))
    await sleep(250)
    await click(page, page.getByTitle('Start'))
    await sleep(400)

    const runBtn = page.getByRole('button', { name: /▶ Run/ })
    await click(page, runBtn)
    const gotOutput = await page.waitForFunction(
      () => {
        const text = document.querySelector('pre')?.textContent ?? ''
        return /\[0,\s*1\]/.test(text)
      },
      null,
      { timeout: 15000 },
    ).then(() => true).catch(() => false)

    if (!gotOutput) {
      const shown = await page.locator('pre').first().textContent()
      console.log('first run missed [0, 1]; output was:', JSON.stringify(shown))
      await page.evaluate((code) => {
        const ed = window.monaco?.editor?.getEditors?.()?.[0]
        if (ed) ed.setValue(code)
      }, FULL_DEMO_CODE)
      await sleep(400)
      await click(page, page.getByRole('button', { name: /Run/ }))
      await page.waitForFunction(
        () => /\[0,\s*1\]/.test(document.querySelector('pre')?.textContent ?? ''),
        null,
        { timeout: 15000 },
      ).catch(() => {})
    }
    console.log('final output:', JSON.stringify(await page.locator('pre').first().textContent()))
    await sleep(2000)

    await click(page, page.getByRole('button', { name: 'Whiteboard' }))
    await sleep(1500)
    await click(page, page.getByRole('button', { name: 'Code' }))
    await sleep(1200)
  } finally {
    const frames = await capture.stop()
    await peer.close()
    await recorded.close()
    await browser.close()
    console.log(`captured ${frames} frames → ${FRAMES_DIR}`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
