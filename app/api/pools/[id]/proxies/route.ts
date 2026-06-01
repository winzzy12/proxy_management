import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"

// POST - Assign proxies to pool
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const { proxyIds } = body

    if (!Array.isArray(proxyIds)) {
      return NextResponse.json({ error: "proxyIds must be an array" }, { status: 400 })
    }

    // Update proxies to assign to pool
    await prisma.proxy.updateMany({
      where: { id: { in: proxyIds } },
      data: { poolId: params.id }
    })

    return NextResponse.json({ success: true, assigned: proxyIds.length })
  } catch (error) {
    console.error("Assign proxies error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// DELETE - Remove proxies from pool
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const { proxyIds } = body

    if (!Array.isArray(proxyIds)) {
      return NextResponse.json({ error: "proxyIds must be an array" }, { status: 400 })
    }

    // Remove proxies from pool
    await prisma.proxy.updateMany({
      where: { id: { in: proxyIds }, poolId: params.id },
      data: { poolId: null }
    })

    return NextResponse.json({ success: true, removed: proxyIds.length })
  } catch (error) {
    console.error("Remove proxies error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
