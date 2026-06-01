import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const { content, format } = body

    if (!content) {
      return NextResponse.json(
        { error: "Content is required" },
        { status: 400 }
      )
    }

    const lines = content.split("\n").filter((line: string) => line.trim())
    const proxies = []
    let errors = 0

    for (const line of lines) {
      try {
        let ip, port, username, password, protocol, country

        if (format === "csv") {
          // CSV format: ip,port,username,password,protocol,country
          const parts = line.split(",").map((p: string) => p.trim())
          ;[ip, port, username, password, protocol, country] = parts
        } else {
          // TXT format: ip:port:username:password or ip:port
          const parts = line.split(":").map((p: string) => p.trim())
          if (parts.length >= 2) {
            ;[ip, port, username, password] = parts
            protocol = "HTTP" // default
          }
        }

        if (ip && port) {
          const proxy = await prisma.proxy.create({
            data: {
              ip,
              port: parseInt(port),
              username: username || null,
              password: password || null,
              type: protocol || "HTTP",
              country: country || null,
              status: "ACTIVE",
            },
          })
          proxies.push(proxy)
        }
      } catch (err) {
        errors++
      }
    }

    return NextResponse.json({
      success: true,
      imported: proxies.length,
      errors,
    })
  } catch (error) {
    console.error("Bulk import error:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
