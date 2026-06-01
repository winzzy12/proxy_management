"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ArrowLeft, Plus, Trash2, Activity, TrendingUp, Users, Server } from "lucide-react"
import { toast } from "react-hot-toast"

interface Proxy {
  id: string
  ip: string
  port: number
  type: string
  country: string | null
  status: string
  poolId: string | null
}

interface ProxyPool {
  id: string
  name: string
  description: string | null
  strategy: string
  proxies: Proxy[]
  stats: {
    activeSessions: number
    totalRequests: number
    successRequests: number
    failedRequests: number
  } | null
  _count: {
    proxies: number
    sessions: number
  }
}

export default function PoolDetailPage() {
  const params = useParams()
  const router = useRouter()
  const poolId = params.id as string

  const [pool, setPool] = useState<ProxyPool | null>(null)
  const [availableProxies, setAvailableProxies] = useState<Proxy[]>([])
  const [selectedProxies, setSelectedProxies] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  useEffect(() => {
    fetchPool()
    fetchAvailableProxies()
  }, [poolId])

  const fetchPool = async () => {
    try {
      const response = await fetch(`/api/pools/${poolId}`)
      const data = await response.json()
      setPool(data.pool)
    } catch (error) {
      toast.error("Failed to fetch pool")
    } finally {
      setLoading(false)
    }
  }

  const fetchAvailableProxies = async () => {
    try {
      const response = await fetch("/api/proxies?limit=1000")
      const data = await response.json()
      // Filter proxies that are not in any pool
      const unassigned = data.proxies.filter((p: Proxy) => !p.poolId)
      setAvailableProxies(unassigned)
    } catch (error) {
      toast.error("Failed to fetch proxies")
    }
  }

  const handleAssignProxies = async () => {
    if (selectedProxies.length === 0) {
      toast.error("Select at least one proxy")
      return
    }

    try {
      const response = await fetch(`/api/pools/${poolId}/proxies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proxyIds: selectedProxies }),
      })

      if (response.ok) {
        toast.success(`${selectedProxies.length} proxies assigned`)
        setIsDialogOpen(false)
        setSelectedProxies([])
        fetchPool()
        fetchAvailableProxies()
      } else {
        toast.error("Failed to assign proxies")
      }
    } catch (error) {
      toast.error("Error assigning proxies")
    }
  }

  const handleRemoveProxy = async (proxyId: string) => {
    if (!confirm("Remove this proxy from pool?")) return

    try {
      const response = await fetch(`/api/pools/${poolId}/proxies`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proxyIds: [proxyId] }),
      })

      if (response.ok) {
        toast.success("Proxy removed")
        fetchPool()
        fetchAvailableProxies()
      } else {
        toast.error("Failed to remove proxy")
      }
    } catch (error) {
      toast.error("Error removing proxy")
    }
  }

  const toggleProxySelection = (proxyId: string) => {
    setSelectedProxies((prev) =>
      prev.includes(proxyId) ? prev.filter((id) => id !== proxyId) : [...prev, proxyId]
    )
  }

  const getSuccessRate = () => {
    if (!pool?.stats || pool.stats.totalRequests === 0) return "0.0"
    return ((pool.stats.successRequests / pool.stats.totalRequests) * 100).toFixed(1)
  }

  const strategyLabels: Record<string, string> = {
    ROUND_ROBIN: "Round Robin",
    RANDOM: "Random",
    STICKY_SESSION: "Sticky Session",
    LEAST_USED: "Least Used",
  }

  if (loading) {
    return <div className="flex items-center justify-center h-96">Loading...</div>
  }

  if (!pool) {
    return <div className="flex items-center justify-center h-96">Pool not found</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push("/dashboard/pools")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{pool.name}</h1>
          <p className="text-muted-foreground">{pool.description || "No description"}</p>
        </div>
        <span className="inline-flex items-center rounded-full px-3 py-1 text-sm font-medium bg-blue-500/10 text-blue-500">
          {strategyLabels[pool.strategy]}
        </span>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Proxies</CardTitle>
            <Server className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pool._count.proxies}</div>
            <p className="text-xs text-muted-foreground">In this pool</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Sessions</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pool.stats?.activeSessions || 0}</div>
            <p className="text-xs text-muted-foreground">Currently active</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Requests</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pool.stats?.totalRequests || 0}</div>
            <p className="text-xs text-muted-foreground">
              {pool.stats?.successRequests || 0} success / {pool.stats?.failedRequests || 0} failed
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{getSuccessRate()}%</div>
            <p className="text-xs text-muted-foreground">Request success rate</p>
          </CardContent>
        </Card>
      </div>

      {/* API Endpoint */}
      <Card>
        <CardHeader>
          <CardTitle>API Endpoint</CardTitle>
          <CardDescription>Use this endpoint to rotate proxies from this pool</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2">
            <code className="flex-1 rounded bg-muted px-3 py-2 text-sm font-mono">
              GET /api/rotate/{poolId}?session=YOUR_SESSION_KEY
            </code>
            <Button
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(`${window.location.origin}/api/rotate/${poolId}`)
                toast.success("Copied to clipboard")
              }}
            >
              Copy
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Optional: Add <code>?session=key</code> for sticky session strategy
          </p>
        </CardContent>
      </Card>

      {/* Proxies Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Assigned Proxies</CardTitle>
              <CardDescription>{pool.proxies.length} proxies in this pool</CardDescription>
            </div>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Assign Proxies
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Assign Proxies to Pool</DialogTitle>
                  <DialogDescription>
                    Select proxies to add to this pool ({selectedProxies.length} selected)
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  {availableProxies.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">
                      No available proxies. All proxies are assigned to pools.
                    </p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-12">Select</TableHead>
                          <TableHead>IP:Port</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Country</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {availableProxies.map((proxy) => (
                          <TableRow key={proxy.id}>
                            <TableCell>
                              <input
                                type="checkbox"
                                checked={selectedProxies.includes(proxy.id)}
                                onChange={() => toggleProxySelection(proxy.id)}
                                className="h-4 w-4"
                              />
                            </TableCell>
                            <TableCell className="font-mono text-sm">
                              {proxy.ip}:{proxy.port}
                            </TableCell>
                            <TableCell>
                              <span className="inline-flex items-center rounded-full px-2 py-1 text-xs font-medium bg-purple-500/10 text-purple-500">
                                {proxy.type}
                              </span>
                            </TableCell>
                            <TableCell>{proxy.country || "-"}</TableCell>
                            <TableCell>
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
                                  proxy.status === "ACTIVE"
                                    ? "bg-green-500/10 text-green-500"
                                    : "bg-red-500/10 text-red-500"
                                }`}
                              >
                                {proxy.status}
                              </span>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleAssignProxies} disabled={selectedProxies.length === 0}>
                      Assign {selectedProxies.length > 0 && `(${selectedProxies.length})`}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {pool.proxies.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64">
              <Server className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No proxies assigned yet</p>
              <Button className="mt-4" onClick={() => setIsDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Assign Proxies
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>IP:Port</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Country</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pool.proxies.map((proxy) => (
                  <TableRow key={proxy.id}>
                    <TableCell className="font-mono text-sm">
                      {proxy.ip}:{proxy.port}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center rounded-full px-2 py-1 text-xs font-medium bg-purple-500/10 text-purple-500">
                        {proxy.type}
                      </span>
                    </TableCell>
                    <TableCell>{proxy.country || "-"}</TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
                          proxy.status === "ACTIVE"
                            ? "bg-green-500/10 text-green-500"
                            : "bg-red-500/10 text-red-500"
                        }`}
                      >
                        {proxy.status}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveProxy(proxy.id)}
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
