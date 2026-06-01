import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import * as https from "https"
import * as http from "http"
import { URL } from "url"

// Force Node.js runtime (not Edge)
export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const { ip, port, username, password, type } = body

    if (!ip || !port) {
      return NextResponse.json(
        { error: "IP and port are required" },
        { status: 400 }
      )
    }

    const proxyType = type.toLowerCase()
    
    // SOCKS proxy requires different handling
    if (proxyType === "socks4" || proxyType === "socks5") {
      return NextResponse.json({
        success: false,
        status: "unsupported",
        message: "SOCKS proxy testing not yet supported. Use HTTP/HTTPS.",
      })
    }

    // Test proxy dengan native Node.js http/https
    const startTime = Date.now()
    
    return new Promise((resolve) => {
      const testUrl = "http://httpbin.org/ip"
      const targetUrl = new URL(testUrl)
      
      // Build proxy options
      const proxyOptions: any = {
        host: ip,
        port: parseInt(port),
        method: 'GET',
        path: testUrl,
        headers: {
          'Host': targetUrl.host,
          'User-Agent': 'ProxyHub-Tester/1.0',
        },
        timeout: 10000,
      }

      // Add proxy authentication if provided
      if (username && password) {
        const auth = Buffer.from(`${username}:${password}`).toString('base64')
        proxyOptions.headers['Proxy-Authorization'] = `Basic ${auth}`
      }

      const protocol = proxyType === 'https' ? https : http
      
      const proxyReq = protocol.request(proxyOptions, (proxyRes) => {
        let data = ''

        proxyRes.on('data', (chunk) => {
          data += chunk
        })

        proxyRes.on('end', () => {
          const responseTime = Date.now() - startTime

          if (proxyRes.statusCode === 200) {
            try {
              const jsonData = JSON.parse(data)
              const proxyIP = jsonData.origin

              resolve(NextResponse.json({
                success: true,
                status: "online",
                responseTime: `${responseTime}ms`,
                message: "Proxy working",
                proxyIP,
              }))
            } catch {
              resolve(NextResponse.json({
                success: true,
                status: "online",
                responseTime: `${responseTime}ms`,
                message: "Proxy responding",
              }))
            }
          } else if (proxyRes.statusCode === 407) {
            resolve(NextResponse.json({
              success: false,
              status: "auth_required",
              message: "Proxy authentication required",
            }))
          } else {
            resolve(NextResponse.json({
              success: false,
              status: "error",
              message: `HTTP ${proxyRes.statusCode}`,
            }))
          }
        })
      })

      proxyReq.on('timeout', () => {
        proxyReq.destroy()
        resolve(NextResponse.json({
          success: false,
          status: "timeout",
          message: "Connection timeout (>10s)",
        }))
      })

      proxyReq.on('error', (error: any) => {
        let errorMsg = "Connection failed"
        
        if (error.code === 'ECONNREFUSED') {
          errorMsg = "Connection refused - proxy not responding"
        } else if (error.code === 'ETIMEDOUT') {
          errorMsg = "Connection timeout"
        } else if (error.code === 'ENOTFOUND') {
          errorMsg = "Host not found"
        } else if (error.code === 'ECONNRESET') {
          errorMsg = "Connection reset by proxy"
        } else if (error.message) {
          errorMsg = error.message
        }

        resolve(NextResponse.json({
          success: false,
          status: "offline",
          message: errorMsg,
        }))
      })

      proxyReq.end()
    })
  } catch (error) {
    console.error("Test proxy error:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
