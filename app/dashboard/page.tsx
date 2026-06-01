import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Activity, Users, Server, TrendingUp } from "lucide-react"

export default async function DashboardPage() {
  const session = await auth()

  // Get real data from database
  const [totalProxies, activeProxies, inactiveProxies, totalUsers, activePools, totalSessions, todayRotations] = await Promise.all([
    prisma.proxy.count(),
    prisma.proxy.count({ where: { status: "ACTIVE" } }),
    prisma.proxy.count({ where: { status: "INACTIVE" } }),
    prisma.user.count(),
    prisma.proxyPool.count({ where: { status: "ACTIVE" } }),
    prisma.proxySession.count({ where: { expiresAt: { gt: new Date() } } }),
    prisma.rotationLog.count({
      where: {
        createdAt: {
          gte: new Date(new Date().setHours(0, 0, 0, 0))
        }
      }
    }),
  ])

  // Calculate success rate for today
  const todayLogs = await prisma.rotationLog.findMany({
    where: {
      createdAt: {
        gte: new Date(new Date().setHours(0, 0, 0, 0))
      }
    }
  })
  
  const todaySuccess = todayLogs.filter(log => log.success).length
  const todaySuccessRate = todayRotations > 0 
    ? ((todaySuccess / todayRotations) * 100).toFixed(1)
    : "0.0"

  // Calculate uptime percentage
  const uptimePercentage = totalProxies > 0 
    ? ((activeProxies / totalProxies) * 100).toFixed(1) 
    : "0.0"

  const stats = [
    {
      title: "Total Proxies",
      value: totalProxies.toString(),
      icon: Server,
      description: `${activeProxies} active, ${inactiveProxies} inactive`,
    },
    {
      title: "Active Pools",
      value: activePools.toString(),
      icon: Activity,
      description: "Rotation pools running",
    },
    {
      title: "Active Sessions",
      value: totalSessions.toString(),
      icon: Users,
      description: "Current proxy sessions",
    },
    {
      title: "Rotations Today",
      value: todayRotations.toString(),
      icon: TrendingUp,
      description: `${todaySuccessRate}% success rate`,
    },
  ]

  // Get recent rotations
  const recentRotations = await prisma.rotationLog.findMany({
    take: 5,
    orderBy: { createdAt: "desc" },
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back, {session?.user?.name || session?.user?.email || "User"}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <Card key={stat.title}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {stat.title}
                </CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
                <p className="text-xs text-muted-foreground">
                  {stat.description}
                </p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Recent Rotations</CardTitle>
            <CardDescription>
              Latest proxy rotations from pools
            </CardDescription>
          </CardHeader>
          <CardContent>
            {recentRotations.length === 0 ? (
              <div className="h-[200px] flex items-center justify-center text-muted-foreground">
                No rotations yet
              </div>
            ) : (
              <div className="space-y-3">
                {recentRotations.map((log: any) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between p-3 rounded-lg border bg-card"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex flex-col">
                        <span className="text-sm font-medium font-mono">
                          {log.proxyIp}:{log.proxyPort}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {log.sessionKey ? `Session: ${log.sessionKey.substring(0, 12)}...` : "No session"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {log.responseTime && (
                        <span className="text-xs text-muted-foreground">
                          {log.responseTime}ms
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
                          log.success
                            ? "bg-green-500/10 text-green-500"
                            : "bg-red-500/10 text-red-500"
                        }`}
                      >
                        {log.success ? "SUCCESS" : "FAILED"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>Account Info</CardTitle>
            <CardDescription>
              Your account details
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Username</span>
                <span className="text-sm font-medium">{session?.user?.email || "N/A"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Role</span>
                <span className="text-sm font-medium">{(session?.user as { role?: string })?.role || "USER"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Status</span>
                <span className="text-sm font-medium text-green-500">Active</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Total Proxies</span>
                <span className="text-sm font-medium">{totalProxies}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
