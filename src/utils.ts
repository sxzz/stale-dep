import { existsSync } from 'node:fs'
import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { LOCKS, type AgentName } from 'package-manager-detector'
import { rcFileMap } from './constant.ts'

export function getLockfiles(om: AgentName): string[] {
  return Object.entries(LOCKS)
    .filter(([, agent]) => agent === om)
    .map(([lockfileName]) => lockfileName)
}

export function tryRead(filename: string): Promise<string | undefined> {
  return readFile(filename, 'utf8').then(
    (r) => r.trim(),
    () => undefined,
  )
}

export async function ensureDir(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true })
}

/**
 * Find the directory holding the lockfile of the package manager, starting
 * from the current directory and walking up. In a workspace, the lockfile
 * lives in the workspace root rather than in each package.
 * Falls back to the current directory if no lockfile is found.
 */
export function findLockfileDir(om: AgentName): string {
  const cwd = process.cwd()
  const lockfiles = getLockfiles(om)
  let dir = cwd
  while (true) {
    if (lockfiles.some((name) => existsSync(path.join(dir, name)))) return dir
    const parent = path.dirname(dir)
    if (parent === dir) return cwd
    dir = parent
  }
}

/**
 * Lockfiles and rc files that affect installation, relative to the current
 * directory. Includes the ones in the workspace root (if different).
 */
export function getWatchedFiles(om: AgentName): string[] {
  const cwd = process.cwd()
  const root = findLockfileDir(om)
  const toRel = (dir: string, name: string) =>
    path.relative(cwd, path.join(dir, name)) || name
  const dirs = root === cwd ? [cwd] : [cwd, root]
  return [
    ...getLockfiles(om).map((name) => toRel(root, name)),
    ...dirs.flatMap((dir) => rcFileMap[om].map((name) => toRel(dir, name))),
  ]
}
