"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Plus, Pencil, Trash2, Server, Activity, TrendingUp, Users } from "lucide-react"
import { toast } from "react-hot-toast"

interface ProxyPool {
  id: string
  name: string
  description: string | null
  strategy: string
  createdAt: string
  updatedAt: string
  _count: {
    proxies: number
    sessions: number
  }
  stats: {
    activeSessions: number
    totalRequests: number
    successRequests: number
    failedRequests: number
  } | null
}

export default function PoolsPage() {
  const [pools, setPools] = useState<ProxyPool[]>([])
  const [loading, setLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingPool, setEditingPool] = useState<ProxyPool | null>(null)
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    strategy: "ROUND_ROBIN",
    status: "ACTIVE",
    rotationInterval: 0,
    sessionTimeout: 3600,
    maxConcurrentSessions: 100,
  })

  useEffect(() => {
    fetchPools()
  }, [])

  const fetchPools = async () => {
    try {
      const response = await fetch("/api/pools")
      const data = await response.json()
      setPools(data.pools || [])
    } catch (error) {
      toast.error("Failed to fetch pools")
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      const url = editingPool ? `/api/pools/${editingPool.id}` : "/api/pools"
      const method = editingPool ? "PUT" : "POST"

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      if (response.ok) {
        toast.success(editingPool ? "Pool updated" : "Pool created")
        setIsDialogOpen(false)
        resetForm()
        fetchPools()
      } else {
        toast.error("Failed to save pool")
      }
    } catch (error) {
      toast.error("Error saving pool")
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this pool?")) return

    try {
      const response = await fetch(`/api/pools/${id}`, {
        method: "DELETE",
      })

      if (response.ok) {
        toast.success("Pool deleted")
        fetchPools()
      } else {
        toast.error("Failed to delete pool")
      }
    } catch (error) {
      toast.error("Error deleting pool")
    }
  }

  const handleEdit = (pool: ProxyPool) => {
    setEditingPool(pool)
    setFormData({
      name: pool.name,
      description: pool.description || "",
      strategy: pool.strategy,
      status: (pool as any).status || "ACTIVE",
      rotationInterval: (pool as any).rotationInterval || 0,
      sessionTimeout: (pool as any).sessionTimeout || 3600,
      maxConcurrentSessions: (pool as any).maxConcurrentSessions || 100,
    })
    setIsDialogOpen(true)
  }

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      strategy: "ROUND_ROBIN",
      status: "ACTIVE",
      rotationInterval: 0,
      sessionTimeout: 3600,
      maxConcurrentSessions: 100,
    })
    setEditingPool(null)
  }

  const getSuccessRate = (stats: ProxyPool["stats"]) => {
    if (!stats || stats.totalRequests === 0) return "0.0"
    return ((stats.successRequests / stats.totalRequests) * 100).toFixed(1)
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Proxy Pools</h1>
          <p className="text-muted-foreground">Manage proxy pools and rotation strategies</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={resetForm}>
              <Plus className="mr-2 h-4 w-4" />
              Create Pool
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingPool ? "Edit Pool" : "Create Pool"}</DialogTitle>
              <DialogDescription>
                {editingPool ? "Update pool settings" : "Create a new proxy pool"}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Pool Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Production Pool"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Pool for production traffic"
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="strategy">Rotation Strategy</Label>
                <Select value={formData.strategy} onValueChange={(value) => setFormData({ ...formData, strategy: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ROUND_ROBIN">Round Robin</SelectItem>
                    <SelectItem value="RANDOM">Random</SelectItem>
                    <SelectItem value="STICKY_SESSION">Sticky Session</SelectItem>
                    <SelectItem value="LEAST_USED">Least Used</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {formData.strategy === "ROUND_ROBIN" && "Rotate proxies in sequential order"}
                  {formData.strategy === "RANDOM" && "Select random proxy for each request"}
                  {formData.strategy === "STICKY_SESSION" && "Keep same proxy for session key"}
                  {formData.strategy === "LEAST_USED" && "Use proxy with fewest active sessions"}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select value={formData.status} onValueChange={(value) => setFormData({ ...formData, status: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">Active</SelectItem>
                    <SelectItem value="INACTIVE">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="sessionTimeout">Session Timeout (seconds)</Label>
                  <Input
                    id="sessionTimeout"
                    type="number"
                    value={formData.sessionTimeout}
                    onChange={(e) => setFormData({ ...formData, sessionTimeout: parseInt(e.target.value) || 3600 })}
                    min="60"
                  />
                  <p className="text-xs text-muted-foreground">Default: 3600s (1 hour)</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="maxConcurrentSessions">Max Concurrent Sessions</Label>
                  <Input
                    id="maxConcurrentSessions"
                    type="number"
                    value={formData.maxConcurrentSessions}
                    onChange={(e) => setFormData({ ...formData, maxConcurrentSessions: parseInt(e.target.value) || 100 })}
                    min="1"
                  />
                  <p className="text-xs text-muted-foreground">Default: 100</p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">{editingPool ? "Update" : "Create"}</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {pools.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center h-64">
            <Server className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No pools created yet</p>
            <Button className="mt-4" onClick={() => setIsDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create First Pool
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {pools.map((pool) => (
            <Card key={pool.id} className="relative">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="text-lg">{pool.name}</CardTitle>
                    <CardDescription className="mt-1">
                      {pool.description || "No description"}
                    </CardDescription>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(pool)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(pool.id)}>
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                </div>
                <div className="mt-3">
                  <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-blue-500/10 text-blue-500">
                    {strategyLabels[pool.strategy]}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center gap-2">
                    <Server className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-2xl font-bold">{pool._count.proxies}</p>
                      <p className="text-xs text-muted-foreground">Proxies</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-2xl font-bold">{pool.stats?.activeSessions || 0}</p>
                      <p className="text-xs text-muted-foreground">Sessions</p>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-2xl font-bold">{pool.stats?.totalRequests || 0}</p>
                      <p className="text-xs text-muted-foreground">Requests</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-2xl font-bold">{getSuccessRate(pool.stats)}%</p>
                      <p className="text-xs text-muted-foreground">Success</p>
                    </div>
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => window.location.href = `/dashboard/pools/${pool.id}`}
                >
                  Manage Proxies
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
