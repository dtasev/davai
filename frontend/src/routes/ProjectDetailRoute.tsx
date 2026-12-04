import { useState, useEffect, useCallback, startTransition, Dispatch, SetStateAction } from 'react'
import { useParams, useNavigate, useLocation, Outlet } from 'react-router-dom'
import {
  Project,
  Sprint,
  Release,
  WorkItem,
  Incident,
  MonitoringLog,
  ProgressEntry,
  DEFAULT_PROJECT_STATUSES
} from '../types'
import { useApp } from '../context/AppContext'
import { useOptionalWebSocket } from '../context/WebSocketContext'
import { ProjectDetailView, isUserSupportItem } from '../components/ProjectDetail/ProjectDetailView'
import { QuickJumpModal } from '../components/ProjectDetail/QuickJumpModal'
import { apiFetch } from '../utils/apiFetch'
import { shouldIgnoreAppShortcut } from '../utils/keyboard'

export interface ProjectDetailOutletContext {
  project: Project
  sprints: Sprint[]
  releases: Release[]
  workItems: WorkItem[]
  userSupportItems: WorkItem[]
  incidents: Incident[]
  monitoringLogs: MonitoringLog[]
  setWorkItems: Dispatch<SetStateAction<WorkItem[]>>
  setUserSupportItems: Dispatch<SetStateAction<WorkItem[]>>
  setIncidents: Dispatch<SetStateAction<Incident[]>>
  setMonitoringLogs: Dispatch<SetStateAction<MonitoringLog[]>>
  handleUpdateStatus: (key: string, newStatus: string) => Promise<void>
  handleUpdateContext: (key: string, contextText: string) => Promise<void>
  handleAddProgress: (
    key: string,
    entry: { summary: string; git_proof: string; status: string; agent_id?: string; agent_hostname?: string }
  ) => Promise<void>
  handleUpdateProgress: (
    key: string,
    progressId: number,
    entry: { summary?: string; git_proof?: string; status?: string; agent_id?: string; agent_hostname?: string }
  ) => Promise<ProgressEntry>
  handleDeleteProgress: (key: string, progressId: number) => Promise<void>
  handleDeleteSprint: (sprintId: number) => Promise<void>
  handleDeleteRelease: (releaseId: number) => Promise<void>
  handleDeleteWorkItem: (key: string) => Promise<void>
  handleDeleteIncident: (key: string) => Promise<void>
  handleDeleteMonitoringLog: (key: string) => Promise<void>
  handleUpdateSprint: (
    sprintId: number,
    data: { name?: string; description?: string; status?: string; start_date?: string | null; end_date?: string | null }
  ) => Promise<Sprint>
  handleUpdateRelease: (
    releaseId: number,
    data: { name?: string; description?: string; status?: string; start_date?: string | null; end_date?: string | null }
  ) => Promise<Release>
  handleUpdateWorkItemDetails: (
    key: string,
    data: {
      title?: string
      description?: string
      priority?: 'LOW' | 'MEDIUM' | 'HIGH' | string
      sprint_id?: number | null
      release_id?: number | null
      start_date?: string | null
      target_date?: string | null
      active_assignee_username?: string | null
      session_url?: string | null
      source?: string
      deployment_steps?: string
    }
  ) => Promise<WorkItem>
  handleUpdateIncident: (
    key: string,
    data: {
      title?: string
      cause?: string
      investigation_note?: string
      status?: string
      work_item_keys?: string[]
    }
  ) => Promise<Incident>
  handleUpdateMonitoringLog: (
    key: string,
    data: {
      agent_id?: string
      description?: string
      status?: string
      incident_id?: string | null
      jira_url?: string
    }
  ) => Promise<MonitoringLog>
}

export function ProjectDetailRoute() {
  const { projectKey } = useParams<{ projectKey: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { projects, fetchProjects } = useApp()

  const [sprints, setSprints] = useState<Sprint[]>([])
  const [releases, setReleases] = useState<Release[]>([])
  const [workItems, setWorkItems] = useState<WorkItem[]>([])
  const [userSupportItems, setUserSupportItems] = useState<WorkItem[]>([])
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [monitoringLogs, setMonitoringLogs] = useState<MonitoringLog[]>([])
  const [loadingDetails, setLoadingDetails] = useState(true)
  const [isQuickJumpOpen, setIsQuickJumpOpen] = useState(false)
  const [isCreateItemOpen, setIsCreateItemOpen] = useState(false)

  // Global project-detail shortcuts:
  //   'g' / 'G' -> open the quick jump modal
  //   'c' / 'C' -> open the "create new" form of the currently active view
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore modifier-key combos and keypresses while typing in a form field
      if (shouldIgnoreAppShortcut(e)) return

      const isQuickJumpKey = e.key === 'g' || e.key === 'G'
      const isCreateKey = e.key === 'c' || e.key === 'C'
      if (!isQuickJumpKey && !isCreateKey) return

      // Check if a sub-modal route (items, user-support, sprints, releases, incidents, monitoring-logs) is currently open
      const isSubModalRoute = /^\/projects\/[^/]+\/(items|user-support|sprints|releases|incidents|monitoring-logs)(\/|$)/i.test(location.pathname)
      if (isSubModalRoute) return

      // The quick jump modal must win over the create shortcut
      if (isCreateKey && isQuickJumpOpen) return

      // Check if another modal has locked body scroll
      if (document.body.style.overflow === 'hidden') return

      e.preventDefault()
      if (isQuickJumpKey) {
        setIsQuickJumpOpen(true)
      } else {
        setIsCreateItemOpen(true)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [location.pathname, isQuickJumpOpen])

  const handleSelectQuickJumpItem = (item: WorkItem) => {
    startTransition(() => {
      setIsQuickJumpOpen(false)
      navigate(`/projects/${projectKey}/items/${item.key}${location.search}`)
    })
  }

  const currentProject = projects.find(p => p.key === projectKey?.toUpperCase()) || null

  const fetchDetails = useCallback(async () => {
    if (!projectKey) return
    setLoadingDetails(true)
    try {
      const [sprintsRes, releasesRes, itemsRes, supportRes, incidentsRes, logsRes] = await Promise.all([
        apiFetch(`/api/projects/${projectKey}/sprints`),
        apiFetch(`/api/projects/${projectKey}/releases`),
        apiFetch(`/api/work-items?project_key=${projectKey}`),
        apiFetch(`/api/projects/${projectKey}/user-support`).catch(() => null),
        apiFetch(`/api/projects/${projectKey}/incidents`).catch(() => null),
        apiFetch(`/api/projects/${projectKey}/monitoring-logs`).catch(() => null)
      ])

      if (sprintsRes?.ok) {
        const data = await sprintsRes.json().catch(() => null)
        if (Array.isArray(data)) setSprints(data)
      }
      if (releasesRes?.ok) {
        const data = await releasesRes.json().catch(() => null)
        if (Array.isArray(data)) setReleases(data)
      }
      let fallbackSupportFromWorkItems: WorkItem[] = []
      if (itemsRes?.ok) {
        const data = await itemsRes.json().catch(() => null)
        if (Array.isArray(data)) {
          setWorkItems(data.filter(item => !isUserSupportItem(item)))
          fallbackSupportFromWorkItems = data.filter(item => isUserSupportItem(item))
        }
      }
      if (supportRes?.ok) {
        const data = await supportRes.json().catch(() => null)
        if (Array.isArray(data)) {
          setUserSupportItems(data.filter(item => isUserSupportItem(item)))
        } else if (fallbackSupportFromWorkItems.length > 0) {
          setUserSupportItems(fallbackSupportFromWorkItems)
        }
      } else if (fallbackSupportFromWorkItems.length > 0) {
        setUserSupportItems(fallbackSupportFromWorkItems)
      }
      if (incidentsRes?.ok) {
        const data = await incidentsRes.json().catch(() => null)
        if (Array.isArray(data)) setIncidents(data)
      }
      if (logsRes?.ok) {
        const data = await logsRes.json().catch(() => null)
        if (Array.isArray(data)) setMonitoringLogs(data)
      }
    } catch {
      // ignore
    } finally {
      setLoadingDetails(false)
    }
  }, [projectKey])

  useEffect(() => {
    fetchDetails()
  }, [fetchDetails])

  const ws = useOptionalWebSocket()

  // Real-time WebSocket synchronization for the active project
  useEffect(() => {
    if (!ws || !projectKey) return

    const topic = `project:${projectKey.toUpperCase()}`
    ws.subscribe(topic)

    // Event listener: work item created
    const unsubItemCreated = ws.on('work_item.created', (event) => {
      if (event.project_key?.toUpperCase() !== projectKey.toUpperCase() || !event.item) return
      const newItem: WorkItem = event.item
      if (isUserSupportItem(newItem)) {
        setUserSupportItems(prev => {
          if (prev.some(item => item.key === newItem.key)) return prev
          return [newItem, ...prev]
        })
      } else {
        setWorkItems(prev => {
          if (prev.some(item => item.key === newItem.key)) return prev
          return [newItem, ...prev]
        })
      }
    })

    // Event listener: work item updated
    const unsubItemUpdated = ws.on('work_item.updated', (event) => {
      if (event.project_key?.toUpperCase() !== projectKey.toUpperCase() || !event.key) return
      const { key, changes } = event
      const updater = (item: WorkItem): WorkItem => {
        if (item.key.toUpperCase() !== key.toUpperCase()) return item
        return {
          ...item,
          ...(changes || {})
        }
      }
      setWorkItems(prev => prev.map(updater))
      setUserSupportItems(prev => prev.map(updater))
    })

    // Event listener: work item deleted
    const unsubItemDeleted = ws.on('work_item.deleted', (event) => {
      if (event.project_key?.toUpperCase() !== projectKey.toUpperCase() || !event.key) return
      const targetKey = event.key.toUpperCase()
      setWorkItems(prev => prev.filter(item => item.key.toUpperCase() !== targetKey))
      setUserSupportItems(prev => prev.filter(item => item.key.toUpperCase() !== targetKey))
    })

    // Event listener: progress created
    const unsubProgressCreated = ws.on('progress.created', (event) => {
      if (event.project_key?.toUpperCase() !== projectKey.toUpperCase() || !event.work_item_key) return
      const targetKey = event.work_item_key.toUpperCase()
      const newStatus = event.progress?.status
      if (newStatus) {
        const updater = (item: WorkItem): WorkItem => {
          if (item.key.toUpperCase() !== targetKey) return item
          return { ...item, status: newStatus }
        }
        setWorkItems(prev => prev.map(updater))
        setUserSupportItems(prev => prev.map(updater))
      }
    })

    // Event listener: incidents
    const unsubIncidentCreated = ws.on('incident.created', (event) => {
      if (event.project_key?.toUpperCase() !== projectKey.toUpperCase() || !event.incident) return
      const newInc: Incident = event.incident
      setIncidents(prev => {
        if (prev.some(inc => inc.key === newInc.key)) return prev
        return [newInc, ...prev]
      })
    })

    const unsubIncidentUpdated = ws.on('incident.updated', (event) => {
      const targetKey = event.key?.toUpperCase()
      if (event.project_key?.toUpperCase() !== projectKey.toUpperCase() || !targetKey) return
      setIncidents(prev => prev.map(inc => inc.key.toUpperCase() === targetKey ? { ...inc, ...(event.changes || {}) } : inc))
    })

    const unsubIncidentDeleted = ws.on('incident.deleted', (event) => {
      const targetKey = event.key?.toUpperCase()
      if (event.project_key?.toUpperCase() !== projectKey.toUpperCase() || !targetKey) return
      setIncidents(prev => prev.filter(inc => inc.key.toUpperCase() !== targetKey))
    })

    // Event listener: monitoring logs
    const unsubLogCreated = ws.on('monitoring_log.created', (event) => {
      if (event.project_key?.toUpperCase() !== projectKey.toUpperCase() || !event.monitoring_log) return
      const newLog: MonitoringLog = event.monitoring_log
      setMonitoringLogs(prev => {
        if (prev.some(log => log.key === newLog.key)) return prev
        return [newLog, ...prev]
      })
    })

    const unsubLogUpdated = ws.on('monitoring_log.updated', (event) => {
      const targetKey = event.key?.toUpperCase()
      if (event.project_key?.toUpperCase() !== projectKey.toUpperCase() || !targetKey) return
      setMonitoringLogs(prev => prev.map(log => log.key.toUpperCase() === targetKey ? { ...log, ...(event.changes || {}) } : log))
    })

    const unsubLogDeleted = ws.on('monitoring_log.deleted', (event) => {
      const targetKey = event.key?.toUpperCase()
      if (event.project_key?.toUpperCase() !== projectKey.toUpperCase() || !targetKey) return
      setMonitoringLogs(prev => prev.filter(log => log.key.toUpperCase() !== targetKey))
    })

    // Event listener: sprints
    const unsubSprintCreated = ws.on('sprint.created', (event) => {
      if (event.project_key?.toUpperCase() !== projectKey.toUpperCase() || !event.sprint) return
      setSprints(prev => {
        if (prev.some(s => s.id === event.sprint.id)) return prev
        return [...prev, event.sprint]
      })
    })

    const unsubSprintUpdated = ws.on('sprint.updated', (event) => {
      if (event.project_key?.toUpperCase() !== projectKey.toUpperCase() || !event.sprint) return
      setSprints(prev => prev.map(s => s.id === event.sprint.id ? { ...s, ...event.sprint } : s))
    })

    const unsubSprintDeleted = ws.on('sprint.deleted', (event) => {
      if (event.project_key?.toUpperCase() !== projectKey.toUpperCase() || !event.sprint_id) return
      setSprints(prev => prev.filter(s => s.id !== event.sprint_id))
    })

    // Event listener: releases
    const unsubReleaseCreated = ws.on('release.created', (event) => {
      if (event.project_key?.toUpperCase() !== projectKey.toUpperCase() || !event.release) return
      setReleases(prev => {
        if (prev.some(r => r.id === event.release.id)) return prev
        return [...prev, event.release]
      })
    })

    const unsubReleaseUpdated = ws.on('release.updated', (event) => {
      if (event.project_key?.toUpperCase() !== projectKey.toUpperCase() || !event.release) return
      setReleases(prev => prev.map(r => r.id === event.release.id ? { ...r, ...event.release } : r))
    })

    const unsubReleaseDeleted = ws.on('release.deleted', (event) => {
      if (event.project_key?.toUpperCase() !== projectKey.toUpperCase() || !event.release_id) return
      setReleases(prev => prev.filter(r => r.id !== event.release_id))
    })

    return () => {
      ws.unsubscribe(topic)
      unsubItemCreated()
      unsubItemUpdated()
      unsubItemDeleted()
      unsubProgressCreated()
      unsubIncidentCreated()
      unsubIncidentUpdated()
      unsubIncidentDeleted()
      unsubLogCreated()
      unsubLogUpdated()
      unsubLogDeleted()
      unsubSprintCreated()
      unsubSprintUpdated()
      unsubSprintDeleted()
      unsubReleaseCreated()
      unsubReleaseUpdated()
      unsubReleaseDeleted()
    }
  }, [ws, projectKey])

  const handleCreateSprint = async (
    name: string,
    description: string,
    releaseId: number | null,
    startDate: string | null,
    endDate: string | null
  ) => {
    if (!projectKey) return
    const res = await apiFetch(`/api/projects/${projectKey}/sprints`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name,
        description,
        release_id: releaseId,
        start_date: startDate,
        end_date: endDate
      })
    })

    if (res.ok) {
      await fetchDetails()
    }
  }

  const handleCreateRelease = async (
    name: string,
    description: string,
    startDate: string | null,
    endDate: string | null
  ) => {
    if (!projectKey) return
    const res = await apiFetch(`/api/projects/${projectKey}/releases`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name,
        description,
        start_date: startDate,
        end_date: endDate
      })
    })

    if (res.ok) {
      await fetchDetails()
    }
  }

  const handleCreateWorkItem = async (data: {
    title: string
    description: string
    status: string
    priority: 'LOW' | 'MEDIUM' | 'HIGH'
    parent_key?: string | null
    sprint_id?: number | null
    release_id?: number | null
  }) => {
    if (!projectKey) return
    const res = await apiFetch('/api/work-items', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ...data,
        project_key: projectKey
      })
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || err.detail || `Failed to create work item (HTTP ${res.status})`)
    }

    await fetchDetails()
    await fetchProjects()
  }

  const handleCreateUserSupportItem = async (data: {
    title: string
    description: string
    status: string
    priority: 'LOW' | 'MEDIUM' | 'HIGH'
    parent_key?: string | null
  }) => {
    if (!projectKey) return
    const res = await apiFetch(`/api/projects/${projectKey}/user-support`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ...data,
        project_key: projectKey
      })
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || err.detail || `Failed to create user support item (HTTP ${res.status})`)
    }

    await fetchDetails()
    await fetchProjects()
  }

  const handleUpdateStatus = async (key: string, newStatus: string) => {
    const res = await apiFetch(`/api/work-items/${key}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ status: newStatus })
    })

    if (res.ok) {
      const updated: WorkItem = await res.json()
      setWorkItems(prev => prev.map(item => (item.key === key ? updated : item)))
      setUserSupportItems(prev => prev.map(item => (item.key === key ? updated : item)))
    }
  }

  const handleUpdateContext = async (key: string, contextText: string) => {
    const res = await apiFetch(`/api/work-items/${key}/context`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ summary: contextText })
    })

    if (res.ok) {
      const contextData = await res.json()
      setWorkItems(prev =>
        prev.map(item =>
          item.key === key ? { ...item, context: contextData } : item
        )
      )
      setUserSupportItems(prev =>
        prev.map(item =>
          item.key === key ? { ...item, context: contextData } : item
        )
      )
    }
  }

  const getEffectiveStatus = (progress: ProgressEntry[] | undefined): string => {
    if (!progress || progress.length === 0) return 'todo'
    return progress[progress.length - 1].status || 'todo'
  }

  const handleAddProgress = async (
    key: string,
    entry: { summary: string; git_proof: string; status: string; agent_id?: string; agent_hostname?: string }
  ) => {
    const res = await apiFetch(`/api/work-items/${key}/progress`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(entry)
    })

    if (res.ok) {
      const newProgress = await res.json()
      const applyProgress = (prev: WorkItem[]) =>
        prev.map(item => {
          if (item.key !== key) return item
          const updatedList = [...(item.progress || []), newProgress]
          return {
            ...item,
            status: getEffectiveStatus(updatedList),
            progress: updatedList
          }
        })
      setWorkItems(applyProgress)
      setUserSupportItems(applyProgress)
    }
  }

  const handleUpdateProgress = async (
    key: string,
    progressId: number,
    entry: { summary?: string; git_proof?: string; status?: string; agent_id?: string; agent_hostname?: string }
  ) => {
    const res = await apiFetch(`/api/work-items/${key}/progress/${progressId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(entry)
    })

    if (res.ok) {
      const updatedProgress: ProgressEntry = await res.json()
      const applyUpdate = (prev: WorkItem[]) =>
        prev.map(item => {
          if (item.key !== key) return item
          const updatedList = (item.progress || []).map(p =>
            p.id === progressId ? updatedProgress : p
          )
          return {
            ...item,
            status: getEffectiveStatus(updatedList),
            progress: updatedList
          }
        })
      setWorkItems(applyUpdate)
      setUserSupportItems(applyUpdate)
      return updatedProgress
    } else {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || 'Failed to update progress entry')
    }
  }

  const handleDeleteProgress = async (key: string, progressId: number) => {
    const res = await apiFetch(`/api/work-items/${key}/progress/${progressId}`, {
      method: 'DELETE',

    })

    if (res.ok) {
      const applyDelete = (prev: WorkItem[]) =>
        prev.map(item => {
          if (item.key !== key) return item
          const updatedList = (item.progress || []).filter(p => p.id !== progressId)
          return {
            ...item,
            status: getEffectiveStatus(updatedList),
            progress: updatedList
          }
        })
      setWorkItems(applyDelete)
      setUserSupportItems(applyDelete)
    } else {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || 'Failed to delete progress entry')
    }
  }

  const handleDeleteSprint = async (sprintId: number) => {
    if (!projectKey) return
    const res = await apiFetch(`/api/projects/${projectKey}/sprints/${sprintId}`, {
      method: 'DELETE',

    })
    if (res.ok) {
      await fetchDetails()
    } else {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || 'Failed to delete sprint')
    }
  }

  const handleDeleteRelease = async (releaseId: number) => {
    if (!projectKey) return
    const res = await apiFetch(`/api/projects/${projectKey}/releases/${releaseId}`, {
      method: 'DELETE',

    })
    if (res.ok) {
      await fetchDetails()
    } else {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || 'Failed to delete release')
    }
  }

  const handleDeleteWorkItem = async (key: string) => {
    const res = await apiFetch(`/api/work-items/${key}`, {
      method: 'DELETE',

    })
    if (res.ok) {
      await fetchDetails()
      await fetchProjects()
    } else {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || 'Failed to delete work item')
    }
  }

  const handleUpdateSprint = async (
    sprintId: number,
    data: { name?: string; description?: string; status?: string; start_date?: string | null; end_date?: string | null }
  ) => {
    if (!projectKey) throw new Error('No project selected')
    const res = await apiFetch(`/api/projects/${projectKey}/sprints/${sprintId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    })
    if (res.ok) {
      const updated: Sprint = await res.json()
      let mergedResult: Sprint = updated
      setSprints(prev =>
        prev.map(s => {
          if (s.id !== sprintId) return s
          const nextStatus = updated.status ?? data.status ?? s.status ?? 'planned'
          const isDone = nextStatus.toLowerCase() === 'done'
          const nextDoneAt = isDone
            ? updated.done_at ?? s.done_at ?? new Date().toISOString()
            : null
          mergedResult = {
            ...s,
            ...updated,
            status: nextStatus,
            done_at: nextDoneAt
          }
          return mergedResult
        })
      )
      return mergedResult
    } else {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || 'Failed to update sprint')
    }
  }

  const handleUpdateRelease = async (
    releaseId: number,
    data: { name?: string; description?: string; status?: string; start_date?: string | null; end_date?: string | null }
  ) => {
    if (!projectKey) throw new Error('No project selected')
    const res = await apiFetch(`/api/projects/${projectKey}/releases/${releaseId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    })
    if (res.ok) {
      const updated: Release = await res.json()
      let mergedResult: Release = updated
      setReleases(prev =>
        prev.map(r => {
          if (r.id !== releaseId) return r
          const nextStatus = updated.status ?? data.status ?? r.status ?? 'planned'
          const isDone = nextStatus.toLowerCase() === 'done'
          const nextDoneAt = isDone
            ? updated.done_at ?? r.done_at ?? new Date().toISOString()
            : null
          mergedResult = {
            ...r,
            ...updated,
            status: nextStatus,
            done_at: nextDoneAt
          }
          return mergedResult
        })
      )
      return mergedResult
    } else {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || 'Failed to update release')
    }
  }

  const handleUpdateWorkItemDetails = async (
    key: string,
    data: {
      title?: string
      description?: string
      priority?: 'LOW' | 'MEDIUM' | 'HIGH' | string
      sprint_id?: number | null
      release_id?: number | null
      start_date?: string | null
      target_date?: string | null
      active_assignee_username?: string | null
      session_url?: string | null
      source?: string
      deployment_steps?: string
    }
  ) => {
    const res = await apiFetch(`/api/work-items/${key}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    })
    if (res.ok) {
      const updated: WorkItem = await res.json()
      setWorkItems(prev => prev.map(item => (item.key === key ? updated : item)))
      setUserSupportItems(prev => prev.map(item => (item.key === key ? updated : item)))
      return updated
    } else {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || 'Failed to update work item')
    }
  }

  const handleCreateIncident = async (data: {
    title: string
    cause: string
    investigation_note: string
    status: string
    work_item_keys?: string[]
  }) => {
    if (!projectKey) return
    const res = await apiFetch(`/api/projects/${projectKey}/incidents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ...data,
        project_key: projectKey
      })
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || err.detail || `Failed to create incident (HTTP ${res.status})`)
    }
    await fetchDetails()
  }

  const handleCreateMonitoringLog = async (data: {
    agent_id: string
    description: string
    status: string
    incident_id?: string | null
    jira_url?: string
  }) => {
    if (!projectKey) return
    const res = await apiFetch(`/api/projects/${projectKey}/monitoring-logs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ...data,
        project_key: projectKey
      })
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || err.detail || `Failed to create monitoring log (HTTP ${res.status})`)
    }
    await fetchDetails()
  }

  const handleUpdateIncident = async (
    key: string,
    data: {
      title?: string
      cause?: string
      investigation_note?: string
      status?: string
      work_item_keys?: string[]
    }
  ) => {
    const res = await apiFetch(`/api/incidents/${key}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    })
    if (res.ok) {
      const updated: Incident = await res.json()
      setIncidents(prev => prev.map(inc => (inc.key === key ? updated : inc)))
      return updated
    } else {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || 'Failed to update incident')
    }
  }

  const handleUpdateMonitoringLog = async (
    key: string,
    data: {
      agent_id?: string
      description?: string
      status?: string
      incident_id?: string | null
      jira_url?: string
    }
  ) => {
    const res = await apiFetch(`/api/monitoring-logs/${key}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    })
    if (res.ok) {
      const updated: MonitoringLog = await res.json()
      setMonitoringLogs(prev => prev.map(log => (log.key === key ? updated : log)))
      await fetchDetails()
      return updated
    } else {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || 'Failed to update monitoring log')
    }
  }

  const handleDeleteIncident = async (key: string) => {
    const res = await apiFetch(`/api/incidents/${key}`, {
      method: 'DELETE'
    })
    if (res.ok) {
      await fetchDetails()
    } else {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || 'Failed to delete incident')
    }
  }

  const handleDeleteMonitoringLog = async (key: string) => {
    const res = await apiFetch(`/api/monitoring-logs/${key}`, {
      method: 'DELETE'
    })
    if (res.ok) {
      await fetchDetails()
    } else {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || 'Failed to delete monitoring log')
    }
  }

  // Fallback project object if projects list is still loading
  const effectiveProject: Project = currentProject || {
    id: 0,
    key: (projectKey || '').toUpperCase(),
    name: (projectKey || '').toUpperCase(),
    description: '',
    item_count: workItems.length,
    statuses: DEFAULT_PROJECT_STATUSES
  }

  return (
    <>
      <ProjectDetailView
        project={effectiveProject}
        sprints={sprints}
        releases={releases}
        workItems={workItems}
        userSupportItems={userSupportItems}
        incidents={incidents}
        monitoringLogs={monitoringLogs}
        loading={loadingDetails}
        onBack={() => navigate('/')}
        onRefresh={fetchDetails}
        onSelectSprint={sprint =>
          navigate(`/projects/${projectKey}/sprints/${sprint.id}${location.search}`)
        }
        onSelectRelease={release =>
          navigate(`/projects/${projectKey}/releases/${release.id}${location.search}`)
        }
        onSelectWorkItem={item =>
          navigate(`/projects/${projectKey}/items/${item.key}${location.search}`)
        }
        onSelectUserSupportItem={item =>
          navigate(`/projects/${projectKey}/items/${item.key}${location.search}`)
        }
        onSelectIncident={incident =>
          navigate(`/projects/${projectKey}/incidents/${incident.key}${location.search}`)
        }
        onSelectMonitoringLog={log =>
          navigate(`/projects/${projectKey}/monitoring-logs/${log.key}${location.search}`)
        }
        onUpdateStatus={handleUpdateStatus}
        onCreateSprint={handleCreateSprint}
        onCreateRelease={handleCreateRelease}
        onCreateWorkItem={handleCreateWorkItem}
        onCreateUserSupportItem={handleCreateUserSupportItem}
        onCreateIncident={handleCreateIncident}
        onCreateMonitoringLog={handleCreateMonitoringLog}
        onOpenQuickJump={() => setIsQuickJumpOpen(true)}
        isCreateItemOpen={isCreateItemOpen}
        onCloseCreateItem={() => setIsCreateItemOpen(false)}
      />

      <QuickJumpModal
        isOpen={isQuickJumpOpen}
        onClose={() => setIsQuickJumpOpen(false)}
        projectKey={projectKey || effectiveProject.key}
        workItems={workItems}
        onSelectWorkItem={handleSelectQuickJumpItem}
      />

      <Outlet
        context={{
          project: effectiveProject,
          sprints,
          releases,
          workItems,
          userSupportItems,
          incidents,
          monitoringLogs,
          setWorkItems,
          setUserSupportItems,
          setIncidents,
          setMonitoringLogs,
          handleUpdateStatus,
          handleUpdateContext,
          handleAddProgress,
          handleUpdateProgress,
          handleDeleteProgress,
          handleDeleteSprint,
          handleDeleteRelease,
          handleDeleteWorkItem,
          handleDeleteIncident,
          handleDeleteMonitoringLog,
          handleUpdateSprint,
          handleUpdateRelease,
          handleUpdateWorkItemDetails,
          handleUpdateIncident,
          handleUpdateMonitoringLog
        }}
      />
    </>
  )
}
