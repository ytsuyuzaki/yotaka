import electronPath from 'electron'
import { _electron as electron } from 'playwright'
import { spawnSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'

function electronEnv () {
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  return env
}

function canLaunchElectron () {
  const result = spawnSync(electronPath, ['--no-sandbox', '--version'], {
    encoding: 'utf8',
    env: electronEnv()
  })
  if (result.status === 0) {
    return true
  }

  const message = result.stderr || result.stdout || 'unknown error'
  process.stderr.write(`Skipping Electron e2e tests: ${message}\n`)
  return false
}

export default {
  async afterEach () {
    this.timeout(10000)

    try {
      if (this.app) await this.app.close()
    } finally {
      if (this.userData) fs.rmSync(this.userData, { recursive: true, force: true })
    }
  },
  async beforeEach () {
    this.timeout(10000)
    if (!canLaunchElectron()) {
      this.skip()
    }

    this.userData = fs.mkdtempSync(path.join(os.tmpdir(), 'yotaka-e2e-'))
    const media = path.join(this.userData, 'media [test]')
    fs.mkdirSync(media)
    fs.writeFileSync(path.join(media, 'episode.mp3'), 'test')
    fs.writeFileSync(path.join(media, '.hidden.mp3'), 'test')
    fs.writeFileSync(path.join(this.userData, 'config.json'), JSON.stringify({ media: { path: media } }))

    this.app = await electron.launch({
      executablePath: electronPath,
      args: [`--user-data-dir=${this.userData}`, 'dist/electron/main.js'],
      env: electronEnv(),
      timeout: 10000
    })
  }
}
