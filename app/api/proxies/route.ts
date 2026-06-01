import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"

export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search") || ""
    const protocol = searchParams.get("protocol") || ""
    const status = searchParams.get("status") || ""

    const skip = (page - 1) * limit

    const where: any = {}
    
    if (search) {
      where.OR = [
        { ip: { contains: search } },
        { country: { contains: search } },
      ]
    }

    if (protocol) {
      where.type = protocol
    }

    if (status) {
      where.status = status
    }

    const [proxies, total] = await Promise.all([
      prisma.proxy.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.proxy.count({ where }),
    ])

    return NextResponse.json({
      proxies,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.error("Get proxies error:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const { ip, port, username, password, protocol, country } = body

    if (!ip || !port || !protocol) {
      return NextResponse.json(
        { error: "IP, port, and protocol are required" },
        { status: 400 }
      )
    }

    const proxy = await prisma.proxy.create({
      data: {
        ip,
        port: parseInt(port),
        username: username || null,
        password: password || null,
        type: protocol,
        country: country || null,
        status: "ACTIVE",
      },
    })

    return NextResponse.json(proxy)
  } catch (error) {
    console.error("Create proxy error:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
