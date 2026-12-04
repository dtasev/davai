import { useState, useEffect, ChangeEvent } from 'react'
import { Rocket, Calendar, Zap, ListTodo, ChevronRight, Trash2, AlertTriangle, Check, Copy } from 'lucide-react'
import { Release, Sprint, WorkItem, DEFAULT_SPRINT_RELEASE_STATUSES, STANDARD_STATUSES } from '../../types'
import { PriorityBadge, StatusBadge, formatStatus } from '../Common/Badge'
import { Modal } from '../Common/Modal'
import { TrackButton } from '../Common/TrackButton'
import { ShowSubtasksCheckbox } from '../Common/ShowSubtasksCheckbox'

function getStatusOrder(status: string | null | undefined): number {
  const s = (status || 'todo').toLowerCase().replace(/_/g, ' ').trim()
  const normalized =
    s === 'step completed' || s === 'completed'
      ? 'in progress'
      : s === 'awaiting review' || s === 'waiting'
      ? 'review'
      : s
  const idx = STANDARD_STATUSES.indexOf(normalized as (typeof STANDARD_STATUSES)[number])
  return idx !== -1 ? idx : STANDARD_STATUSES.length
}

function formatReleaseDeploymentDraft(release: Release, workItems: WorkItem[]): string {
  const sections = [`Release: ${release.name}`]
  if (release.description?.trim()) {
    sections.push(`Release notes:\n${release.description.trim()}`)
  }

  sections.push('Production deployment scope and steps:')
  if (workItems.length === 0) sections.push('No work items in this release.')
  for (const item of workItems) {
    const status = formatStatus(item.status)
    let steps = 'No production deployment steps recorded.'
    if (status === 'Cancelled') {
      steps = 'Cancelled. Exclude from deployment.'
    } else if (item.deployment_steps?.trim()) {
      steps = item.deployment_steps
    }
    sections.push(`${item.key} — ${item.title} (${status})\n${steps}`)
  }
  return sections.join('\n\n')
}

interface ReleaseDetailModalProps {
  release: Release | null
  sprints: Sprint[]
  workItems: WorkItem[]
  onClose: () => void
  onSelectWorkItem: (item: WorkItem) => void
  onSelectSprint: (sprint: Sprint) => void
  onDelete?: () => Promise<void>
  onUpdate?: (data: {
    name?: string
    description?: string
    status?: string
    start_date?: string | null
    end_date?: string | null
  }) => Promise<void>
}

export function ReleaseDetailModal({
  release,
  sprints,
  workItems,
  onClose,
  onSelectWorkItem,
  onSelectSprint,
  onDelete,
  onUpdate
}: ReleaseDetailModalProps) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editName, setEditName] = useState(release?.name || '')
  const [editDescription, setEditDescription] = useState(release?.description || '')
  const [editStatus, setEditStatus] = useState(release?.status || 'planned')
  const [editStartDate, setEditStartDate] = useState(
    release?.start_date ? release.start_date.slice(0, 10) : ''
  )
  const [editEndDate, setEditEndDate] = useState(
    release?.end_date ? release.end_date.slice(0, 10) : ''
  )
  const [isSaving, setIsSaving] = useState(false)
  const [showSubtasks, setShowSubtasks] = useState(false)
  const [copyFeedback, setCopyFeedback] = useState('')

  useEffect(() => {
    if (release) {
      setEditName(release.name)
      setEditDescription(release.description || '')
      setEditStatus(release.status || 'planned')
      setEditStartDate(release.start_date ? release.start_date.slice(0, 10) : '')
      setEditEndDate(release.end_date ? release.end_date.slice(0, 10) : '')
    }
  }, [release?.id, release?.name, release?.description, release?.status, release?.start_date, release?.end_date])

  if (!release) return null

  const currentStatus = (release.status || 'planned').toLowerCase()

  const handleSave = async () => {
    if (!onUpdate || !editName.trim()) return
    setIsSaving(true)
    try {
      await onUpdate({
        name: editName.trim(),
        description: editDescription.trim(),
        status: editStatus,
        start_date: editStartDate ? editStartDate : null,
        end_date: editEndDate ? editEndDate : null
      })
      setIsEditing(false)
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancelEdit = () => {
    if (release) {
      setEditName(release.name)
      setEditDescription(release.description || '')
      setEditStatus(release.status || 'planned')
      setEditStartDate(release.start_date ? release.start_date.slice(0, 10) : '')
      setEditEndDate(release.end_date ? release.end_date.slice(0, 10) : '')
    }
    setIsEditing(false)
  }

  const handleStatusChange = async (e: ChangeEvent<HTMLSelectElement>) => {
    const newStatus = e.target.value
    if (isEditing) {
      setEditStatus(newStatus)
    } else if (onUpdate) {
      await onUpdate({ status: newStatus })
    }
  }

  const linkedSprints = sprints.filter(s => s.release_id === release.id)
  const linkedSprintIds = new Set(linkedSprints.map(sprint => sprint.id))
  const allReleaseItems = workItems
    .filter(item => item.release_id === release.id || (
      item.release_id == null && item.sprint_id != null && linkedSprintIds.has(item.sprint_id)
    ))
    .sort((a, b) => getStatusOrder(a.status) - getStatusOrder(b.status))
  const shownReleaseItems = allReleaseItems.filter(item => showSubtasks || !item.parent_key)
  const deploymentDraft = formatReleaseDeploymentDraft(release, allReleaseItems)

  const copyDeploymentDraft = async () => {
    try {
      await navigator.clipboard.writeText(deploymentDraft)
      setCopyFeedback('Deployment draft copied.')
    } catch {
      setCopyFeedback('Select the draft text to copy it.')
    }
  }

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      maxWidth="max-w-xl sm:max-w-4xl lg:max-w-6xl xl:max-w-7xl"
      closeOnOverlayClick={!isEditing}
      headerActions={
        <div className="flex items-center gap-1.5">
          {isEditing && (
            <>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleCancelEdit}
                data-testid="cancel-edit-release-button"
                className="px-2 py-1 rounded-lg text-sm font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSaving || !editName.trim()}
                onClick={handleSave}
                data-testid="save-release-button"
                className="px-2.5 py-1 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition flex items-center gap-1 disabled:opacity-50 cursor-pointer shadow-sm"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Saving...' : 'Save'}</span>
              </button>
            </>
          )}
          <TrackButton itemType="release" itemId={release.id} size="md" />
          {onUpdate && (
            <button
              type="button"
              disabled={currentStatus === 'done'}
              onClick={() => onUpdate({ status: 'done' })}
              title={currentStatus === 'done' ? 'Release is Done' : 'Mark release as Done (Frontend-only)'}
              aria-label={currentStatus === 'done' ? 'Release is Done' : 'Mark release as Done'}
              data-testid="mark-release-done-button"
              className={`p-1.5 rounded-lg transition ${
                currentStatus === 'done'
                  ? 'text-emerald-400 cursor-default'
                  : 'text-zinc-500 hover:text-emerald-400 hover:bg-zinc-800 cursor-pointer'
              }`}
            >
              <Check className="w-4 h-4" />
            </button>
          )}
          {onDelete && (
            <button
              onClick={() => setShowDeleteConfirm(prev => !prev)}
              title="Delete Release"
              aria-label="Delete Release"
              data-testid="delete-release-button"
              className="p-1.5 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      }
      title={
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
            <Rocket className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0 flex-1">
            {isEditing ? (
              <input
                type="text"
                data-testid="edit-release-name-input"
                aria-label="Edit Release Name"
                value={editName}
                onChange={e => setEditName(e.target.value)}
                className="w-full px-2 py-0.5 rounded bg-zinc-950 border border-indigo-500 text-sm font-bold text-zinc-100 focus:outline-none"
                autoFocus
              />
            ) : (
              <h3
                onClick={() => onUpdate && setIsEditing(true)}
                title={onUpdate ? 'Click to edit release name' : undefined}
                data-testid="release-title"
                className={`font-bold text-sm sm:text-base text-zinc-100 truncate ${
                  onUpdate ? 'cursor-pointer hover:text-indigo-400 transition' : ''
                }`}
              >
                {release.name}
              </h3>
            )}
            <p className="text-[11px] text-zinc-400">Release Milestone Details</p>
          </div>
        </div>
      }
    >
      <div className="space-y-3.5" data-testid="release-detail-modal">
        {showDeleteConfirm && (
          <div className="p-3 bg-rose-950/40 border border-rose-800/60 rounded-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-rose-300 text-sm font-medium">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Are you sure you want to delete this release? This cannot be undone.</span>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setShowDeleteConfirm(false)}
                className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-sm text-zinc-300 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                data-testid="confirm-delete-release-button"
                onClick={async () => {
                  if (!onDelete) return
                  setIsDeleting(true)
                  try {
                    await onDelete()
                  } catch {
                    setIsDeleting(false)
                  }
                }}
                className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-sm font-semibold text-white transition disabled:opacity-50 flex items-center gap-1"
              >
                {isDeleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        )}
        {/* Date & Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 bg-zinc-950/70 border border-zinc-800 rounded-lg text-sm">
          <div className="flex flex-wrap items-center gap-3">
            {/* Status */}
            <div className="flex items-center gap-1.5" data-testid="release-status-display">
              <span className="text-[11px] text-zinc-500">Status:</span>
              {onUpdate ? (
                <select
                  value={isEditing ? editStatus : (release.status || 'planned')}
                  onChange={handleStatusChange}
                  data-testid="release-status-select"
                  aria-label="Release Status"
                  className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none cursor-pointer"
                >
                  {DEFAULT_SPRINT_RELEASE_STATUSES.map(st => (
                    <option key={st.id || st.name} value={st.name}>
                      {formatStatus(st.name)}
                    </option>
                  ))}
                </select>
              ) : null}
              <StatusBadge status={isEditing ? editStatus : (release.status || 'planned')} />
            </div>

            {release.done_at && (
              <span
                data-testid="release-done-at"
                className="text-[11px] text-emerald-400 flex items-center gap-1 bg-emerald-950/30 px-2 py-0.5 rounded border border-emerald-800/30"
              >
                <Check className="w-3 h-3" />
                <span>Done {new Date(release.done_at).toLocaleDateString()}</span>
              </span>
            )}

            {isEditing ? (
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-zinc-400">Start:</span>
                  <input
                    type="date"
                    data-testid="edit-release-start-date-input"
                    aria-label="Edit Release Start Date"
                    value={editStartDate}
                    onChange={e => setEditStartDate(e.target.value)}
                    className="px-2 py-0.5 rounded bg-zinc-900 border border-indigo-500 ring-1 ring-indigo-500 text-sm text-zinc-200 focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-zinc-400">End:</span>
                  <input
                    type="date"
                    data-testid="edit-release-end-date-input"
                    aria-label="Edit Release End Date"
                    value={editEndDate}
                    onChange={e => setEditEndDate(e.target.value)}
                    className="px-2 py-0.5 rounded bg-zinc-900 border border-indigo-500 ring-1 ring-indigo-500 text-sm text-zinc-200 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div
                onClick={() => onUpdate && setIsEditing(true)}
                title={onUpdate ? 'Click to edit dates' : undefined}
                data-testid="release-date-display"
                className={`flex items-center gap-2 text-zinc-400 ${
                  onUpdate ? 'cursor-pointer hover:text-indigo-400 transition' : ''
                }`}
              >
                <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                <span>
                  {release.start_date
                    ? `${new Date(release.start_date).toLocaleDateString()} - ${
                        release.end_date
                          ? new Date(release.end_date).toLocaleDateString()
                          : 'Ongoing'
                      }`
                    : 'Unscheduled'}
                </span>
              </div>
            )}
          </div>

          <span className="text-[10px] font-mono text-indigo-400 bg-indigo-950/40 px-2 py-0.5 rounded border border-indigo-900/30 leading-none">
            Project: {release.project_key}
          </span>
        </div>

        {/* Description */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <h4 className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
              Scope / Release Notes
            </h4>
            {isEditing && (
              <span className="text-[10px] text-indigo-400 font-mono">Editing</span>
            )}
          </div>
          {isEditing ? (
            <textarea
              data-testid="edit-release-description-input"
              aria-label="Edit Release Description"
              value={editDescription}
              onChange={e => setEditDescription(e.target.value)}
              placeholder="Enter release notes / scope..."
              rows={3}
              className="w-full p-2.5 rounded-lg bg-zinc-950 border border-indigo-500 text-sm text-zinc-200 focus:outline-none resize-y leading-relaxed"
            />
          ) : (
            <p
              onClick={() => onUpdate && setIsEditing(true)}
              title={onUpdate ? 'Click to edit release notes' : undefined}
              data-testid="release-description"
              className={`p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800 text-sm text-zinc-300 leading-relaxed ${
                onUpdate ? 'cursor-pointer hover:border-zinc-700 transition' : ''
              }`}
            >
              {release.description || 'No description provided for this release milestone.'}
            </p>
          )}
        </div>

        {/* Linked Sprints */}
        <div className="space-y-2 border-t border-zinc-800/80 pt-3">
          <div className="flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <h4 className="text-[11px] font-semibold text-zinc-300 uppercase tracking-wider">
              Included Sprints ({linkedSprints.length})
            </h4>
          </div>

          {linkedSprints.length === 0 ? (
            <div className="text-[11px] text-zinc-500 italic">
              No sprints currently targeted for this release.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {linkedSprints.map(s => (
                <div
                  key={s.id}
                  onClick={() => onSelectSprint(s)}
                  className="p-2 rounded-lg bg-zinc-950/60 border border-zinc-800 hover:border-amber-500/40 transition cursor-pointer flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-1.5">
                    <Zap className="w-3 h-3 text-amber-400" />
                    <span className="font-medium text-zinc-200">{s.name}</span>
                  </div>
                  <ChevronRight className="w-3 h-3 text-zinc-500" />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Included Work Items */}
        <div className="space-y-2 border-t border-zinc-800/80 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <ListTodo className="w-3.5 h-3.5 text-emerald-400" />
              <h4 className="text-[11px] font-semibold text-zinc-300 uppercase tracking-wider">
                Work Items in This Release ({shownReleaseItems.length})
              </h4>
            </div>
            <ShowSubtasksCheckbox checked={showSubtasks} onChange={setShowSubtasks} />
          </div>

          {shownReleaseItems.length === 0 ? (
            <div className="text-center py-5 border border-dashed border-zinc-800 rounded-lg text-sm text-zinc-500">
              {allReleaseItems.length > 0 ? 'Only subtasks are in this release.' : 'No work items in this release yet.'}
            </div>
          ) : (
            <div className="space-y-1.5 max-h-52 md:max-h-72 overflow-y-auto pr-1">
              {shownReleaseItems.map(item => (
                <div
                  key={item.key}
                  onClick={() => onSelectWorkItem(item)}
                  className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800/80 hover:border-indigo-500/40 transition cursor-pointer flex items-center justify-between gap-2.5 text-sm group"
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="font-mono font-bold text-indigo-400">
                      {item.key}
                    </span>
                    <span className="text-zinc-200 group-hover:text-white transition truncate">
                      {item.title}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <PriorityBadge priority={item.priority} />
                    <StatusBadge status={item.status} />
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-500 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <section className="space-y-2 border-t border-zinc-800/80 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-[11px] font-semibold text-zinc-300 uppercase tracking-wider">
              Release deployment draft
            </h4>
            <button
              type="button"
              onClick={copyDeploymentDraft}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-sm text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
            >
              <Copy aria-hidden="true" className="w-3.5 h-3.5" />
              Copy deployment draft
            </button>
          </div>
          <p className="text-xs text-zinc-400">
            Review the steps and confirm the deployment order before you paste the draft into Jira.
          </p>
          <textarea
            aria-label="Release deployment draft"
            readOnly
            value={deploymentDraft}
            rows={8}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs leading-relaxed text-zinc-200 resize-y"
          />
          <p role="status" className="text-xs text-zinc-400">{copyFeedback}</p>
        </section>
      </div>
    </Modal>
  )
}
