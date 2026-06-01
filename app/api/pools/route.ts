import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"

// GET - List all pools
export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const pools = await prisma.proxyPool.findMany({
      include: {
        proxies: true,
        stats: true,
        _count: {
          select: { proxies: true, sessions: true }
        }
      },
      orderBy: { createdAt: "desc" }
    })

    return NextResponse.json({ pools })
  } catch (error) {
    console.error("Get pools error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// POST - Create new pool
export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const { name, description, strategy } = body

    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }

    const pool = await prisma.proxyPool.create({
      data: {
        name,
        description,
        strategy: strategy || "ROUND_ROBIN",
        stats: {
          create: {}
        }
      },
      include: {
        stats: true
      }
    })

    return NextResponse.json({ pool })
  } catch (error) {
    console.error("Create pool error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
