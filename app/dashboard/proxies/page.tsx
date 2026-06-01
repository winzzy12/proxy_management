"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Plus, Pencil, Trash2, Upload, Search, Filter, Zap } from "lucide-react"
import toast from "react-hot-toast"

interface Proxy {
  id: string
  ip: string
  port: number
  username: string | null
  password: string | null
  type: string
  country: string | null
  status: string
  createdAt: string
}

export default function ProxiesPage() {
  const [proxies, setProxies] = useState<Proxy[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [search, setSearch] = useState("")
  const [protocolFilter, setProtocolFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  
  // Dialogs
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  
  // Form data
  const [formData, setFormData] = useState({
    ip: "",
    port: "",
    username: "",
    password: "",
    protocol: "HTTP",
    country: "",
    status: "ACTIVE",
  })
  
  const [bulkData, setBulkData] = useState({
    content: "",
    format: "txt",
  })
  
  const [selectedProxy, setSelectedProxy] = useState<Proxy | null>(null)
  const [testingProxy, setTestingProxy] = useState<string | null>(null)

  useEffect(() => {
    fetchProxies()
  }, [page, search, protocolFilter, statusFilter])

  const fetchProxies = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "10",
        ...(search && { search }),
        ...(protocolFilter && protocolFilter !== "all" && { protocol: protocolFilter }),
        ...(statusFilter && statusFilter !== "all" && { status: statusFilter }),
      })

      const response = await fetch(`/api/proxies?${params}`)
      const data = await response.json()

      if (response.ok) {
        setProxies(data.proxies)
        setTotalPages(data.pagination.totalPages)
      }
    } catch (error) {
      toast.error("Failed to fetch proxies")
    } finally {
      setLoading(false)
    }
  }

  const handleAdd = async () => {
    try {
      const response = await fetch("/api/proxies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      if (response.ok) {
        toast.success("Proxy added successfully")
        setAddDialogOpen(false)
        resetForm()
        fetchProxies()
      } else {
        const data = await response.json()
        toast.error(data.error || "Failed to add proxy")
      }
    } catch (error) {
      toast.error("Something went wrong")
    }
  }

  const handleEdit = async () => {
    if (!selectedProxy) return

    try {
      const response = await fetch(`/api/proxies/${selectedProxy.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      if (response.ok) {
        toast.success("Proxy updated successfully")
        setEditDialogOpen(false)
        resetForm()
        fetchProxies()
      } else {
        const data = await response.json()
        toast.error(data.error || "Failed to update proxy")
      }
    } catch (error) {
      toast.error("Something went wrong")
    }
  }

  const handleDelete = async () => {
    if (!selectedProxy) return

    try {
      const response = await fetch(`/api/proxies/${selectedProxy.id}`, {
        method: "DELETE",
      })

      if (response.ok) {
        toast.success("Proxy deleted successfully")
        setDeleteDialogOpen(false)
        setSelectedProxy(null)
        fetchProxies()
      } else {
        toast.error("Failed to delete proxy")
      }
    } catch (error) {
      toast.error("Something went wrong")
    }
  }

  const handleBulkImport = async () => {
    try {
      const response = await fetch("/api/proxies/bulk-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bulkData),
      })

      const data = await response.json()

      if (response.ok) {
        toast.success(`Imported ${data.imported} proxies (${data.errors} errors)`)
        setBulkDialogOpen(false)
        setBulkData({ content: "", format: "txt" })
        fetchProxies()
      } else {
        toast.error(data.error || "Failed to import proxies")
      }
    } catch (error) {
      toast.error("Something went wrong")
    }
  }

  const openEditDialog = (proxy: Proxy) => {
    setSelectedProxy(proxy)
    setFormData({
      ip: proxy.ip,
      port: proxy.port.toString(),
      username: proxy.username || "",
      password: proxy.password || "",
      protocol: proxy.type,
      country: proxy.country || "",
      status: proxy.status,
    })
    setEditDialogOpen(true)
  }

  const openDeleteDialog = (proxy: Proxy) => {
    setSelectedProxy(proxy)
    setDeleteDialogOpen(true)
  }

  const resetForm = () => {
    setFormData({
      ip: "",
      port: "",
      username: "",
      password: "",
      protocol: "HTTP",
      country: "",
      status: "ACTIVE",
    })
    setSelectedProxy(null)
  }

  const handleTestProxy = async (proxy: Proxy) => {
    setTestingProxy(proxy.id)
    
    try {
      const response = await fetch("/api/proxies/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ip: proxy.ip,
          port: proxy.port,
          username: proxy.username,
          password: proxy.password,
          type: proxy.type,
        }),
      })

      const data = await response.json()

      if (data.success) {
        toast.success(`✓ Proxy online (${data.responseTime})`)
        // Auto-update status to ACTIVE
        await fetch(`/api/proxies/${proxy.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ip: proxy.ip,
            port: proxy.port.toString(),
            username: proxy.username || "",
            password: proxy.password || "",
            protocol: proxy.type,
            country: proxy.country || "",
            status: "ACTIVE",
          }),
        })
        fetchProxies() // Refresh list
      } else {
        toast.error(`✗ ${data.message}`)
        // Auto-update status to INACTIVE
        await fetch(`/api/proxies/${proxy.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ip: proxy.ip,
            port: proxy.port.toString(),
            username: proxy.username || "",
            password: proxy.password || "",
            protocol: proxy.type,
            country: proxy.country || "",
            status: "INACTIVE",
          }),
        })
        fetchProxies() // Refresh list
      }
    } catch (error) {
      toast.error("Test failed")
    } finally {
      setTestingProxy(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Proxy Management</h1>
          <p className="text-muted-foreground">
            Manage your proxy servers
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setBulkDialogOpen(true)} variant="outline">
            <Upload className="mr-2 h-4 w-4" />
            Bulk Import
          </Button>
          <Button onClick={() => setAddDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Proxy
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label>Search</Label>
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search IP or country..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Protocol</Label>
              <Select value={protocolFilter} onValueChange={setProtocolFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All protocols" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All protocols</SelectItem>
                  <SelectItem value="HTTP">HTTP</SelectItem>
                  <SelectItem value="HTTPS">HTTPS</SelectItem>
                  <SelectItem value="SOCKS4">SOCKS4</SelectItem>
                  <SelectItem value="SOCKS5">SOCKS5</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>IP Address</TableHead>
                <TableHead>Port</TableHead>
                <TableHead>Protocol</TableHead>
                <TableHead>Country</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8">
                    Loading...
                  </TableCell>
                </TableRow>
              ) : proxies.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No proxies found. Add your first proxy to get started.
                  </TableCell>
                </TableRow>
              ) : (
                proxies.map((proxy) => (
                  <TableRow key={proxy.id}>
                    <TableCell className="font-mono">{proxy.ip}</TableCell>
                    <TableCell>{proxy.port}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center rounded-full px-2 py-1 text-xs font-medium bg-blue-500/10 text-blue-500">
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
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleTestProxy(proxy)}
                          disabled={testingProxy === proxy.id}
                        >
                          <Zap className={`h-4 w-4 ${testingProxy === proxy.id ? "animate-pulse text-yellow-500" : "text-green-500"}`} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditDialog(proxy)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openDeleteDialog(proxy)}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            onClick={() => setPage(page - 1)}
            disabled={page === 1}
          >
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            onClick={() => setPage(page + 1)}
            disabled={page === totalPages}
          >
            Next
          </Button>
        </div>
      )}

      {/* Add Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Proxy</DialogTitle>
            <DialogDescription>
              Enter the proxy server details below
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="ip">IP Address *</Label>
                <Input
                  id="ip"
                  value={formData.ip}
                  onChange={(e) => setFormData({ ...formData, ip: e.target.value })}
                  placeholder="192.168.1.1"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="port">Port *</Label>
                <Input
                  id="port"
                  type="number"
                  value={formData.port}
                  onChange={(e) => setFormData({ ...formData, port: e.target.value })}
                  placeholder="8080"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="protocol">Protocol *</Label>
              <Select
                value={formData.protocol}
                onValueChange={(value) => setFormData({ ...formData, protocol: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="HTTP">HTTP</SelectItem>
                  <SelectItem value="HTTPS">HTTPS</SelectItem>
                  <SelectItem value="SOCKS4">SOCKS4</SelectItem>
                  <SelectItem value="SOCKS5">SOCKS5</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="Optional"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="country">Country</Label>
              <Input
                id="country"
                value={formData.country}
                onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                placeholder="US, UK, etc."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAdd}>Add Proxy</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Proxy</DialogTitle>
            <DialogDescription>
              Update the proxy server details
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-ip">IP Address *</Label>
                <Input
                  id="edit-ip"
                  value={formData.ip}
                  onChange={(e) => setFormData({ ...formData, ip: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-port">Port *</Label>
                <Input
                  id="edit-port"
                  type="number"
                  value={formData.port}
                  onChange={(e) => setFormData({ ...formData, port: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-protocol">Protocol *</Label>
              <Select
                value={formData.protocol}
                onValueChange={(value) => setFormData({ ...formData, protocol: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="HTTP">HTTP</SelectItem>
                  <SelectItem value="HTTPS">HTTPS</SelectItem>
                  <SelectItem value="SOCKS4">SOCKS4</SelectItem>
                  <SelectItem value="SOCKS5">SOCKS5</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-username">Username</Label>
                <Input
                  id="edit-username"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-password">Password</Label>
                <Input
                  id="edit-password"
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-country">Country</Label>
              <Input
                id="edit-country"
                value={formData.country}
                onChange={(e) => setFormData({ ...formData, country: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-status">Status</Label>
              <Select
                value={formData.status}
                onValueChange={(value) => setFormData({ ...formData, status: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleEdit}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Import Dialog */}
      <Dialog open={bulkDialogOpen} onOpenChange={setBulkDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Bulk Import Proxies</DialogTitle>
            <DialogDescription>
              Import multiple proxies from TXT or CSV format
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label>Format</Label>
              <Select
                value={bulkData.format}
                onValueChange={(value) => setBulkData({ ...bulkData, format: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="txt">TXT (ip:port:user:pass)</SelectItem>
                  <SelectItem value="csv">CSV (ip,port,user,pass,protocol,country)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Content</Label>
              <Textarea
                value={bulkData.content}
                onChange={(e) => setBulkData({ ...bulkData, content: e.target.value })}
                placeholder={
                  bulkData.format === "txt"
                    ? "192.168.1.1:8080:user:pass\n192.168.1.2:8080"
                    : "192.168.1.1,8080,user,pass,HTTP,US\n192.168.1.2,8080,,,SOCKS5,UK"
                }
                rows={10}
                className="font-mono text-sm"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleBulkImport}>Import</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Proxy</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this proxy? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {selectedProxy && (
            <div className="py-4">
              <p className="text-sm">
                <span className="font-semibold">IP:</span> {selectedProxy.ip}:{selectedProxy.port}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
