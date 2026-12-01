import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'
import { detect } from 'package-manager-detector'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { checkHash, checkMtime } from '../src/index.ts'

const execFileAsync = promisify(execFile)
const pm = (await detect())!.name

test('detect package manager', () => {
  expect(pm).toBe('pnpm')
})

test('checkHash', async () => {
  expect(await checkHash(pm)).toBe(true)
})

test('checkMtime', async () => {
  expect(await checkMtime(pm)).toBe(true)
})

describe('workspace', () => {
  const run = path.resolve('src/run.ts')
  let root: string
  let pkgDir: string

  beforeAll(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'stale-dep-'))
    pkgDir = path.join(root, 'packages/app')
    await mkdir(pkgDir, { recursive: true })
    await writeFile(path.join(root, 'pnpm-lock.yaml'), 'lockfileVersion: 1\n')
    await writeFile(path.join(root, 'package.json'), '{"name":"root"}')
    await writeFile(path.join(pkgDir, 'package.json'), '{"name":"app"}')
  })

  afterAll(() => rm(root, { recursive: true, force: true }))

  const exec = (...args: string[]) =>
    execFileAsync(process.execPath, [run, '-p', 'pnpm', ...args], {
      cwd: pkgDir,
    })

  test('detects changes of the lockfile in the workspace root', async () => {
    await exec('--update')
    await expect(exec()).resolves.toBeDefined()

    await writeFile(path.join(root, 'pnpm-lock.yaml'), 'lockfileVersion: 2\n')
    await expect(exec()).rejects.toThrow(/node_modules is stale/)

    await exec('--update')
    await expect(exec()).resolves.toBeDefined()
  })
})
