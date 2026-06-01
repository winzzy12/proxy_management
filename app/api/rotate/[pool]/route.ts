import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { redis } from "@/lib/redis"

// Force Node.js runtime
export const runtime = 'nodejs'

// GET - Rotate proxy from pool
export async function GET(
  req: NextRequest,
  { params }: { params: { pool: string } }
) {
  const startTime = Date.now()
  
  try {
    const poolId = params.pool
    const sessionKey = req.nextUrl.searchParams.get("session") || ""

    // Get pool with proxies
    const pool = await prisma.proxyPool.findUnique({
      where: { id: poolId },
      include: {
        proxies: {
          where: { status: "ACTIVE" }
        },
        stats: true
      }
    })

    if (!pool) {
      return NextResponse.json({ error: "Pool not found" }, { status: 404 })
    }

    if (pool.status !== "ACTIVE") {
      return NextResponse.json({ error: "Pool is inactive" }, { status: 403 })
    }

    if (pool.proxies.length === 0) {
      return NextResponse.json({ error: "No active proxies in pool" }, { status: 404 })
    }

    // Check max concurrent sessions
    const activeSessions = await prisma.proxySession.count({
      where: {
        poolId,
        expiresAt: { gt: new Date() }
      }
    })

    if (activeSessions >= pool.maxConcurrentSessions) {
      await logRotation(poolId, "", "", 0, sessionKey, false, null, "Max concurrent sessions reached")
      return NextResponse.json({ error: "Max concurrent sessions reached" }, { status: 429 })
    }

    let selectedProxy

    switch (pool.strategy) {
      case "ROUND_ROBIN":
        selectedProxy = await selectRoundRobin(pool)
        break

      case "RANDOM":
        selectedProxy = await selectRandom(pool)
        break

      case "STICKY_SESSION":
        selectedProxy = await selectStickySession(pool, sessionKey)
        break

      case "LEAST_USED":
        selectedProxy = await selectLeastUsed(pool)
        break

      default:
        selectedProxy = pool.proxies[0]
    }

    if (!selectedProxy) {
      await logRotation(poolId, "", "", 0, sessionKey, false, null, "No proxy available")
      return NextResponse.json({ error: "No proxy available" }, { status: 500 })
    }

    // Create/update session
    const expiresAt = new Date(Date.now() + pool.sessionTimeout * 1000)
    
    await prisma.proxySession.upsert({
      where: {
        poolId_sessionKey: {
          poolId,
          sessionKey: sessionKey || `auto_${Date.now()}`
        }
      },
      create: {
        poolId,
        proxyId: selectedProxy.id,
        sessionKey: sessionKey || `auto_${Date.now()}`,
        expiresAt
      },
      update: {
        proxyId: selectedProxy.id,
        lastUsed: new Date(),
        expiresAt
      }
    })

    // Update stats
    const now = new Date()
    const stats = pool.stats || await prisma.proxyPoolStats.create({
      data: { poolId }
    })

    // Reset daily counter if needed
    const lastReset = new Date(stats.lastResetDate)
    const shouldReset = now.getDate() !== lastReset.getDate() || 
                       now.getMonth() !== lastReset.getMonth() ||
                       now.getFullYear() !== lastReset.getFullYear()

    await prisma.proxyPoolStats.update({
      where: { poolId },
      data: {
        totalRequests: { increment: 1 },
        successRequests: { increment: 1 },
        todayRequests: shouldReset ? 1 : { increment: 1 },
        lastResetDate: shouldReset ? now : undefined,
        activeSessions: await prisma.proxySession.count({
          where: { poolId, expiresAt: { gt: now } }
        })
      }
    })

    // Log rotation
    const responseTime = Date.now() - startTime
    await logRotation(
      poolId,
      selectedProxy.id,
      selectedProxy.ip,
      selectedProxy.port,
      sessionKey,
      true,
      responseTime
    )

    // Build proxy URL
    let proxyUrl = `${selectedProxy.type.toLowerCase()}://`
    if (selectedProxy.username && selectedProxy.password) {
      proxyUrl += `${selectedProxy.username}:${selectedProxy.password}@`
    }
    proxyUrl += `${selectedProxy.ip}:${selectedProxy.port}`

    // Cache in Redis for faster lookup
    if (sessionKey) {
      await redis.setex(
        `session:${poolId}:${sessionKey}`,
        pool.sessionTimeout,
        JSON.stringify({
          proxyId: selectedProxy.id,
          ip: selectedProxy.ip,
          port: selectedProxy.port
        })
      )
    }

    return NextResponse.json({
      success: true,
      proxy: {
        id: selectedProxy.id,
        ip: selectedProxy.ip,
        port: selectedProxy.port,
        type: selectedProxy.type,
        country: selectedProxy.country,
        url: proxyUrl,
        username: selectedProxy.username,
        password: selectedProxy.password
      },
      strategy: pool.strategy,
      poolName: pool.name,
      sessionKey: sessionKey || null,
      expiresAt: expiresAt.toISOString()
    })
  } catch (error) {
    console.error("Rotate proxy error:", error)
    
    // Log failed rotation
    await logRotation(
      params.pool,
      "",
      "",
      0,
      req.nextUrl.searchParams.get("session") || "",
      false,
      Date.now() - startTime,
      error instanceof Error ? error.message : "Unknown error"
    )

    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// Helper functions
async function selectRoundRobin(pool: any) {
  const lastSession = await prisma.proxySession.findFirst({
    where: { poolId: pool.id },
    orderBy: { lastUsed: "desc" }
  })

  if (lastSession) {
    const lastIndex = pool.proxies.findIndex((p: any) => p.id === lastSession.proxyId)
    const nextIndex = (lastIndex + 1) % pool.proxies.length
    return pool.proxies[nextIndex]
  }
  
  return pool.proxies[0]
}

async function selectRandom(pool: any) {
  const randomIndex = Math.floor(Math.random() * pool.proxies.length)
  return pool.proxies[randomIndex]
}

async function selectStickySession(pool: any, sessionKey: string) {
  if (!sessionKey) {
    return pool.proxies[0]
  }

  // Check Redis cache first
  const cached = await redis.get(`session:${pool.id}:${sessionKey}`)
  if (cached) {
    const data = JSON.parse(cached)
    const proxy = pool.proxies.find((p: any) => p.id === data.proxyId)
    if (proxy) return proxy
  }

  // Check database
  const existingSession = await prisma.proxySession.findFirst({
    where: {
      poolId: pool.id,
      sessionKey,
      expiresAt: { gt: new Date() }
    }
  })

  if (existingSession) {
    const proxy = pool.proxies.find((p: any) => p.id === existingSession.proxyId)
    if (proxy) return proxy
  }

  // New session - use round robin
  return selectRoundRobin(pool)
}

async function selectLeastUsed(pool: any) {
  const proxyCounts = await Promise.all(
    pool.proxies.map(async (proxy: any) => ({
      proxy,
      count: await prisma.proxySession.count({
        where: {
          proxyId: proxy.id,
          expiresAt: { gt: new Date() }
        }
      })
    }))
  )

  proxyCounts.sort((a, b) => a.count - b.count)
  return proxyCounts[0].proxy
}

async function logRotation(
  poolId: string,
  proxyId: string,
  proxyIp: string,
  proxyPort: number,
  sessionKey: string | null,
  success: boolean,
  responseTime: number | null,
  errorMessage?: string
) {
  try {
    await prisma.rotationLog.create({
      data: {
        poolId,
        proxyId: proxyId || "unknown",
        proxyIp: proxyIp || "unknown",
        proxyPort: proxyPort || 0,
        sessionKey,
        success,
        responseTime,
        errorMessage
      }
    })
  } catch (error) {
    console.error("Failed to log rotation:", error)
  }
}
