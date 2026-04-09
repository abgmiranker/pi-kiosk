import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}

/** Devices not seen in this many ms are considered offline */
export const OFFLINE_THRESHOLD_MS = 90_000

export function isOnline(lastSeen: Date | null): boolean {
  if (!lastSeen) return false
  return Date.now() - lastSeen.getTime() < OFFLINE_THRESHOLD_MS
}
