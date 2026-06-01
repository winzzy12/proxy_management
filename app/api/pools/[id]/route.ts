import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"

// GET - Get pool by ID
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const pool = await prisma.proxyPool.findUnique({
      where: { id: params.id },
      include: {
        proxies: true,
        stats: true,
        _count: {
          select: { proxies: true, sessions: true }
        }
      }
    })

    if (!pool) {
      return NextResponse.json({ error: "Pool not found" }, { status: 404 })
    }

    return NextResponse.json({ pool })
  } catch (error) {
    console.error("Get pool error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// PUT - Update pool
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const { name, description, strategy } = body

    const pool = await prisma.proxyPool.update({
      where: { id: params.id },
      data: {
        name,
        description,
        strategy
      }
    })

    return NextResponse.json({ pool })
  } catch (error) {
    console.error("Update pool error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// DELETE - Delete pool
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await prisma.proxyPool.delete({
      where: { id: params.id }
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Delete pool error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
