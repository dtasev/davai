import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react'
import { createMemoryRouter } from 'react-router-dom'
import App from './App'
import { routes } from './routes/router'
import { StatusBadge } from './components/Common/Badge'
import { WorkItemDetailModal } from './components/Modals/WorkItemDetailModal'
import { WorkItem } from './types'

describe('Davai Frontend App with React Router', () => {
  let mockWorkItem: any

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()

    mockWorkItem = {
      id: 1,
      key: 'DAV-1',
      parent_key: null,
      title: 'Build AI-Native Data Models',
      description: 'Django ORM schema and models',
      status: 'in progress',
      priority: 'HIGH',
      project_key: 'DAV',
      active_assignee: 'admin',
      created_by: 'admin',
      updated_by: null,
      assigned: ['admin'],
      watching: [],
      source: '',
      start_date: null,
      target_date: null,
      sprint_id: 1,
      release_id: 1,
      created: '2026-09-20T00:00:00Z',
      updated: '2026-09-20T00:00:00Z',
      context: {
        id: 1,
        work_item_key: 'DAV-1',
        user: 'admin',
        summary: 'Specifications for AI data models',
        timestamp: '2026-09-20T00:00:00Z',
      },
      progress: [
        {
          id: 1,
          work_item_key: 'DAV-1',
          created_by: 'admin',
          agent_id: 'claude-code/sonnet/sess-1',
          agent_hostname: 'dev-host-1',
          summary: 'Completed models',
          git_proof: 'https://github.com/org/repo/commit/e93f18ab1234',
          status: 'in progress',
          created_at: '2026-09-20T00:00:00Z',
          updated_by: null,
          updated_at: null,
        },
      ],
    }

    const mockWorkItem2 = {
      id: 2,
      key: 'DAV-2',
      parent_key: null,
      title: 'Frontend Kanban Board',
      description: 'Interactive board',
      status: 'todo',
      priority: 'MEDIUM',
      project_key: 'DAV',
      active_assignee: 'john_doe',
      created_by: 'admin',
      updated_by: null,
      assigned: ['john_doe'],
      watching: [],
      source: '',
      start_date: null,
      target_date: null,
      sprint_id: 1,
      release_id: 1,
      created: '2026-09-20T00:00:00Z',
      updated: '2026-09-20T00:00:00Z',
      context: null,
      progress: [],
    }

    // Mock global fetch for backend API calls
    globalThis.fetch = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      const urlStr = url.toString()
      const method = init?.method?.toUpperCase() || 'GET'

      if (method === 'DELETE') {
        if (urlStr.includes('/api/work-items/DAV-1/progress/1')) {
          mockWorkItem.progress = mockWorkItem.progress.filter((p: any) => p.id !== 1)
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ success: true }),
          } as Response)
        }
      }

      if (method === 'PATCH') {
        const body = init?.body ? JSON.parse(init.body as string) : {}
        if (urlStr.includes('/api/work-items/DAV-1/progress/1')) {
          const prog = mockWorkItem.progress.find((p: any) => p.id === 1)
          if (prog) {
            if (body.summary !== undefined) prog.summary = body.summary
            if (body.git_proof !== undefined) prog.git_proof = body.git_proof
            if (body.agent_id !== undefined) prog.agent_id = body.agent_id
            if (body.agent_hostname !== undefined) prog.agent_hostname = body.agent_hostname
            if (body.hostname !== undefined) prog.agent_hostname = body.hostname
            if (body.status !== undefined) prog.status = body.status
            prog.updated_by = 'admin'
            prog.updated_at = '2026-09-20T01:00:00Z'
          }
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(prog),
          } as Response)
        }
        if (urlStr.includes('/api/projects/DAV/sprints/1')) {
          const newStatus = body.status || 'planned'
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                id: 1,
                project_key: 'DAV',
                release_id: 1,
                name: body.name || 'Sprint 1 - Foundation',
                description:
                  body.description !== undefined
                    ? body.description
                    : 'Bootstrap MVP sprint',
                status: newStatus,
                done_at: newStatus === 'done' ? '2026-10-04T12:00:00Z' : null,
                start_date: body.start_date !== undefined ? body.start_date : '2026-09-20T00:00:00Z',
                end_date: body.end_date !== undefined ? body.end_date : '2026-10-04T00:00:00Z',
                created_at: '2026-09-20T00:00:00Z',
              }),
          } as Response)
        }
        if (urlStr.includes('/api/projects/DAV/releases/1')) {
          const newStatus = body.status || 'planned'
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                id: 1,
                project_key: 'DAV',
                name: body.name || 'v0.1.0',
                description:
                  body.description !== undefined
                    ? body.description
                    : 'Initial MVP release milestone',
                status: newStatus,
                done_at: newStatus === 'done' ? '2026-10-04T15:00:00Z' : null,
                start_date: body.start_date !== undefined ? body.start_date : '2026-09-20T00:00:00Z',
                end_date: body.end_date !== undefined ? body.end_date : '2026-10-15T00:00:00Z',
                created_at: '2026-09-20T00:00:00Z',
              }),
          } as Response)
        }
        if (urlStr.includes('/api/work-items/DAV-1')) {
          if (body.status) mockWorkItem.status = body.status
          if (body.title) mockWorkItem.title = body.title
          if (body.description !== undefined) mockWorkItem.description = body.description
          if (body.source !== undefined) mockWorkItem.source = body.source
          if (body.deployment_steps !== undefined) mockWorkItem.deployment_steps = body.deployment_steps
          if (body.priority) mockWorkItem.priority = body.priority
          if (body.sprint_id !== undefined) mockWorkItem.sprint_id = body.sprint_id === 0 ? null : body.sprint_id
          if (body.release_id !== undefined) mockWorkItem.release_id = body.release_id === 0 ? null : body.release_id
          if (body.start_date !== undefined) mockWorkItem.start_date = body.start_date
          if (body.target_date !== undefined) mockWorkItem.target_date = body.target_date
          if (body.active_assignee_username !== undefined)
            mockWorkItem.active_assignee = body.active_assignee_username || null
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                ...mockWorkItem,
              }),
          } as Response)
        }
      }

      if (urlStr.includes('/api/hello')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ message: 'Hello from Django Ninja!' }),
        } as Response)
      }

      if (urlStr.includes('/api/info')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              python: '3.14.5',
              django: '6.1.1',
              ninja: '1.7.1',
              database: 'sqlite3',
            }),
        } as Response)
      }

      if (urlStr.includes('/api/projects/DAV/sprints')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              {
                id: 1,
                project_key: 'DAV',
                release_id: 1,
                name: 'Sprint 1 - Foundation',
                description: 'Bootstrap MVP sprint',
                start_date: '2026-09-20T00:00:00Z',
                end_date: '2026-10-04T00:00:00Z',
                created_at: '2026-09-20T00:00:00Z',
              },
            ]),
        } as Response)
      }

      if (urlStr.includes('/api/projects/DAV/releases')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              {
                id: 1,
                project_key: 'DAV',
                name: 'v0.1.0',
                description: 'Initial MVP release milestone',
                start_date: '2026-09-20T00:00:00Z',
                end_date: '2026-10-15T00:00:00Z',
                created_at: '2026-09-20T00:00:00Z',
              },
            ]),
        } as Response)
      }

      if (urlStr.includes('/api/users')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              { id: 1, username: 'admin' },
              { id: 2, username: 'john_doe' },
              { id: 3, username: 'jane_smith' },
            ]),
        } as Response)
      }

      if (urlStr.includes('/api/work-items/DAV-2')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockWorkItem2),
        } as Response)
      }

      if (urlStr.includes('/api/work-items/DAV-1') || urlStr.includes('/api/work-items?project_key=DAV')) {
        if (urlStr.includes('/api/work-items/DAV-1')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockWorkItem),
          } as Response)
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([mockWorkItem, mockWorkItem2]),
        } as Response)
      }

      if (urlStr.includes('/api/projects/DAV/incidents/search')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              query: 'redis',
              mode: 'hybrid',
              total: 1,
              results: [
                {
                  incident: {
                    id: 1,
                    key: 'DAV-INC-1',
                    project_key: 'DAV',
                    title: 'Redis Cluster Failover',
                    cause: 'Primary node OOM',
                    investigation_note: 'Check redis memory usage',
                    status: 'ongoing',
                    work_item_keys: ['DAV-1'],
                    work_items: [{ key: 'DAV-1', title: 'Build AI-Native Data Models' }],
                    monitoring_log_ids: [1],
                    monitoring_log_keys: ['DAV-LOG-1'],
                    monitoring_logs: [
                      {
                        id: 1,
                        key: 'DAV-LOG-1',
                        status: 'error',
                        agent_id: 'redis-watchdog',
                        created_at: '2026-09-20T00:00:00Z'
                      }
                    ],
                    created_by: 'admin',
                    updated_by: null,
                    created_at: '2026-09-20T00:00:00Z',
                    updated_at: '2026-09-20T00:00:00Z'
                  },
                  score: 0.95,
                  match_type: 'hybrid'
                }
              ]
            })
        } as Response)
      }

      if (urlStr.includes('/api/projects/DAV/incidents') || urlStr.includes('/api/incidents/DAV-INC-')) {
        const mockIncidents = [
          {
            id: 1,
            key: 'DAV-INC-1',
            project_key: 'DAV',
            title: 'Redis Cluster Failover',
            cause: 'Primary node OOM',
            investigation_note: 'Check redis memory usage',
            status: 'ongoing',
            work_item_keys: ['DAV-1'],
            work_items: [{ key: 'DAV-1', title: 'Build AI-Native Data Models' }],
            monitoring_log_ids: [1],
            monitoring_log_keys: ['DAV-LOG-1'],
            monitoring_logs: [
              {
                id: 1,
                key: 'DAV-LOG-1',
                status: 'error',
                agent_id: 'redis-watchdog',
                created_at: '2026-09-20T00:00:00Z'
              }
            ],
            created_by: 'admin',
            updated_by: null,
            created_at: '2026-09-20T00:00:00Z',
            updated_at: '2026-09-20T00:00:00Z'
          },
          {
            id: 2,
            key: 'DAV-INC-2',
            project_key: 'DAV',
            title: 'Decommissioned Storage Alert',
            cause: 'Old SAN retired',
            investigation_note: 'Ignore',
            status: 'no longer relevant',
            work_item_keys: [],
            work_items: [],
            monitoring_log_ids: [],
            monitoring_log_keys: [],
            monitoring_logs: [],
            created_by: 'admin',
            updated_by: null,
            created_at: '2026-09-19T00:00:00Z',
            updated_at: '2026-09-19T00:00:00Z'
          }
        ]
        if (urlStr.includes('/api/incidents/DAV-INC-1')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockIncidents[0])
          } as Response)
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockIncidents)
        } as Response)
      }

      if (urlStr.includes('/api/projects/DAV/monitoring-logs') || urlStr.includes('/api/monitoring-logs/DAV-LOG-')) {
        const mockLogs = [
          {
            id: 1,
            key: 'DAV-LOG-1',
            project_key: 'DAV',
            agent_id: 'redis-watchdog',
            description: 'ERROR: Redis sentinel failover triggered on primary-01',
            status: 'error',
            incident_id: 1,
            incident_key: 'DAV-INC-1',
            jira_url: 'https://jira.example.com/browse/OPS-100',
            created_by: 'admin',
            created_at: '2026-09-20T00:00:00Z'
          }
        ]
        if (urlStr.includes('/api/monitoring-logs/DAV-LOG-1')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockLogs[0])
          } as Response)
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockLogs)
        } as Response)
      }

      // Non-DAV project sub-resources (sprints/releases/user-support/incidents/monitoring-logs)
      // render as empty lists so the second project page never receives the project array.
      if (
        /\/api\/projects\/[^/]+\/(sprints|releases|user-support|incidents|monitoring-logs)/.test(urlStr) &&
        !urlStr.includes('/api/projects/DAV/')
      ) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([]),
        } as Response)
      }

      if (urlStr.includes('project_key=CEMS')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([]),
        } as Response)
      }

      if (urlStr.includes('/api/projects')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              {
                id: 1,
                key: 'DAV',
                name: 'Davai Tracker',
                description: 'Cutting-edge AI-native project engine',
                item_count: 1,
                statuses: [
                  { id: 1, name: 'todo', order: 1, is_default: true },
                  { id: 2, name: 'in progress', order: 2, is_default: false },
                  { id: 3, name: 'done', order: 3, is_default: false },
                ],
              },
              {
                id: 2,
                key: 'CEMS',
                name: 'CEMS Operations',
                description: 'Copernicus emergency monitoring',
                item_count: 0,
                statuses: [
                  { id: 1, name: 'todo', order: 1, is_default: true },
                  { id: 2, name: 'in progress', order: 2, is_default: false },
                  { id: 3, name: 'done', order: 3, is_default: false },
                ],
              },
            ]),
        } as Response)
      }

      if (urlStr.includes('/api/auth/me')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              id: 1,
              username: 'admin',
              is_staff: true,
            }),
        } as Response)
      }

      if (urlStr.includes('/api/auth/keys')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              {
                id: 1,
                name: 'Default Admin Key',
                prefix: 'dav_live_7186e',
                created_at: '2026-09-20T00:00:00Z',
                last_used_at: null,
                is_active: true,
              },
            ]),
        } as Response)
      }

      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({}),
      } as Response)
    })
  })

  const renderWithRouter = async (initialEntries: string[] = ['/']) => {
    const memoryRouter = createMemoryRouter(routes, {
      initialEntries,
      future: {
        v7_relativeSplatPath: true
      }
    })
    let result: any
    await act(async () => {
      result = render(<App router={memoryRouter} />)
    })
    await waitFor(() => {
      expect(screen.getByText('Davai')).toBeInTheDocument()
    })
    return { ...result, router: memoryRouter }
  }

  it('renders the header brand, GitHub repository link, and Swagger link in the menu', async () => {
    await renderWithRouter(['/'])
    expect(screen.getByText('Davai')).toBeInTheDocument()
    expect(screen.getByText('Tracker')).toBeInTheDocument()

    // GitHub repository link
    const githubLink = screen.getByTestId('github-link')
    expect(githubLink).toBeInTheDocument()
    expect(githubLink).toHaveAttribute('href', 'https://github.com/dtasev/davai')
    expect(githubLink).toHaveAttribute('target', '_blank')

    // Menu button (triple horizontal bar)
    const menuButton = screen.getByTestId('nav-menu-button')
    expect(menuButton).toBeInTheDocument()
    expect(screen.queryByTestId('swagger-link')).not.toBeInTheDocument()

    // Open menu
    fireEvent.click(menuButton)

    const swaggerLink = screen.getByTestId('swagger-link')
    expect(swaggerLink).toBeInTheDocument()
    expect(swaggerLink).toHaveAttribute('href', '/api/docs')
    expect(swaggerLink).toHaveAttribute('target', '_blank')

    // Close menu with Escape
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('swagger-link')).not.toBeInTheDocument()
  })

  it('renders the Dashboard at "/" with project cards and navigates on click to "/projects/DAV"', async () => {
    const { router } = await renderWithRouter(['/'])
    expect(screen.getByText('Projects Dashboard')).toBeInTheDocument()
    expect(screen.getByText('Davai Tracker')).toBeInTheDocument()

    // Click project card
    const projectCard = screen.getByTestId('project-card-DAV')
    await act(async () => {
      fireEvent.click(projectCard)
    })

    // URL path should update to /projects/DAV
    expect(router.state.location.pathname).toBe('/projects/DAV')

    // Project Detail View is shown
    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    const sprintSection = screen.getByTestId('sprint-list-section')
    const releaseSection = screen.getByTestId('release-list-section')
    const workItemSection = screen.getByTestId('work-item-list-section')

    expect(sprintSection).toBeInTheDocument()
    expect(releaseSection).toBeInTheDocument()
    expect(workItemSection).toBeInTheDocument()
  })

  it('updates path to "/projects/DAV/sprints/1" when opening sprint modal and returns to "/projects/DAV" on close', async () => {
    const { router } = await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    // Click Sprint Card
    const sprintCard = screen.getByTestId('sprint-card-1')
    await act(async () => {
      fireEvent.click(sprintCard)
    })

    // Path updated to sprint modal
    expect(router.state.location.pathname).toBe('/projects/DAV/sprints/1')

    await waitFor(() => {
      expect(screen.getByText('Sprint Details & Scope')).toBeInTheDocument()
    })
    expect(screen.getAllByText('Bootstrap MVP sprint').length).toBeGreaterThanOrEqual(1)

    // Close modal
    const closeBtn = screen.getByRole('button', { name: /Close/i })
    await act(async () => {
      fireEvent.click(closeBtn)
    })

    // Path returned to project detail view
    expect(router.state.location.pathname).toBe('/projects/DAV')
  })

  it('deep-links directly on refresh to "/projects/DAV/items/DAV-1" and restores work item modal state', async () => {
    const { router } = await renderWithRouter(['/projects/DAV/items/DAV-1'])

    expect(router.state.location.pathname).toBe('/projects/DAV/items/DAV-1')

    // Work item modal should open immediately upon direct load
    await waitFor(() => {
      expect(screen.getByText('LLM Agent Context (SKILL.md)')).toBeInTheDocument()
    })
    expect(screen.getByText('Specifications for AI data models')).toBeInTheDocument()
    expect(screen.getByText(/Unversioned, latest facts only/i)).toBeInTheDocument()
    expect(screen.getByTestId('context-staleness')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'org/repo · Commit e93f18a' })).toBeInTheDocument()

    // Dismiss modal
    const closeBtn = screen.getByRole('button', { name: /Close/i })
    await act(async () => {
      fireEvent.click(closeBtn)
    })

    // URL path should update back to /projects/DAV
    expect(router.state.location.pathname).toBe('/projects/DAV')
  })

  it('navigates to "/settings" on Settings tab click and back to "/" on Dashboard click', async () => {
    const { router } = await renderWithRouter(['/'])

    // Click Settings tab
    const settingsTab = screen.getByRole('link', { name: /Settings & API Keys/i })
    await act(async () => {
      fireEvent.click(settingsTab)
    })

    expect(router.state.location.pathname).toBe('/settings')

    await waitFor(() => {
      expect(screen.getByTestId('settings-view')).toBeInTheDocument()
    })
    expect(screen.getByText('Identity Profile')).toBeInTheDocument()
    expect(screen.getByText('Active API Keys')).toBeInTheDocument()

    // Click Dashboard tab
    const dashboardTab = screen.getByRole('link', { name: /Dashboard/i })
    await act(async () => {
      fireEvent.click(dashboardTab)
    })

    expect(router.state.location.pathname).toBe('/')
    await waitFor(() => {
      expect(screen.getByText('Projects Dashboard')).toBeInTheDocument()
    })
  })

  it('makes "create new ..." modals sticky (overlay click does NOT close) while detail modals close on overlay click', async () => {
    const { router } = await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    // 1. Open "Create New Work Item" modal
    const createBtn = screen.getByTestId('create-work-item-button')
    await act(async () => {
      fireEvent.click(createBtn)
    })

    expect(screen.getByText('Create New Work Item')).toBeInTheDocument()

    // Find the backdrop overlay (has aria-hidden="true")
    const backdrop = document.querySelector('.bg-black\\/80') as HTMLElement
    expect(backdrop).toBeInTheDocument()

    // Clicking overlay should NOT close the create new modal
    await act(async () => {
      fireEvent.click(backdrop)
    })
    expect(screen.getByText('Create New Work Item')).toBeInTheDocument()

    // Close with X button
    const closeCreateBtn = screen.getByRole('button', { name: /Close/i })
    await act(async () => {
      fireEvent.click(closeCreateBtn)
    })
    await waitFor(() => {
      expect(screen.queryByText('Create New Work Item')).not.toBeInTheDocument()
    })

    // 2. Open a detail modal (e.g. Sprint detail)
    const sprintCard = screen.getByTestId('sprint-card-1')
    await act(async () => {
      fireEvent.click(sprintCard)
    })

    await waitFor(() => {
      expect(screen.getByText('Sprint Details & Scope')).toBeInTheDocument()
    })

    // Find the backdrop overlay for the detail modal
    const detailBackdrop = document.querySelector('.bg-black\\/80') as HTMLElement
    expect(detailBackdrop).toBeInTheDocument()

    // Clicking overlay on detail modal DOES close it
    await act(async () => {
      fireEvent.click(detailBackdrop)
    })
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects/DAV')
      expect(screen.queryByText('Sprint Details & Scope')).not.toBeInTheDocument()
    })
  })

  it('renders date pickers without time component for target start and target release dates in creation forms', async () => {
    const { router: _router } = await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    // Open Release creation modal
    const createRelBtn = screen.getByTestId('create-release-button')
    await act(async () => {
      fireEvent.click(createRelBtn)
    })

    const targetStartInput = screen.getByLabelText(/Target Start/i)
    const targetReleaseDateInput = screen.getByLabelText(/Target Release Date/i)

    expect(targetStartInput).toHaveAttribute('type', 'date')
    expect(targetReleaseDateInput).toHaveAttribute('type', 'date')

    // Close modal
    const closeBtn = screen.getByRole('button', { name: /Cancel/i })
    await act(async () => {
      fireEvent.click(closeBtn)
    })

    // Open Sprint creation modal
    const createSprintBtn = screen.getByTestId('create-sprint-button')
    await act(async () => {
      fireEvent.click(createSprintBtn)
    })

    const sprintStartInput = screen.getByLabelText(/^Start Date$/i)
    const sprintEndInput = screen.getByLabelText(/^End Date$/i)

    expect(sprintStartInput).toHaveAttribute('type', 'date')
    expect(sprintEndInput).toHaveAttribute('type', 'date')
  })

  it('supports delete with confirmation in SprintDetailModal, ReleaseDetailModal, and WorkItemDetailModal', async () => {
    const { router } = await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    // 1. Sprint Deletion Flow
    const sprintCard = screen.getByTestId('sprint-card-1')
    await act(async () => {
      fireEvent.click(sprintCard)
    })

    await waitFor(() => {
      expect(screen.getByText('Sprint Details & Scope')).toBeInTheDocument()
    })

    // Bin icon is visible
    const deleteSprintBtn = screen.getByTestId('delete-sprint-button')
    expect(deleteSprintBtn).toBeInTheDocument()
    expect(deleteSprintBtn.className).toContain('text-rose-400')

    // Clicking bin button shows confirmation
    await act(async () => {
      fireEvent.click(deleteSprintBtn)
    })
    expect(
      screen.getByText(/Are you sure you want to delete this sprint\? This cannot be undone\./i)
    ).toBeInTheDocument()

    // Clicking Cancel hides confirmation
    const cancelSprintDelBtn = screen.getByRole('button', { name: /Cancel/i })
    await act(async () => {
      fireEvent.click(cancelSprintDelBtn)
    })
    expect(
      screen.queryByText(/Are you sure you want to delete this sprint\? This cannot be undone\./i)
    ).not.toBeInTheDocument()

    // Click bin again and confirm deletion
    await act(async () => {
      fireEvent.click(deleteSprintBtn)
    })
    const confirmSprintDelBtn = screen.getByTestId('confirm-delete-sprint-button')
    await act(async () => {
      fireEvent.click(confirmSprintDelBtn)
    })

    // Navigates back to /projects/DAV and closes modal
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects/DAV')
      expect(screen.queryByText('Sprint Details & Scope')).not.toBeInTheDocument()
    })

    // 2. Release Deletion Flow
    const releaseCard = screen.getByTestId('release-card-1')
    await act(async () => {
      fireEvent.click(releaseCard)
    })

    await waitFor(() => {
      expect(screen.getByText('Release Milestone Details')).toBeInTheDocument()
    })

    const deleteReleaseBtn = screen.getByTestId('delete-release-button')
    expect(deleteReleaseBtn).toBeInTheDocument()
    expect(deleteReleaseBtn.className).toContain('text-rose-400')

    await act(async () => {
      fireEvent.click(deleteReleaseBtn)
    })
    expect(
      screen.getByText(/Are you sure you want to delete this release\? This cannot be undone\./i)
    ).toBeInTheDocument()

    const confirmReleaseDelBtn = screen.getByTestId('confirm-delete-release-button')
    await act(async () => {
      fireEvent.click(confirmReleaseDelBtn)
    })

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects/DAV')
      expect(screen.queryByText('Release Milestone Details')).not.toBeInTheDocument()
    })

    // 3. Work Item Deletion Flow
    const workItemCard = screen.getByTestId('work-item-DAV-1')
    await act(async () => {
      fireEvent.click(workItemCard)
    })

    await waitFor(() => {
      expect(screen.getByText('LLM Agent Context (SKILL.md)')).toBeInTheDocument()
    })

    const deleteWorkItemBtn = screen.getByTestId('delete-work-item-button')
    expect(deleteWorkItemBtn).toBeInTheDocument()
    expect(deleteWorkItemBtn.className).toContain('text-rose-400')

    await act(async () => {
      fireEvent.click(deleteWorkItemBtn)
    })
    expect(
      screen.getByText(/Are you sure you want to delete this work item\? This cannot be undone\./i)
    ).toBeInTheDocument()

    const confirmWorkItemDelBtn = screen.getByTestId('confirm-delete-work-item-button')
    await act(async () => {
      fireEvent.click(confirmWorkItemDelBtn)
    })

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects/DAV')
      expect(screen.queryByText('LLM Agent Context (SKILL.md)')).not.toBeInTheDocument()
    })
  })

  it('makes titles and descriptions editable on click, shows Save on the left of delete bin in edit mode, and stops overlay from closing modal', async () => {
    const { router } = await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    // --- 1. SPRINT DETAIL MODAL ---
    const sprintCard = screen.getByTestId('sprint-card-1')
    await act(async () => {
      fireEvent.click(sprintCard)
    })

    await waitFor(() => {
      expect(screen.getByTestId('sprint-title')).toBeInTheDocument()
    })

    // Initially, Save button is NOT shown
    expect(screen.queryByTestId('save-sprint-button')).not.toBeInTheDocument()

    // Delete bin button is present
    const deleteSprintBtn = screen.getByTestId('delete-sprint-button')
    expect(deleteSprintBtn).toBeInTheDocument()

    // Click title to enter edit mode
    await act(async () => {
      fireEvent.click(screen.getByTestId('sprint-title'))
    })

    // In edit mode: input is rendered, Save button appears on the left of delete bin
    const editNameInput = screen.getByTestId('edit-sprint-name-input')
    const editDescInput = screen.getByTestId('edit-sprint-description-input')
    const saveSprintBtn = screen.getByTestId('save-sprint-button')
    expect(editNameInput).toBeInTheDocument()
    expect(editDescInput).toBeInTheDocument()
    expect(saveSprintBtn).toBeInTheDocument()

    // Verify Save button is on the left of the delete bin in DOM order
    expect(
      Boolean(saveSprintBtn.compareDocumentPosition(deleteSprintBtn) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true)

    // Verify backdrop overlay does NOT close modal in edit mode
    const backdrop = document.querySelector('.bg-black\\/80') as HTMLElement
    expect(backdrop).toBeInTheDocument()
    await act(async () => {
      fireEvent.click(backdrop)
    })
    // Modal is still open with inputs
    expect(screen.getByTestId('edit-sprint-name-input')).toBeInTheDocument()

    // Test editing and saving
    fireEvent.change(editNameInput, { target: { value: 'Sprint 1 - Updated' } })
    fireEvent.change(editDescInput, { target: { value: 'Updated Objective' } })

    await act(async () => {
      fireEvent.click(saveSprintBtn)
    })

    // Exits edit mode and displays updated content
    await waitFor(() => {
      expect(screen.queryByTestId('save-sprint-button')).not.toBeInTheDocument()
      expect(screen.getByTestId('sprint-title')).toHaveTextContent('Sprint 1 - Updated')
    })

    // Now that edit mode is off, clicking overlay closes the modal
    await act(async () => {
      fireEvent.click(backdrop)
    })
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects/DAV')
    })

    // --- 2. RELEASE DETAIL MODAL ---
    const releaseCard = screen.getByTestId('release-card-1')
    await act(async () => {
      fireEvent.click(releaseCard)
    })

    await waitFor(() => {
      expect(screen.getByTestId('release-description')).toBeInTheDocument()
    })

    // Initially, Save button is NOT shown
    expect(screen.queryByTestId('save-release-button')).not.toBeInTheDocument()
    const deleteReleaseBtn = screen.getByTestId('delete-release-button')
    expect(deleteReleaseBtn).toBeInTheDocument()

    // Clicking description activates edit mode
    await act(async () => {
      fireEvent.click(screen.getByTestId('release-description'))
    })

    const editRelNameInput = screen.getByTestId('edit-release-name-input')
    const editRelDescInput = screen.getByTestId('edit-release-description-input')
    const saveReleaseBtn = screen.getByTestId('save-release-button')
    expect(editRelNameInput).toBeInTheDocument()
    expect(editRelDescInput).toBeInTheDocument()
    expect(saveReleaseBtn).toBeInTheDocument()

    // Save button is to the left of the delete bin
    expect(
      Boolean(saveReleaseBtn.compareDocumentPosition(deleteReleaseBtn) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true)

    // Overlay click does NOT close modal in edit mode
    const relBackdrop = document.querySelector('.bg-black\\/80') as HTMLElement
    await act(async () => {
      fireEvent.click(relBackdrop)
    })
    expect(screen.getByTestId('edit-release-name-input')).toBeInTheDocument()

    // Cancel edit exits edit mode
    const cancelRelBtn = screen.getByTestId('cancel-edit-release-button')
    await act(async () => {
      fireEvent.click(cancelRelBtn)
    })
    expect(screen.queryByTestId('save-release-button')).not.toBeInTheDocument()

    // Close release modal
    const closeRelBtn = screen.getByRole('button', { name: /Close/i })
    await act(async () => {
      fireEvent.click(closeRelBtn)
    })

    // --- 3. WORK ITEM DETAIL MODAL ---
    const workItemCard = screen.getByTestId('work-item-DAV-1')
    await act(async () => {
      fireEvent.click(workItemCard)
    })

    await waitFor(() => {
      expect(screen.getByTestId('work-item-title')).toBeInTheDocument()
    })

    // Save button is NOT shown initially
    expect(screen.queryByTestId('save-work-item-button')).not.toBeInTheDocument()
    const deleteWorkItemBtn = screen.getByTestId('delete-work-item-button')
    expect(deleteWorkItemBtn).toBeInTheDocument()

    // Priority select is present in view mode
    const viewPrioritySelect = screen.getByTestId('work-item-priority-select')
    expect(viewPrioritySelect).toBeInTheDocument()
    expect(viewPrioritySelect).toHaveValue('HIGH')

    // Click work item title to activate edit mode
    await act(async () => {
      fireEvent.click(screen.getByTestId('work-item-title'))
    })

    const editWorkItemTitleInput = screen.getByTestId('edit-work-item-title-input')
    const editWorkItemDescInput = screen.getByTestId('edit-work-item-description-input')
    const editPrioritySelect = screen.getByTestId('edit-work-item-priority-select')
    const editSprintSelect = screen.getByTestId('edit-work-item-sprint-select')
    const editReleaseSelect = screen.getByTestId('edit-work-item-release-select')
    const saveWorkItemBtn = screen.getByTestId('save-work-item-button')
    expect(editWorkItemTitleInput).toBeInTheDocument()
    expect(editWorkItemDescInput).toBeInTheDocument()
    expect(editPrioritySelect).toBeInTheDocument()
    expect(editPrioritySelect).toHaveValue('HIGH')
    expect(editSprintSelect).toBeInTheDocument()
    expect(editSprintSelect).toHaveValue('1')
    expect(editReleaseSelect).toBeInTheDocument()
    expect(editReleaseSelect).toHaveValue('1')
    expect(saveWorkItemBtn).toBeInTheDocument()

    // Save button is to the left of the delete bin
    expect(
      Boolean(saveWorkItemBtn.compareDocumentPosition(deleteWorkItemBtn) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true)

    // Overlay does NOT close modal in edit mode
    const wiBackdrop = document.querySelector('.bg-black\\/80') as HTMLElement
    await act(async () => {
      fireEvent.click(wiBackdrop)
    })
    expect(screen.getByTestId('edit-work-item-title-input')).toBeInTheDocument()

    // Change title and priority, then save
    fireEvent.change(editWorkItemTitleInput, { target: { value: 'Updated Work Item Title' } })
    fireEvent.change(editPrioritySelect, { target: { value: 'LOW' } })
    await act(async () => {
      fireEvent.click(saveWorkItemBtn)
    })

    await waitFor(() => {
      expect(screen.queryByTestId('save-work-item-button')).not.toBeInTheDocument()
      expect(screen.getByTestId('work-item-title')).toHaveTextContent('Updated Work Item Title')
      expect(screen.getByTestId('work-item-priority-select')).toHaveValue('LOW')
    })

    // Changing priority, sprint, and release directly in view mode
    await act(async () => {
      fireEvent.change(screen.getByTestId('work-item-priority-select'), { target: { value: 'MEDIUM' } })
      fireEvent.change(screen.getByTestId('work-item-sprint-select'), { target: { value: '' } })
      fireEvent.change(screen.getByTestId('work-item-release-select'), { target: { value: '' } })
    })

    await waitFor(() => {
      expect(screen.getByTestId('work-item-priority-select')).toHaveValue('MEDIUM')
      expect(screen.getByTestId('work-item-sprint-select')).toHaveValue('')
      expect(screen.getByTestId('work-item-release-select')).toHaveValue('')
    })
  })

  it('hides the application and renders the dedicated OIDC Login screen when unauthenticated', async () => {
    const origFetch = globalThis.fetch
    globalThis.fetch = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      const urlStr = url.toString()
      if (urlStr.includes('/api/auth/me')) {
        return Promise.resolve({
          ok: false,
          status: 401,
          json: () => Promise.resolve({ detail: 'Unauthorized' }),
        } as Response)
      }
      return origFetch(url, init)
    })

    await renderWithRouter(['/projects/DAV'])
    expect(screen.getByTestId('oidc-login-screen')).toBeInTheDocument()
    expect(screen.getByText('Sign in to Davai')).toBeInTheDocument()
    expect(screen.getByText(/ECMWF \/ Authelia Single Sign-On/i)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Log in with Single Sign-On/i })
    ).toBeInTheDocument()

    // Main app views and navigation tabs must be hidden when unauthenticated
    expect(screen.queryByText('Projects Dashboard')).not.toBeInTheDocument()
    expect(screen.queryByTestId('project-detail-view')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Settings & API Keys/i })).not.toBeInTheDocument()
  })

  it('supports copying work item details in WorkItemDetailModal to clipboard', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    })

    await renderWithRouter(['/projects/DAV'])
    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    const workItemCard = screen.getByTestId('work-item-DAV-1')
    await act(async () => {
      fireEvent.click(workItemCard)
    })

    await waitFor(() => {
      expect(screen.getByTestId('copy-work-item-button')).toBeInTheDocument()
    })

    const copyBtn = screen.getByTestId('copy-work-item-button')
    await act(async () => {
      fireEvent.click(copyBtn)
    })

    expect(writeTextMock).toHaveBeenCalledTimes(1)
    const copiedText = writeTextMock.mock.calls[0][0]
    expect(copiedText).not.toContain('ID: 1')
    expect(copiedText).toContain('Key: DAV-1')
    expect(copiedText).toContain('Title: Build AI-Native Data Models')
    expect(copiedText).toContain(`URL: ${window.location.href}`)
    expect(copiedText).toContain('Description:\nDjango ORM schema and models')
    expect(copiedText).toContain('Context:\nSpecifications for AI data models')

    expect(copyBtn).toHaveAttribute('title', 'Copied to clipboard!')

    const playBtn = screen.getByTestId('copy-agent-prompt-button')
    await act(async () => {
      fireEvent.click(playBtn)
    })

    expect(writeTextMock).toHaveBeenCalledTimes(2)
    const startPromptText = writeTextMock.mock.calls[1][0]
    expect(startPromptText).not.toContain('ID: 1')
    expect(startPromptText).toContain('Key: DAV-1')
    expect(startPromptText).toContain('Title: Build AI-Native Data Models')
    expect(startPromptText).toContain(`URL: ${window.location.href}`)
    expect(startPromptText).toContain(
      'This is a Davai MCP item. Rename your session to a sensible slug, prefixed with the item key-ID-<short-slug-summary>'
    )
    expect(playBtn).toHaveAttribute('title', 'Copied to clipboard!')
  })

  it('supports setting and updating start_date and end_date on sprint and release detail modals', async () => {
    await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    // 1. SPRINT DATE EDITING
    const sprintCard = screen.getByTestId('sprint-card-1')
    await act(async () => {
      fireEvent.click(sprintCard)
    })

    await waitFor(() => {
      expect(screen.getByTestId('sprint-date-display')).toBeInTheDocument()
    })

    // Clicking date display activates edit mode
    await act(async () => {
      fireEvent.click(screen.getByTestId('sprint-date-display'))
    })

    const sprintStartInput = screen.getByTestId('edit-sprint-start-date-input')
    const sprintEndInput = screen.getByTestId('edit-sprint-end-date-input')
    expect(sprintStartInput).toBeInTheDocument()
    expect(sprintEndInput).toBeInTheDocument()

    fireEvent.change(sprintStartInput, { target: { value: '2026-10-01' } })
    fireEvent.change(sprintEndInput, { target: { value: '2026-10-15' } })

    const saveSprintBtn = screen.getByTestId('save-sprint-button')
    await act(async () => {
      fireEvent.click(saveSprintBtn)
    })

    await waitFor(() => {
      expect(screen.queryByTestId('save-sprint-button')).not.toBeInTheDocument()
      expect(screen.getByTestId('sprint-date-display')).toBeInTheDocument()
    })

    // Close sprint modal
    const closeSprintBtn = screen.getByRole('button', { name: /Close/i })
    await act(async () => {
      fireEvent.click(closeSprintBtn)
    })

    // 2. RELEASE DATE EDITING
    const releaseCard = screen.getByTestId('release-card-1')
    await act(async () => {
      fireEvent.click(releaseCard)
    })

    await waitFor(() => {
      expect(screen.getByTestId('release-date-display')).toBeInTheDocument()
    })

    // Clicking release date display activates edit mode
    await act(async () => {
      fireEvent.click(screen.getByTestId('release-date-display'))
    })

    const relStartInput = screen.getByTestId('edit-release-start-date-input')
    const relEndInput = screen.getByTestId('edit-release-end-date-input')
    expect(relStartInput).toBeInTheDocument()
    expect(relEndInput).toBeInTheDocument()

    fireEvent.change(relStartInput, { target: { value: '2026-10-01' } })
    fireEvent.change(relEndInput, { target: { value: '2026-11-01' } })

    const saveReleaseBtn = screen.getByTestId('save-release-button')
    await act(async () => {
      fireEvent.click(saveReleaseBtn)
    })

    await waitFor(() => {
      expect(screen.queryByTestId('save-release-button')).not.toBeInTheDocument()
      expect(screen.getByTestId('release-date-display')).toBeInTheDocument()
    })
  })

  it('supports setting and updating start_date and target_date on work item detail modal in view mode and edit mode', async () => {
    await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    const workItemCard = screen.getByTestId('work-item-DAV-1')
    await act(async () => {
      fireEvent.click(workItemCard)
    })

    await waitFor(() => {
      expect(screen.getByTestId('work-item-start-date-input')).toBeInTheDocument()
      expect(screen.getByTestId('work-item-target-date-input')).toBeInTheDocument()
    })

    // 1. Direct view-mode date selection
    const viewStartInput = screen.getByTestId('work-item-start-date-input')
    const viewTargetInput = screen.getByTestId('work-item-target-date-input')

    await act(async () => {
      fireEvent.change(viewStartInput, { target: { value: '2026-09-25' } })
    })

    await waitFor(() => {
      expect(screen.getByTestId('work-item-start-date-input')).toHaveValue('2026-09-25')
    })

    await act(async () => {
      fireEvent.change(viewTargetInput, { target: { value: '2026-10-05' } })
    })

    await waitFor(() => {
      expect(screen.getByTestId('work-item-target-date-input')).toHaveValue('2026-10-05')
    })

    // 2. Edit-mode date setting
    await act(async () => {
      fireEvent.click(screen.getByTestId('work-item-title'))
    })

    const editStartInput = screen.getByTestId('edit-work-item-start-date-input')
    const editTargetInput = screen.getByTestId('edit-work-item-target-date-input')
    expect(editStartInput).toBeInTheDocument()
    expect(editTargetInput).toBeInTheDocument()

    fireEvent.change(editStartInput, { target: { value: '2026-09-28' } })
    fireEvent.change(editTargetInput, { target: { value: '2026-10-10' } })

    const saveBtn = screen.getByTestId('save-work-item-button')
    await act(async () => {
      fireEvent.click(saveBtn)
    })

    await waitFor(() => {
      expect(screen.queryByTestId('save-work-item-button')).not.toBeInTheDocument()
      expect(screen.getByTestId('work-item-start-date-input')).toHaveValue('2026-09-28')
      expect(screen.getByTestId('work-item-target-date-input')).toHaveValue('2026-10-10')
    })
  })

  it('supports assignee dropdown with lazy loading and updates work item assignee in WorkItemDetailModal', async () => {
    await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    const workItemCard = screen.getByTestId('work-item-DAV-1')
    await act(async () => {
      fireEvent.click(workItemCard)
    })

    await waitFor(() => {
      expect(screen.getByTestId('work-item-assignee-select')).toBeInTheDocument()
    })

    const assigneeSelect = screen.getByTestId('work-item-assignee-select')
    // Defaults to assigned user 'admin'
    expect(assigneeSelect).toHaveValue('admin')

    // Before clicking/focusing, only Unassigned and admin are present
    const initialOptions = within(assigneeSelect).getAllByRole('option')
    expect(initialOptions.map(o => (o as HTMLOptionElement).value)).toEqual(['', 'admin'])

    // Clicking / focusing loads available users
    await act(async () => {
      fireEvent.focus(assigneeSelect)
    })

    await waitFor(() => {
      const loadedOptions = within(assigneeSelect).getAllByRole('option')
      expect(loadedOptions.map(o => (o as HTMLOptionElement).value)).toEqual([
        '',
        'admin',
        'john_doe',
        'jane_smith'
      ])
    })

    // Assign to john_doe
    await act(async () => {
      fireEvent.change(assigneeSelect, { target: { value: 'john_doe' } })
    })

    await waitFor(() => {
      expect(screen.getByTestId('work-item-assignee-select')).toHaveValue('john_doe')
    })

    // Unassign work item
    await act(async () => {
      fireEvent.change(assigneeSelect, { target: { value: '' } })
    })

    await waitFor(() => {
      expect(screen.getByTestId('work-item-assignee-select')).toHaveValue('')
    })
  })

  it('supports "My Issues" filter toggle on list view and board view, remembers choice in localStorage, and defaults to OFF', async () => {
    localStorage.removeItem('davai_filter_my_issues')

    await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    // 1. Both DAV-1 (assigned to admin) and DAV-2 (assigned to john_doe) are visible initially in List View
    expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
    expect(screen.getByTestId('work-item-DAV-2')).toBeInTheDocument()

    // 2. Toggle button defaults to OFF
    const myIssuesBtnList = screen.getByTestId('filter-my-issues-button')
    expect(myIssuesBtnList).toHaveAttribute('aria-pressed', 'false')

    // 3. Toggle ON in List View
    await act(async () => {
      fireEvent.click(myIssuesBtnList)
    })

    expect(myIssuesBtnList).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
    expect(screen.queryByTestId('work-item-DAV-2')).not.toBeInTheDocument()
    expect(localStorage.getItem('davai_filter_my_issues')).toBe('true')

    // 4. Switch to Board View - filter state is preserved and reflected
    await act(async () => {
      fireEvent.click(screen.getByTestId('view-option-board'))
    })

    await waitFor(() => {
      expect(screen.getByTestId('kanban-board-section')).toBeInTheDocument()
    })

    const myIssuesBtnBoard = screen.getByTestId('filter-my-issues-button')
    expect(myIssuesBtnBoard).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('kanban-item-DAV-1')).toBeInTheDocument()
    expect(screen.queryByTestId('kanban-item-DAV-2')).not.toBeInTheDocument()

    // 5. Toggle OFF in Board View
    await act(async () => {
      fireEvent.click(myIssuesBtnBoard)
    })

    expect(myIssuesBtnBoard).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByTestId('kanban-item-DAV-1')).toBeInTheDocument()
    expect(screen.getByTestId('kanban-item-DAV-2')).toBeInTheDocument()
    expect(localStorage.getItem('davai_filter_my_issues')).toBe('false')

    // 6. Switch back to List View - both items visible
    await act(async () => {
      fireEvent.click(screen.getByTestId('view-option-list'))
    })

    await waitFor(() => {
      expect(screen.getByTestId('project-list-view')).toBeInTheDocument()
    })

    expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
    expect(screen.getByTestId('work-item-DAV-2')).toBeInTheDocument()
  })

  it('renders left sidebar menu and toggles between list view and kanban board view', async () => {
    mockWorkItem.status = 'done'
    await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    // Sidebar menu exists with List and Board view options
    expect(screen.getByTestId('project-sidebar-menu')).toBeInTheDocument()
    const listViewBtn = screen.getByTestId('view-option-list')
    const boardViewBtn = screen.getByTestId('view-option-board')
    expect(listViewBtn).toBeInTheDocument()
    expect(boardViewBtn).toBeInTheDocument()

    // Default is List View
    expect(screen.getByTestId('project-list-view')).toBeInTheDocument()
    expect(screen.getByTestId('sprint-list-section')).toBeInTheDocument()
    expect(screen.getByTestId('release-list-section')).toBeInTheDocument()
    expect(screen.getByTestId('work-item-list-section')).toBeInTheDocument()
    expect(screen.queryByTestId('kanban-board-section')).not.toBeInTheDocument()

    // Switch to Board View
    await act(async () => {
      fireEvent.click(boardViewBtn)
    })

    await waitFor(() => {
      expect(screen.getByTestId('kanban-board-section')).toBeInTheDocument()
      expect(screen.queryByTestId('project-list-view')).not.toBeInTheDocument()
    })

    // Verify columns correspond to project statuses
    expect(screen.getByTestId('kanban-column-todo')).toBeInTheDocument()
    expect(screen.getByTestId('kanban-column-in-progress')).toBeInTheDocument()
    expect(screen.getByTestId('kanban-column-done')).toBeInTheDocument()

    // DAV-1 has status "done", so it should be in the done column
    const doneColumn = screen.getByTestId('kanban-column-done')
    expect(doneColumn).toContainElement(screen.getByTestId('kanban-item-DAV-1'))

    // Clicking card opens WorkItemDetailModal
    await act(async () => {
      fireEvent.click(screen.getByTestId('kanban-item-DAV-1'))
    })

    await waitFor(() => {
      expect(within(document.body).getByTestId('work-item-detail-modal')).toBeInTheDocument()
    })

    // Close modal
    const closeBtn = screen.getByRole('button', { name: /Close/i })
    await act(async () => {
      fireEvent.click(closeBtn)
    })

    // Switch back to List View
    await act(async () => {
      fireEvent.click(screen.getByTestId('view-option-list'))
    })

    await waitFor(() => {
      expect(screen.getByTestId('project-list-view')).toBeInTheDocument()
      expect(screen.queryByTestId('kanban-board-section')).not.toBeInTheDocument()
    })
  })

  it('renders kanban board view directly when ?view=board query param is present', async () => {
    await renderWithRouter(['/projects/DAV?view=board'])

    await waitFor(() => {
      expect(screen.getByTestId('kanban-board-section')).toBeInTheDocument()
      expect(screen.queryByTestId('project-list-view')).not.toBeInTheDocument()
    })

    expect(screen.getByTestId('kanban-item-DAV-1')).toBeInTheDocument()
  })

  it('supports drag-and-drop between kanban columns to update status', async () => {
    mockWorkItem.status = 'done'
    await renderWithRouter(['/projects/DAV?view=board'])

    await waitFor(() => {
      expect(screen.getByTestId('kanban-board-section')).toBeInTheDocument()
    })

    const todoColumn = screen.getByTestId('kanban-column-todo')
    const doneColumn = screen.getByTestId('kanban-column-done')
    const itemCard = screen.getByTestId('kanban-item-DAV-1')

    expect(doneColumn).toContainElement(itemCard)
    expect(todoColumn).not.toContainElement(itemCard)

    // Simulate drag and drop from done to todo
    const dataTransfer = {
      data: {} as Record<string, string>,
      setData(format: string, data: string) {
        this.data[format] = data
      },
      getData(format: string) {
        return this.data[format] || ''
      },
      dropEffect: 'none',
      effectAllowed: 'all'
    }

    fireEvent.dragStart(itemCard, { dataTransfer })
    fireEvent.dragOver(todoColumn, { dataTransfer })
    await act(async () => {
      fireEvent.drop(todoColumn, { dataTransfer })
    })

    await waitFor(() => {
      expect(todoColumn).toContainElement(screen.getByTestId('kanban-item-DAV-1'))
    })
  })

  it('supports inline editing and deleting with confirmation for progress entries', async () => {
    await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    const workItemCard = screen.getByTestId('work-item-DAV-1')
    await act(async () => {
      fireEvent.click(workItemCard)
    })

    await waitFor(() => {
      expect(screen.getByTestId('work-item-detail-modal')).toBeInTheDocument()
    })

    // Progress entry exists
    expect(screen.getByTestId('progress-entry-1')).toBeInTheDocument()
    expect(screen.getByTestId('progress-summary-1')).toHaveTextContent('Completed models')
    const gitProofLink = screen.getByRole('link', { name: 'org/repo · Commit e93f18a' })
    const agentBadge = screen.getByTestId('progress-agent-id-1')
    const hostnameBadge = screen.getByTestId('progress-hostname-1')
    expect(gitProofLink).toHaveAttribute('href', 'https://github.com/org/repo/commit/e93f18ab1234')
    expect(gitProofLink).toHaveAttribute('target', '_blank')
    expect(agentBadge).toHaveTextContent('claude-code/sonnet/sess-1')
    expect(hostnameBadge).toHaveTextContent('dev-host-1')
    expect(
      Boolean(gitProofLink.compareDocumentPosition(agentBadge) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true)
    expect(
      Boolean(agentBadge.compareDocumentPosition(hostnameBadge) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true)
    expect(screen.getByTestId('add-progress-agent-id-input')).toBeInTheDocument()
    expect(screen.getByTestId('add-progress-hostname-input')).toBeInTheDocument()

    // 1. EDIT PROGRESS ENTRY
    const editBtn = screen.getByTestId('edit-progress-button-1')
    await act(async () => {
      fireEvent.click(editBtn)
    })

    expect(screen.getByTestId('edit-progress-form-1')).toBeInTheDocument()
    const summaryInput = screen.getByTestId('edit-progress-summary-1')
    const gitProofInput = screen.getByTestId('edit-progress-git-proof-1')
    const agentInput = screen.getByTestId('edit-progress-agent-id-1')
    const hostnameInput = screen.getByTestId('edit-progress-hostname-1')
    const statusSelect = screen.getByTestId('edit-progress-status-1')

    fireEvent.change(summaryInput, { target: { value: 'Completed models and updated API' } })
    expect(gitProofInput).toHaveValue('https://github.com/org/repo/commit/e93f18ab1234')
    fireEvent.change(gitProofInput, { target: { value: 'https://github.com/org/repo/pull/42' } })
    fireEvent.change(agentInput, { target: { value: 'claude-code/sonnet/sess-2' } })
    fireEvent.change(hostnameInput, { target: { value: 'dev-host-2' } })
    fireEvent.change(statusSelect, { target: { value: 'planned' } })

    const saveBtn = screen.getByTestId('save-progress-1')
    await act(async () => {
      fireEvent.click(saveBtn)
    })

    await waitFor(() => {
      expect(screen.queryByTestId('edit-progress-form-1')).not.toBeInTheDocument()
      expect(screen.getByTestId('progress-summary-1')).toHaveTextContent('Completed models and updated API')
      expect(screen.getByRole('link', { name: 'org/repo · PR #42' })).toHaveAttribute(
        'href', 'https://github.com/org/repo/pull/42'
      )
      expect(screen.getByTestId('progress-agent-id-1')).toHaveTextContent('claude-code/sonnet/sess-2')
      expect(screen.getByTestId('progress-hostname-1')).toHaveTextContent('dev-host-2')
    })

    // (edited) indicator appears
    expect(screen.getByText('(edited)')).toBeInTheDocument()

    // 2. DELETE PROGRESS ENTRY (CANCEL FIRST)
    const deleteBtn = screen.getByTestId('delete-progress-button-1')
    await act(async () => {
      fireEvent.click(deleteBtn)
    })

    expect(screen.getByTestId('delete-progress-confirm-1')).toBeInTheDocument()
    const cancelDeleteBtn = screen.getByTestId('cancel-delete-progress-1')
    await act(async () => {
      fireEvent.click(cancelDeleteBtn)
    })
    expect(screen.queryByTestId('delete-progress-confirm-1')).not.toBeInTheDocument()
    expect(screen.getByTestId('progress-entry-1')).toBeInTheDocument()

    // 3. DELETE PROGRESS ENTRY (CONFIRM)
    await act(async () => {
      fireEvent.click(screen.getByTestId('delete-progress-button-1'))
    })
    expect(screen.getByTestId('delete-progress-confirm-1')).toBeInTheDocument()

    const confirmDeleteBtn = screen.getByTestId('confirm-delete-progress-1')
    await act(async () => {
      fireEvent.click(confirmDeleteBtn)
    })

    await waitFor(() => {
      expect(screen.queryByTestId('progress-entry-1')).not.toBeInTheDocument()
    })
  })

  it('renders "in progress" and "step completed" as yellow "In Progress" badge, and "review" as purple "Review" badge', () => {
    const { rerender } = render(<StatusBadge status="in progress" />)
    const ticketBadge = screen.getByText('In Progress')
    expect(ticketBadge).toBeInTheDocument()
    expect(ticketBadge.parentElement).toHaveClass('text-yellow-300')

    rerender(<StatusBadge status="step completed" isProgressEntry />)
    const legacyBadge = screen.getByText('In Progress')
    expect(legacyBadge).toBeInTheDocument()
    expect(legacyBadge.parentElement).toHaveClass('text-yellow-300')

    rerender(<StatusBadge status="review" />)
    const reviewBadge = screen.getByText('Review')
    expect(reviewBadge).toBeInTheDocument()
    expect(reviewBadge.parentElement).toHaveClass('text-purple-300')
  })

  it('displays status badge without status change dropdown in WorkItemDetailModal', async () => {
    await renderWithRouter(['/projects/DAV'])
    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    const workItemCard = screen.getByTestId('work-item-DAV-1')
    await act(async () => {
      fireEvent.click(workItemCard)
    })

    await waitFor(() => {
      expect(screen.getByTestId('work-item-detail-modal')).toBeInTheDocument()
    })

    // Priority and Assignee selects are present, but no work item status select
    expect(screen.getByTestId('work-item-priority-select')).toBeInTheDocument()
    expect(screen.queryByTestId('work-item-status-select')).not.toBeInTheDocument()
    // The status label is followed by a badge, not a select
    const statusLabel = screen.getByText('Status:')
    expect(statusLabel.parentElement?.querySelector('select')).toBeNull()
  })

  it('renders progress entries sorted newest-first, formatted as YYYY-MM-DD HH:MM, and respects saved height in localStorage', () => {
    localStorage.setItem('davai_progress_list_height', '450')
    const itemWithProgress: WorkItem = {
      id: 1,
      key: 'DAV-1',
      parent_key: null,
      title: 'Task With Multiple Progress',
      description: 'Desc',
      status: 'in progress',
      priority: 'MEDIUM',
      project_key: 'DAV',
      active_assignee: null,
      created_by: 'admin',
      updated_by: null,
      assigned: [],
      watching: [],
      source: '',
      start_date: null,
      target_date: null,
      sprint_id: null,
      release_id: null,
      created: '2026-09-01T00:00:00Z',
      updated: '2026-09-20T00:00:00Z',
      context: null,
      progress: [
        {
          id: 1,
          work_item_key: 'DAV-1',
          created_by: 'admin',
          summary: 'Old progress update',
          git_proof: 'git:old',
          status: 'in progress',
          created_at: '2026-09-10T08:30:00Z',
          updated_by: null,
          updated_at: null
        },
        {
          id: 2,
          work_item_key: 'DAV-1',
          created_by: 'admin',
          summary: 'New progress update',
          git_proof: 'javascript:alert(1)',
          status: 'in progress',
          created_at: '2026-09-20T14:45:00Z',
          updated_by: null,
          updated_at: null
        }
      ]
    }

    render(
      <WorkItemDetailModal
        item={itemWithProgress}
        sprints={[]}
        releases={[]}
        onClose={() => {}}
      />
    )

    // Check localStorage height applied
    const listContainer = screen.getByTestId('progress-entry-2').parentElement
    expect(listContainer).toHaveStyle({ height: '450px' })

    // Check newest first: progress-entry-2 should appear before progress-entry-1
    const entries = screen.getAllByTestId(/^progress-entry-/)
    expect(entries[0]).toHaveAttribute('data-testid', 'progress-entry-2')
    expect(entries[1]).toHaveAttribute('data-testid', 'progress-entry-1')

    expect(screen.getByTestId('progress-git-proof-1')).toHaveTextContent('git:old')
    expect(screen.getByTestId('progress-git-proof-2')).toHaveTextContent('javascript:alert(1)')
    expect(screen.queryByRole('link')).not.toBeInTheDocument()

    // Check date + time formatted as YYYY-MM-DD HH:MM
    expect(screen.getAllByText(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/).length).toBe(2)
  })

  it('displays sub-tasks as a list view with only key and title in WorkItemDetailModal and handles clicks', async () => {
    const onSelectWorkItemMock = vi.fn()
    const itemWithSubtasks: WorkItem = {
      ...mockWorkItem,
      subtasks: [
        { key: 'DAV-10', title: 'First Subtask Item' },
        { key: 'DAV-11', title: 'Second Subtask Item' }
      ]
    }

    render(
      <WorkItemDetailModal
        item={itemWithSubtasks}
        sprints={[]}
        releases={[]}
        onClose={() => {}}
        onSelectWorkItem={onSelectWorkItemMock}
      />
    )

    // Verify sub-tasks list container
    expect(screen.getByTestId('work-item-subtasks-list')).toBeInTheDocument()
    expect(screen.getByText('Sub-tasks (2)')).toBeInTheDocument()

    // Verify list view contains only key and title
    expect(screen.getByText('DAV-10')).toBeInTheDocument()
    expect(screen.getByText('First Subtask Item')).toBeInTheDocument()
    expect(screen.getByText('DAV-11')).toBeInTheDocument()
    expect(screen.getByText('Second Subtask Item')).toBeInTheDocument()

    // Clicking a subtask calls onSelectWorkItem
    fireEvent.click(screen.getByTestId('subtask-item-DAV-10'))
    expect(onSelectWorkItemMock).toHaveBeenCalledWith('DAV-10')
  })

  it('displays empty state when work item has no sub-tasks, and parent link is clickable', async () => {
    const onSelectWorkItemMock = vi.fn()
    const itemChild: WorkItem = {
      ...mockWorkItem,
      parent_key: 'DAV-99',
      subtasks: []
    }

    render(
      <WorkItemDetailModal
        item={itemChild}
        sprints={[]}
        releases={[]}
        onClose={() => {}}
        onSelectWorkItem={onSelectWorkItemMock}
      />
    )

    // Verify empty state
    expect(screen.getByTestId('no-subtasks-message')).toHaveTextContent('No sub-tasks attached to this work item.')

    // Verify clickable parent link
    const parentLink = screen.getByTestId('parent-work-item-link')
    expect(parentLink).toHaveTextContent('Subtask of DAV-99')
    fireEvent.click(parentLink)
    expect(onSelectWorkItemMock).toHaveBeenCalledWith('DAV-99')
  })

  it('places the progress update entry widget above the list of progress entries in WorkItemDetailModal', () => {
    const itemWithProgress: WorkItem = {
      ...mockWorkItem,
      progress: [
        {
          id: 1,
          work_item_key: 'DAV-1',
          created_by: 'tester',
          summary: 'Existing progress',
           git_proof: '',
          status: 'in progress',
          created_at: '2026-09-20T10:00:00Z',
          updated_by: null,
          updated_at: null
        }
      ]
    }

    render(
      <WorkItemDetailModal
        item={itemWithProgress}
        sprints={[]}
        releases={[]}
        onClose={() => {}}
        onAddProgress={vi.fn()}
      />
    )

    const form = screen.getByTestId('add-progress-form')
    const progressEntry = screen.getByTestId('progress-entry-1')

    // form should precede progressEntry in the DOM
    expect(form.compareDocumentPosition(progressEntry) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('supports marking a ticket as Done directly with confirmation via the check icon button', async () => {
    const onAddProgressMock = vi.fn().mockResolvedValue(undefined)
    const itemNotDone: WorkItem = {
      ...mockWorkItem,
      status: 'in progress'
    }

    const { rerender } = render(
      <WorkItemDetailModal
        item={itemNotDone}
        sprints={[]}
        releases={[]}
        onClose={() => {}}
        onAddProgress={onAddProgressMock}
      />
    )

    const markDoneBtn = screen.getByTestId('mark-done-button')
    // Greyed out check icon when not done
    expect(markDoneBtn).not.toBeDisabled()
    expect(markDoneBtn.className).toContain('text-zinc-500')
    expect(markDoneBtn).toHaveAttribute('title', 'Mark work item as Done')

    // Play button is between Mark done button and Copy work item details button
    const playBtn = screen.getByTestId('copy-agent-prompt-button')
    const copyBtn = screen.getByTestId('copy-work-item-button')
    expect(markDoneBtn.nextElementSibling).toBe(playBtn)
    expect(playBtn.nextElementSibling).toBe(copyBtn)

    // Confirmation banner is initially not shown
    expect(screen.queryByTestId('mark-done-confirm')).not.toBeInTheDocument()

    // Clicking button opens confirmation banner
    fireEvent.click(markDoneBtn)
    expect(screen.getByTestId('mark-done-confirm')).toBeInTheDocument()
    expect(screen.getByText(/Are you sure you want to mark this work item as Done/)).toBeInTheDocument()

    // Clicking Cancel closes confirmation banner without calling onAddProgress
    fireEvent.click(screen.getByTestId('cancel-mark-done-button'))
    expect(screen.queryByTestId('mark-done-confirm')).not.toBeInTheDocument()
    expect(onAddProgressMock).not.toHaveBeenCalled()

    // Clicking button again and confirming logs "Done" entry with status "done"
    fireEvent.click(markDoneBtn)
    expect(screen.getByTestId('mark-done-confirm')).toBeInTheDocument()

    await act(async () => {
      fireEvent.click(screen.getByTestId('confirm-mark-done-button'))
    })

    expect(onAddProgressMock).toHaveBeenCalledWith('DAV-1', {
      summary: 'Done',
       git_proof: '',
      status: 'done'
    })
    expect(screen.queryByTestId('mark-done-confirm')).not.toBeInTheDocument()

    // When item status is updated to 'done'
    const itemDone: WorkItem = {
      ...mockWorkItem,
      status: 'done'
    }
    rerender(
      <WorkItemDetailModal
        item={itemDone}
        sprints={[]}
        releases={[]}
        onClose={() => {}}
        onAddProgress={onAddProgressMock}
      />
    )

    const doneBtn = screen.getByTestId('mark-done-button')
    // Green check icon and disabled when done
    expect(doneBtn).toBeDisabled()
    expect(doneBtn.className).toContain('text-emerald-400')
    expect(doneBtn).toHaveAttribute('title', 'Work item is Done')
  })

  it('opens quick jump modal on shortcut "g", filters by number, and pressing Enter opens item modal', async () => {
    const router = createMemoryRouter(routes, {
      initialEntries: ['/projects/DAV']
    })
    render(<App router={router} />)

    await waitFor(() => {
      expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
    })

    // 1. Pressing 'g' inside an input should NOT open the quick jump modal
    const searchInput = screen.getByPlaceholderText(/Semantic search...|Search items.../i)
    fireEvent.focus(searchInput)
    fireEvent.keyDown(searchInput, { key: 'g', code: 'KeyG' })
    expect(screen.queryByTestId('quick-jump-modal')).not.toBeInTheDocument()

    // 2. Pressing 'g' on window when not in an input opens the quick jump modal
    fireEvent.blur(searchInput)
    fireEvent.keyDown(window, { key: 'g', code: 'KeyG' })

    await waitFor(() => {
      expect(screen.getByTestId('quick-jump-modal')).toBeInTheDocument()
    })

    const jumpInput = screen.getByTestId('quick-jump-input')
    expect(jumpInput).toBeInTheDocument()

    // 3. Type '2' to search for DAV-2
    fireEvent.change(jumpInput, { target: { value: '2' } })

    const resultItems = screen.getAllByTestId(/^quick-jump-item-/)
    expect(resultItems[0]).toHaveAttribute('data-testid', 'quick-jump-item-DAV-2')

    // 4. Press Enter to select the first item (DAV-2)
    fireEvent.keyDown(jumpInput, { key: 'Enter', code: 'Enter' })

    // Quick jump modal closes
    await waitFor(() => {
      expect(screen.queryByTestId('quick-jump-modal')).not.toBeInTheDocument()
    })

    // Work item modal for DAV-2 should now be open
    await waitFor(() => {
      expect(screen.getByTestId('work-item-title')).toHaveTextContent('Frontend Kanban Board')
    })
  })

  it('opens project jump modal on shortcut "t" from a non-project route, lists every project, closes on Escape, and navigates on click', async () => {
    const { router } = await renderWithRouter(['/settings'])

    // 1. 't' on window opens the app-wide project jump modal outside project routes
    fireEvent.keyDown(window, { key: 't', code: 'KeyT' })

    await waitFor(() => {
      expect(screen.getByTestId('project-jump-modal')).toBeInTheDocument()
    })

    // 2. Every project from /api/projects is listed
    expect(screen.getByTestId('project-jump-item-DAV')).toBeInTheDocument()
    expect(screen.getByTestId('project-jump-item-CEMS')).toBeInTheDocument()

    // 3. Escape closes the modal
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => {
      expect(screen.queryByTestId('project-jump-modal')).not.toBeInTheDocument()
    })

    // 4. Reopen and click a project row to navigate
    fireEvent.keyDown(window, { key: 't', code: 'KeyT' })
    await waitFor(() => {
      expect(screen.getByTestId('project-jump-modal')).toBeInTheDocument()
    })

    await act(async () => {
      fireEvent.click(screen.getByTestId('project-jump-item-DAV'))
    })

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects/DAV')
    })
    expect(screen.queryByTestId('project-jump-modal')).not.toBeInTheDocument()
  })

  it('ignores shortcut "t" inside a text input, then opens, filters to another project, and Enter navigates to it', async () => {
    const router = createMemoryRouter(routes, {
      initialEntries: ['/projects/DAV']
    })
    render(<App router={router} />)

    await waitFor(() => {
      expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
    })

    // 1. Pressing 't' inside an input must NOT open the project jump modal
    const searchInput = screen.getByPlaceholderText(/Semantic search...|Search items.../i)
    fireEvent.focus(searchInput)
    fireEvent.keyDown(searchInput, { key: 't', code: 'KeyT' })
    expect(screen.queryByTestId('project-jump-modal')).not.toBeInTheDocument()

    // 2. Pressing 't' on window when not typing opens it
    fireEvent.blur(searchInput)
    fireEvent.keyDown(window, { key: 't', code: 'KeyT' })

    await waitFor(() => {
      expect(screen.getByTestId('project-jump-modal')).toBeInTheDocument()
    })

    // 3. Typing 'cems' filters out the current project
    const jumpInput = screen.getByTestId('project-jump-input')
    fireEvent.change(jumpInput, { target: { value: 'cems' } })

    expect(screen.getByTestId('project-jump-item-CEMS')).toBeInTheDocument()
    expect(screen.queryByTestId('project-jump-item-DAV')).not.toBeInTheDocument()

    // 4. Enter selects the filtered project and closes the modal
    fireEvent.keyDown(jumpInput, { key: 'Enter', code: 'Enter' })

    await waitFor(() => {
      expect(screen.queryByTestId('project-jump-modal')).not.toBeInTheDocument()
    })
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects/CEMS')
    })
  })

  it('does not open the project jump modal on shortcut "t" while a work item detail modal is open', async () => {
    await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByTestId('work-item-DAV-1'))

    await waitFor(() => {
      expect(screen.getByTestId('work-item-detail-modal')).toBeInTheDocument()
    })

    // Body scroll is locked / sub-modal route is active, so 't' is a no-op
    fireEvent.keyDown(window, { key: 't', code: 'KeyT' })

    expect(screen.queryByTestId('project-jump-modal')).not.toBeInTheDocument()
  })

  it('opens the work item create modal on shortcut "c" (and "C") and closes it with Escape', async () => {
    await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
    })

    // 1. Lowercase 'c' opens the create form of the active list view
    fireEvent.keyDown(window, { key: 'c', code: 'KeyC' })

    await waitFor(() => {
      expect(screen.getByTestId('create-work-item-form')).toBeInTheDocument()
    })
    expect(screen.getByTestId('create-work-item-title-input')).toBeInTheDocument()

    // 2. Escape closes it and returns to the normal view
    fireEvent.keyDown(window, { key: 'Escape' })

    await waitFor(() => {
      expect(screen.queryByTestId('create-work-item-form')).not.toBeInTheDocument()
    })

    // 3. Uppercase 'C' works too
    fireEvent.keyDown(window, { key: 'C', code: 'KeyC' })

    await waitFor(() => {
      expect(screen.getByTestId('create-work-item-form')).toBeInTheDocument()
    })
  })

  it('does not open the work item create modal on shortcut "c" while typing in the search input', async () => {
    await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
    })

    const searchInput = screen.getByPlaceholderText(/Semantic search...|Search items.../i)
    fireEvent.focus(searchInput)
    fireEvent.keyDown(searchInput, { key: 'c', code: 'KeyC' })

    expect(screen.queryByTestId('create-work-item-form')).not.toBeInTheDocument()
  })

  it('does not open the create modal on shortcut "c" while a work item detail modal is open', async () => {
    await renderWithRouter(['/projects/DAV/items/DAV-1'])

    await waitFor(() => {
      expect(screen.getByTestId('work-item-detail-modal')).toBeInTheDocument()
    })

    fireEvent.keyDown(window, { key: 'c', code: 'KeyC' })

    expect(screen.queryByTestId('create-work-item-form')).not.toBeInTheDocument()
  })

  it('does not open the create modal on shortcut "c" while the quick jump modal is open', async () => {
    await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
    })

    fireEvent.keyDown(window, { key: 'g', code: 'KeyG' })

    await waitFor(() => {
      expect(screen.getByTestId('quick-jump-modal')).toBeInTheDocument()
    })

    fireEvent.keyDown(window, { key: 'c', code: 'KeyC' })

    expect(screen.getByTestId('quick-jump-modal')).toBeInTheDocument()
    expect(screen.queryByTestId('create-work-item-form')).not.toBeInTheDocument()
  })

  it('opens the incident create modal on shortcut "c" when the incidents view is active', async () => {
    await renderWithRouter(['/projects/DAV?view=incidents'])

    await waitFor(() => {
      expect(screen.getByTestId('incident-list-view')).toBeInTheDocument()
    })

    fireEvent.keyDown(window, { key: 'c', code: 'KeyC' })

    await waitFor(() => {
      expect(screen.getByTestId('create-incident-form')).toBeInTheDocument()
    })
  })

  it('opens the user support create modal on shortcut "c" when the user-support view is active', async () => {
    await renderWithRouter(['/projects/DAV?view=user-support'])

    await waitFor(() => {
      expect(screen.getByTestId('user-support-list-view')).toBeInTheDocument()
    })

    fireEvent.keyDown(window, { key: 'c', code: 'KeyC' })

    await waitFor(() => {
      expect(screen.getByTestId('create-user-support-form')).toBeInTheDocument()
    })
  })

  it('opens the monitoring log create modal on shortcut "c" when the monitoring-logs view is active', async () => {
    await renderWithRouter(['/projects/DAV?view=monitoring-logs'])

    await waitFor(() => {
      expect(screen.getByTestId('monitoring-log-list-view')).toBeInTheDocument()
    })

    fireEvent.keyDown(window, { key: 'c', code: 'KeyC' })

    await waitFor(() => {
      expect(screen.getByTestId('create-monitoring-log-form')).toBeInTheDocument()
    })
  })

  it('opens a work item create modal on shortcut "c" in the board view with the first column as default status', async () => {
    await renderWithRouter(['/projects/DAV?view=board'])

    await waitFor(() => {
      expect(screen.getByTestId('kanban-board-section')).toBeInTheDocument()
    })

    // 1. A per-column "+" opens the form with THAT column's status preselected (not the first one)
    const inProgressColumn = screen.getByTestId('kanban-column-in-progress')
    await act(async () => {
      fireEvent.click(within(inProgressColumn).getByTitle('Add item to In Progress'))
    })

    await waitFor(() => {
      expect(screen.getByTestId('create-work-item-form')).toBeInTheDocument()
    })

    // Combobox order in the create form: [0] Status, [1] Priority, [2] Sprint, [3] Release
    const columnForm = screen.getByTestId('create-work-item-form')
    expect(within(columnForm).getAllByRole('combobox')[0]).toHaveValue('in progress')

    // 2. Cancel it, leaving the form's remembered status on the non-first column
    await act(async () => {
      fireEvent.click(within(columnForm).getByRole('button', { name: 'Cancel' }))
    })
    await waitFor(() => {
      expect(screen.queryByTestId('create-work-item-form')).not.toBeInTheDocument()
    })

    // 3. The 'c' shortcut always targets the FIRST status column, so the leftover
    //    "in progress" selection must be reset (KanbanBoard's isCreateOpen reset effect)
    fireEvent.keyDown(window, { key: 'c', code: 'KeyC' })

    await waitFor(() => {
      expect(screen.getByTestId('create-work-item-form')).toBeInTheDocument()
    })

    const form = screen.getByTestId('create-work-item-form')
    expect(screen.getByTestId('create-work-item-title-input')).toBeInTheDocument()
    expect(within(form).getAllByRole('combobox')[0]).toHaveValue('todo')
  })

  it('updates document.title to "${item.key} | Davai" when navigating into work item modal and restores it on close', async () => {
    document.title = 'Davai - Work Management'
    await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
    })

    // Click work item DAV-1 card
    fireEvent.click(screen.getByTestId('work-item-DAV-1'))

    await waitFor(() => {
      expect(screen.getByTestId('work-item-detail-modal')).toBeInTheDocument()
    })

    expect(document.title).toBe('DAV-1 | Davai')

    // Close modal
    const closeBtn = screen.getByRole('button', { name: /Close/i })
    await act(async () => {
      fireEvent.click(closeBtn)
    })

    await waitFor(() => {
      expect(screen.queryByTestId('work-item-detail-modal')).not.toBeInTheDocument()
    })

    expect(document.title).toBe('Davai - Work Management')
  })

  it('updates document.title in WorkItemDetailModal component and restores previous title on unmount', () => {
    document.title = 'Davai - Work Management'
    const { unmount, rerender } = render(
      <WorkItemDetailModal
        item={mockWorkItem}
        sprints={[]}
        releases={[]}
        onClose={vi.fn()}
      />
    )

    expect(document.title).toBe('DAV-1 | Davai')

    const mockItem2 = { ...mockWorkItem, id: 2, key: 'CEMS-55', title: 'CEMS Work Item' }
    rerender(
      <WorkItemDetailModal
        item={mockItem2}
        sprints={[]}
        releases={[]}
        onClose={vi.fn()}
      />
    )

    expect(document.title).toBe('CEMS-55 | Davai')

    unmount()
    expect(document.title).toBe('Davai - Work Management')
  })

  it('renders 4 entries in Views box (List View, Board View, Incidents, Monitoring Logs), filters out "No longer relevant" incidents by default, and navigates between Incident and Monitoring Log modals', async () => {
    await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    // 1. Verify all 4 entries exist in the Views sidebar box
    expect(screen.getByTestId('view-option-list')).toHaveTextContent('List View')
    expect(screen.getByTestId('view-option-board')).toHaveTextContent('Board View')
    expect(screen.getByTestId('view-option-incidents')).toHaveTextContent('Incidents')
    expect(screen.getByTestId('view-option-monitoring-logs')).toHaveTextContent('Monitoring Logs')

    // 2. Switch to Incidents view
    fireEvent.click(screen.getByTestId('view-option-incidents'))

    await waitFor(() => {
      expect(screen.getByTestId('incident-list-view')).toBeInTheDocument()
    })

    // No sprints or releases sections in Incidents view
    expect(screen.queryByTestId('sprint-list-section')).not.toBeInTheDocument()
    expect(screen.queryByTestId('release-list-section')).not.toBeInTheDocument()

    // DAV-INC-1 (ongoing) is visible, while DAV-INC-2 (no longer relevant) is hidden by default
    expect(screen.getByTestId('incident-item-DAV-INC-1')).toBeInTheDocument()
    expect(screen.queryByTestId('incident-item-DAV-INC-2')).not.toBeInTheDocument()

    // Open status filter dropdown and verify "no longer relevant" is unchecked by default
    fireEvent.click(screen.getByTestId('status-filter-dropdown-button'))
    const dropdown = screen.getByTestId('status-filter-dropdown-menu')
    expect(dropdown).toBeInTheDocument()
    const nlrCheckbox = screen.getByTestId('status-checkbox-no-longer-relevant') as HTMLInputElement
    expect(nlrCheckbox.checked).toBe(false)

    // Enable "no longer relevant" and verify DAV-INC-2 appears
    fireEvent.click(nlrCheckbox)
    expect(screen.getByTestId('incident-item-DAV-INC-2')).toBeInTheDocument()

    // Click "Hide Irrelevant" (hide excluded) button and verify DAV-INC-2 is hidden again
    fireEvent.click(screen.getByTestId('status-filter-hide-done'))
    expect(screen.queryByTestId('incident-item-DAV-INC-2')).not.toBeInTheDocument()

    // 3. Click DAV-INC-1 to open IncidentDetailModal
    fireEvent.click(screen.getByTestId('incident-item-DAV-INC-1'))
    await waitFor(() => {
      expect(screen.getByTestId('incident-detail-modal')).toBeInTheDocument()
    })

    expect(screen.getByTestId('incident-title')).toHaveTextContent('Redis Cluster Failover')
    expect(screen.getByTestId('incident-work-items-list')).toBeInTheDocument()
    expect(screen.getByTestId('incident-work-item-DAV-1')).toBeInTheDocument()
    expect(screen.getByTestId('incident-monitoring-logs-list')).toBeInTheDocument()
    expect(screen.getByTestId('incident-monitoring-log-DAV-LOG-1')).toBeInTheDocument()

    // 4. Click linked monitoring log DAV-LOG-1 inside IncidentDetailModal to open MonitoringLogDetailModal
    fireEvent.click(screen.getByTestId('incident-monitoring-log-DAV-LOG-1'))
    await waitFor(() => {
      expect(screen.getByTestId('monitoring-log-detail-modal')).toBeInTheDocument()
    })
    expect(screen.getByTestId('monitoring-log-agent-id')).toHaveTextContent('redis-watchdog')
    expect(screen.getByTestId('monitoring-log-description')).toHaveTextContent(
      'ERROR: Redis sentinel failover triggered on primary-01'
    )
    expect(screen.getByTestId('monitoring-log-jira-link')).toHaveAttribute(
      'href',
      'https://jira.example.com/browse/OPS-100'
    )

    // Close modal and switch to Monitoring Logs view
    fireEvent.click(screen.getByRole('button', { name: /Close/i }))
    await waitFor(() => {
      expect(screen.queryByTestId('monitoring-log-detail-modal')).not.toBeInTheDocument()
    })

    fireEvent.click(screen.getByTestId('view-option-monitoring-logs'))
    await waitFor(() => {
      expect(screen.getByTestId('monitoring-log-list-view')).toBeInTheDocument()
    })
    expect(screen.getByTestId('monitoring-log-item-DAV-LOG-1')).toBeInTheDocument()
  })

  it('marks sprints and releases as Done with done_at date, removes them from project view, and opens All Sprints / All Releases modals sorted with null done_at on top', async () => {
    const origFetch = globalThis.fetch
    let sprintsData = [
      {
        id: 1,
        project_key: 'DAV',
        release_id: 1,
        name: 'Sprint 1 - Active',
        description: 'Currently active sprint',
        status: 'in progress',
        done_at: null as string | null,
        start_date: '2026-09-20T00:00:00Z',
        end_date: '2026-10-04T00:00:00Z',
        created_at: '2026-09-20T00:00:00Z',
      },
      {
        id: 2,
        project_key: 'DAV',
        release_id: 1,
        name: 'Sprint 0 - Old Done',
        description: 'Older completed sprint',
        status: 'done',
        done_at: '2026-09-10T10:00:00Z',
        start_date: '2026-09-01T00:00:00Z',
        end_date: '2026-09-10T00:00:00Z',
        created_at: '2026-09-01T00:00:00Z',
      },
      {
        id: 3,
        project_key: 'DAV',
        release_id: 1,
        name: 'Sprint 0.5 - Recent Done',
        description: 'More recently completed sprint',
        status: 'done',
        done_at: '2026-09-18T10:00:00Z',
        start_date: '2026-09-11T00:00:00Z',
        end_date: '2026-09-18T00:00:00Z',
        created_at: '2026-09-11T00:00:00Z',
      },
    ]

    let releasesData = [
      {
        id: 1,
        project_key: 'DAV',
        name: 'v0.2.0 - Planned',
        description: 'Upcoming release',
        status: 'planned',
        done_at: null as string | null,
        start_date: '2026-10-01T00:00:00Z',
        end_date: '2026-10-15T00:00:00Z',
        created_at: '2026-10-01T00:00:00Z',
      },
      {
        id: 2,
        project_key: 'DAV',
        name: 'v0.1.0 - Done',
        description: 'Initial shipped release',
        status: 'done',
        done_at: '2026-09-15T12:00:00Z',
        start_date: '2026-09-01T00:00:00Z',
        end_date: '2026-09-15T00:00:00Z',
        created_at: '2026-09-01T00:00:00Z',
      },
    ]

    globalThis.fetch = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      const urlStr = url.toString()
      const method = init?.method?.toUpperCase() || 'GET'
      if (method === 'GET' && urlStr.includes('/api/projects/DAV/sprints')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(sprintsData),
        } as Response)
      }
      if (method === 'GET' && urlStr.includes('/api/projects/DAV/releases')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(releasesData),
        } as Response)
      }
      if (method === 'PATCH' && urlStr.includes('/api/projects/DAV/sprints/1')) {
        const body = init?.body ? JSON.parse(init.body as string) : {}
        sprintsData[0] = {
          ...sprintsData[0],
          status: body.status || sprintsData[0].status,
          done_at: body.status === 'done' ? '2026-10-04T18:00:00Z' : null,
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(sprintsData[0]),
        } as Response)
      }
      if (method === 'PATCH' && urlStr.includes('/api/projects/DAV/releases/1')) {
        const body = init?.body ? JSON.parse(init.body as string) : {}
        releasesData[0] = {
          ...releasesData[0],
          status: body.status || releasesData[0].status,
          done_at: body.status === 'done' ? '2026-10-04T19:00:00Z' : null,
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(releasesData[0]),
        } as Response)
      }
      return origFetch(url, init)
    })

    const { router } = await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    // Done sprints (2, 3) and done releases (2) are NOT shown on the project view page
    expect(screen.getByTestId('sprint-card-1')).toBeInTheDocument()
    expect(screen.queryByTestId('sprint-card-2')).not.toBeInTheDocument()
    expect(screen.queryByTestId('sprint-card-3')).not.toBeInTheDocument()
    expect(screen.getByTestId('release-card-1')).toBeInTheDocument()
    expect(screen.queryByTestId('release-card-2')).not.toBeInTheDocument()

    // Click Sprints header to open All Sprints modal
    fireEvent.click(screen.getByTestId('open-all-sprints-modal'))
    const allSprintsList = await screen.findByTestId('all-sprints-list')
    const sprintItems = within(allSprintsList).getAllByTestId(/^all-sprint-item-/)
    // Sorted: id 1 (done_at: null) on top, then id 3 (done_at: Sep 18), then id 2 (done_at: Sep 10)
    expect(sprintItems.map(el => el.getAttribute('data-testid'))).toEqual([
      'all-sprint-item-1',
      'all-sprint-item-3',
      'all-sprint-item-2',
    ])

    // Clicking an entry in All Sprints modal opens SprintDetailModal
    await act(async () => {
      fireEvent.click(screen.getByTestId('all-sprint-item-1'))
    })
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects/DAV/sprints/1')
      expect(screen.getByTestId('sprint-status-display')).toHaveTextContent('In Progress')
    })

    // Mark Sprint 1 as Done via Mark as Done button
    await act(async () => {
      fireEvent.click(screen.getByTestId('mark-sprint-done-button'))
    })
    await waitFor(() => {
      expect(screen.getByTestId('sprint-status-display')).toHaveTextContent('Done')
      expect(screen.getByTestId('sprint-done-at')).toBeInTheDocument()
    })

    // Close SprintDetailModal -> Sprint 1 is now removed from the project view page!
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Close/i }))
    })
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects/DAV')
      expect(screen.queryByTestId('sprint-card-1')).not.toBeInTheDocument()
    })

    // Click Releases header to open All Releases modal
    fireEvent.click(screen.getByTestId('open-all-releases-modal'))
    const allReleasesList = await screen.findByTestId('all-releases-list')
    const releaseItems = within(allReleasesList).getAllByTestId(/^all-release-item-/)
    // Sorted: id 1 (done_at: null) on top, then id 2 (done_at: Sep 15)
    expect(releaseItems.map(el => el.getAttribute('data-testid'))).toEqual([
      'all-release-item-1',
      'all-release-item-2',
    ])

    // Click Release 1 in All Releases modal -> opens ReleaseDetailModal
    await act(async () => {
      fireEvent.click(screen.getByTestId('all-release-item-1'))
    })
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects/DAV/releases/1')
      expect(screen.getByTestId('release-status-display')).toHaveTextContent('Planned')
    })

    // Mark Release 1 as Done via Mark as Done button
    await act(async () => {
      fireEvent.click(screen.getByTestId('mark-release-done-button'))
    })
    await waitFor(() => {
      expect(screen.getByTestId('release-status-display')).toHaveTextContent('Done')
      expect(screen.getByTestId('release-done-at')).toBeInTheDocument()
    })

    // Close ReleaseDetailModal -> Release 1 is now removed from the project view page!
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Close/i }))
    })
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects/DAV')
      expect(screen.queryByTestId('release-card-1')).not.toBeInTheDocument()
    })
  })

  it('places User Support 3rd in sidebar views, isolates XXXX-SUP-NN tickets from list/board views, and omits Sprints and Releases in User Support view and detail modal', async () => {
    const origFetch = globalThis.fetch
    let supportTickets = [
      {
        id: 501,
        key: 'DAV-SUP-1',
        is_support: true,
        parent_key: null,
        title: 'User cannot download GRIB2 forecast',
        description: '403 error on CDS download endpoint',
        status: 'todo',
        priority: 'HIGH',
        project_key: 'DAV',
        active_assignee: 'dimitar',
        created_by: 'dimitar',
        updated_by: null,
        assigned: ['dimitar'],
        watching: [],
        source: 'support-portal',
        start_date: null,
        target_date: null,
        sprint_id: null,
        release_id: null,
        created: '2026-10-05T09:00:00Z',
        updated: '2026-10-05T09:00:00Z',
        context: null,
        progress: [],
        subtasks: [],
      },
    ]

    globalThis.fetch = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      const urlStr = url.toString()
      const method = init?.method?.toUpperCase() || 'GET'
      if (method === 'GET' && urlStr.includes('/api/projects/DAV/user-support')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(supportTickets),
        } as Response)
      }
      if (method === 'POST' && urlStr.includes('/api/projects/DAV/user-support')) {
        const body = init?.body ? JSON.parse(init.body as string) : {}
        const created = {
          id: 502,
          key: 'DAV-SUP-2',
          is_support: true,
          parent_key: body.parent_key || null,
          title: body.title,
          description: body.description || '',
          status: body.status || 'todo',
          priority: body.priority || 'MEDIUM',
          project_key: 'DAV',
          active_assignee: 'dimitar',
          created_by: 'dimitar',
          updated_by: null,
          assigned: ['dimitar'],
          watching: [],
          source: '',
          start_date: null,
          target_date: null,
          sprint_id: null,
          release_id: null,
          created: '2026-10-05T10:00:00Z',
          updated: '2026-10-05T10:00:00Z',
          context: null,
          progress: [],
          subtasks: [],
        }
        supportTickets = [created, ...supportTickets]
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(created),
        } as Response)
      }
      if (method === 'GET' && urlStr.includes('/api/work-items/DAV-SUP-1')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(supportTickets[supportTickets.length - 1]),
        } as Response)
      }
      return origFetch(url, init)
    })

    const { router } = await renderWithRouter(['/projects/DAV'])

    await waitFor(() => {
      expect(screen.getByTestId('project-detail-view')).toBeInTheDocument()
    })

    // 1. Verify sidebar view order: List View, Board View, User Support (3rd), Incidents, Monitoring Logs
    const sidebar = screen.getByTestId('project-sidebar-menu')
    const viewButtons = within(sidebar).getAllByTestId(/^view-option-/)
    expect(viewButtons.map(b => b.getAttribute('data-testid'))).toEqual([
      'view-option-list',
      'view-option-board',
      'view-option-user-support',
      'view-option-incidents',
      'view-option-monitoring-logs',
    ])
    expect(screen.getByTestId('view-option-user-support')).toHaveTextContent('User Support')

    // 2. In List View: regular work item (DAV-1) is shown, User Support ticket (DAV-SUP-1) is NOT shown
    expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
    expect(screen.queryByTestId('user-support-item-DAV-SUP-1')).not.toBeInTheDocument()
    expect(screen.queryByText('User cannot download GRIB2 forecast')).not.toBeInTheDocument()

    // 3. In Board View: regular work item (DAV-1) is shown, User Support ticket (DAV-SUP-1) is NOT shown
    await act(async () => {
      fireEvent.click(screen.getByTestId('view-option-board'))
    })
    expect(screen.queryByText('User cannot download GRIB2 forecast')).not.toBeInTheDocument()

    // 4. Switch to User Support view: DAV-SUP-1 is shown, DAV-1 is NOT shown, and Sprints/Releases sections are absent
    await act(async () => {
      fireEvent.click(screen.getByTestId('view-option-user-support'))
    })
    await waitFor(() => {
      expect(screen.getByTestId('user-support-list-view')).toBeInTheDocument()
    })
    expect(screen.getByTestId('user-support-item-DAV-SUP-1')).toBeInTheDocument()
    expect(screen.getByText('User cannot download GRIB2 forecast')).toBeInTheDocument()
    expect(screen.queryByTestId('work-item-DAV-1')).not.toBeInTheDocument()
    expect(screen.queryByTestId('open-all-sprints-modal')).not.toBeInTheDocument()
    expect(screen.queryByTestId('open-all-releases-modal')).not.toBeInTheDocument()

    // 5. Click DAV-SUP-1 to open detail modal -> Sprint and Release selectors are omitted!
    await act(async () => {
      fireEvent.click(screen.getByTestId('user-support-item-DAV-SUP-1'))
    })
    await waitFor(() => {
      expect(screen.getByTestId('work-item-detail-modal')).toBeInTheDocument()
    })
    expect(screen.queryByTestId('work-item-sprint-select')).not.toBeInTheDocument()
    expect(screen.queryByTestId('work-item-release-select')).not.toBeInTheDocument()

    // Close detail modal
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Close/i }))
    })
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects/DAV')
    })

    // 6. Create a new User Support ticket (DAV-SUP-2)
    await act(async () => {
      fireEvent.click(screen.getByTestId('create-user-support-button'))
    })
    fireEvent.change(screen.getByTestId('user-support-title-input'), {
      target: { value: 'Help with MARS retrieval script' },
    })
    await act(async () => {
      fireEvent.click(screen.getByTestId('submit-user-support-button'))
    })
    await waitFor(() => {
      expect(screen.getByTestId('user-support-item-DAV-SUP-2')).toBeInTheDocument()
      expect(screen.getByText('Help with MARS retrieval script')).toBeInTheDocument()
    })
  })

  it('sorts sprint and release work items by status and shows subtasks only on request', async () => {
    const unorderedItems: WorkItem[] = [
      { ...mockWorkItem, id: 10, key: 'DAV-10', title: 'Cancelled Item', status: 'cancelled', sprint_id: 1, release_id: 1, deployment_steps: 'Cancelled change steps' },
      { ...mockWorkItem, id: 11, key: 'DAV-11', title: 'Done Item', status: 'done', sprint_id: 1, release_id: 1 },
      { ...mockWorkItem, id: 12, key: 'DAV-12', title: 'Review Item', status: 'review', sprint_id: 1, release_id: 1 },
      { ...mockWorkItem, id: 13, key: 'DAV-13', title: 'Blocked Item', status: 'blocked', sprint_id: 1, release_id: 1 },
      { ...mockWorkItem, id: 14, key: 'DAV-14', title: 'In Progress Item', status: 'in progress', sprint_id: 1, release_id: 1 },
      { ...mockWorkItem, id: 15, key: 'DAV-15', title: 'Planned Item', status: 'planned', sprint_id: 1, release_id: 1 },
      { ...mockWorkItem, id: 16, key: 'DAV-16', title: 'Todo Item', status: 'todo', sprint_id: 1, release_id: 1 },
      { ...mockWorkItem, id: 20, key: 'DAV-20', title: 'Included Subtask', parent_key: 'DAV-16', sprint_id: 1, release_id: 1, deployment_steps: 'Apply the subtask migration.' },
      { ...mockWorkItem, id: 21, key: 'DAV-21', title: 'Sprint-only Item', sprint_id: 1, release_id: null },
      { ...mockWorkItem, id: 22, key: 'DAV-22', title: 'Other Release Item', sprint_id: 1, release_id: 2 },
    ]

    const origFetch = globalThis.fetch
    globalThis.fetch = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      const urlStr = url.toString()
      if (urlStr.includes('/api/work-items?project_key=DAV')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(unorderedItems),
        } as Response)
      }
      return origFetch(url, init)
    })

    // 1. Check Sprint detail modal sorting
    const { router } = await renderWithRouter(['/projects/DAV/sprints/1'])
    await waitFor(() => {
      expect(screen.getByTestId('sprint-detail-modal')).toBeInTheDocument()
    })

    const sprintModal = screen.getByTestId('sprint-detail-modal')
    const sprintKeys = within(sprintModal)
      .getAllByText(/^DAV-1\d$/)
      .map(el => el.textContent)
    expect(sprintKeys).toEqual([
      'DAV-16', // todo
      'DAV-15', // planned
      'DAV-14', // in progress
      'DAV-13', // blocked
      'DAV-12', // review
      'DAV-11', // done
      'DAV-10', // cancelled
    ])
    expect(within(sprintModal).queryByText('Included Subtask')).not.toBeInTheDocument()
    fireEvent.click(within(sprintModal).getByRole('checkbox', { name: 'Show subtasks' }))
    expect(within(sprintModal).getByText('Included Subtask')).toBeInTheDocument()

    // 2. Check Release detail modal sorting
    await act(async () => {
      router.navigate('/projects/DAV/releases/1')
    })
    await waitFor(() => {
      expect(screen.getByTestId('release-detail-modal')).toBeInTheDocument()
    })

    const releaseModal = screen.getByTestId('release-detail-modal')
    const releaseKeys = within(releaseModal)
      .getAllByText(/^DAV-1\d$/)
      .map(el => el.textContent)
    expect(releaseKeys).toEqual([
      'DAV-16', // todo
      'DAV-15', // planned
      'DAV-14', // in progress
      'DAV-13', // blocked
      'DAV-12', // review
      'DAV-11', // done
      'DAV-10', // cancelled
    ])
    expect(within(releaseModal).queryByText('Included Subtask')).not.toBeInTheDocument()
    expect(within(releaseModal).getByText('Sprint-only Item')).toBeInTheDocument()
    expect(within(releaseModal).queryByText('Other Release Item')).not.toBeInTheDocument()
    const draft = within(releaseModal).getByRole<HTMLTextAreaElement>('textbox', { name: 'Release deployment draft' }).value
    expect(draft).toContain('DAV-20 — Included Subtask')
    expect(draft).toContain('Apply the subtask migration.')
    expect(draft).toContain('DAV-21 — Sprint-only Item')
    expect(draft).toContain('No production deployment steps recorded.')
    expect(draft).toContain('DAV-10 — Cancelled Item (Cancelled)\nCancelled. Exclude from deployment.')
    expect(draft).not.toContain('Cancelled change steps')
    expect(draft).not.toContain('DAV-22')
    fireEvent.click(within(releaseModal).getByRole('checkbox', { name: 'Show subtasks' }))
    expect(within(releaseModal).getByText('Included Subtask')).toBeInTheDocument()
  })

  it('saves production deployment steps and copies them from the release draft', async () => {
    const steps = '1. Apply the database migration.\n2. Verify the application health check.'
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    const { router } = await renderWithRouter(['/projects/DAV/items/DAV-1'])

    fireEvent.click(await screen.findByRole('button', { name: 'Edit deployment steps' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Production deployment steps' }), {
      target: { value: steps }
    })
    fireEvent.click(screen.getByTestId('save-work-item-button'))
    await screen.findByText(/1\. Apply the database migration/)

    await act(async () => {
      await router.navigate('/projects/DAV/releases/1')
    })
    const draft = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Release deployment draft' }).value
    expect(draft).toContain(steps)
    fireEvent.click(screen.getByRole('button', { name: 'Copy deployment draft' }))
    expect(await screen.findByText('Deployment draft copied.')).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledWith(draft)
  })

  it('excludes sprints and releases marked as "done" from WorkItemDetailModal dropdowns', () => {
    render(
      <WorkItemDetailModal
        item={mockWorkItem}
        sprints={[
          { id: 1, project_key: 'DAV', name: 'Active Sprint', description: '', status: 'in progress', release_id: null, start_date: null, end_date: null, done_at: null, created_at: '2026-10-01T00:00:00Z' },
          { id: 2, project_key: 'DAV', name: 'Completed Sprint', description: '', status: 'done', release_id: null, start_date: null, end_date: null, done_at: '2026-10-01T00:00:00Z', created_at: '2026-10-01T00:00:00Z' }
        ]}
        releases={[
          { id: 1, project_key: 'DAV', name: 'Planned Release', description: '', status: 'planned', start_date: null, end_date: null, done_at: null, created_at: '2026-10-01T00:00:00Z' },
          { id: 2, project_key: 'DAV', name: 'Done Release', description: '', status: 'done', start_date: null, end_date: null, done_at: '2026-10-01T00:00:00Z', created_at: '2026-10-01T00:00:00Z' }
        ]}
        onClose={vi.fn()}
        onUpdateDetails={vi.fn()}
      />
    )

    const sprintSelect = screen.getByTestId('work-item-sprint-select')
    const sprintOptions = within(sprintSelect).getAllByRole('option').map(o => o.textContent)
    expect(sprintOptions).toEqual(['No Sprint', 'Active Sprint'])

    const releaseSelect = screen.getByTestId('work-item-release-select')
    const releaseOptions = within(releaseSelect).getAllByRole('option').map(o => o.textContent)
    expect(releaseOptions).toEqual(['No Release', 'Planned Release'])
  })

  describe('create-form draft persistence (DAV-87)', () => {
    const WORK_ITEM_DRAFT_KEY = 'davai_draft_work_item_DAV'

    const openWorkItemForm = async () => {
      await renderWithRouter(['/projects/DAV'])
      await waitFor(() => {
        expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
      })
      await act(async () => {
        fireEvent.click(screen.getByTestId('create-work-item-button'))
      })
      return screen.getByTestId('create-work-item-form')
    }

    it('stores the work item draft in localStorage while typing', async () => {
      await openWorkItemForm()

      fireEvent.change(screen.getByTestId('create-work-item-title-input'), {
        target: { value: 'Half-typed title' }
      })
      fireEvent.change(screen.getByPlaceholderText('Detailed description or requirements...'), {
        target: { value: 'Half-typed description' }
      })

      expect(JSON.parse(localStorage.getItem(WORK_ITEM_DRAFT_KEY) as string)).toMatchObject({
        title: 'Half-typed title',
        description: 'Half-typed description',
        priority: 'MEDIUM'
      })
    })

    it('keeps the draft on an accidental close (Escape) and restores it on reopen', async () => {
      await openWorkItemForm()

      fireEvent.change(screen.getByTestId('create-work-item-title-input'), {
        target: { value: 'Escaped title' }
      })
      fireEvent.change(screen.getByPlaceholderText('Detailed description or requirements...'), {
        target: { value: 'Escaped description' }
      })

      fireEvent.keyDown(window, { key: 'Escape' })
      await waitFor(() => {
        expect(screen.queryByTestId('create-work-item-form')).not.toBeInTheDocument()
      })
      expect(localStorage.getItem(WORK_ITEM_DRAFT_KEY)).toContain('Escaped title')

      fireEvent.keyDown(window, { key: 'c', code: 'KeyC' })
      await waitFor(() => {
        expect(screen.getByTestId('create-work-item-title-input')).toHaveValue('Escaped title')
      })
      expect(screen.getByDisplayValue('Escaped description')).toBeInTheDocument()
    })

    it('restores a stored draft on a fresh mount (page reopened)', async () => {
      localStorage.setItem(
        WORK_ITEM_DRAFT_KEY,
        JSON.stringify({ title: 'Persisted title', description: 'Persisted description', priority: 'HIGH' })
      )

      await renderWithRouter(['/projects/DAV'])
      await waitFor(() => {
        expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
      })

      fireEvent.keyDown(window, { key: 'c', code: 'KeyC' })
      await waitFor(() => {
        expect(screen.getByTestId('create-work-item-title-input')).toHaveValue('Persisted title')
      })
      expect(screen.getByDisplayValue('Persisted description')).toBeInTheDocument()
      // Combobox order: [0] Status, [1] Priority, [2] Sprint, [3] Release
      const form = screen.getByTestId('create-work-item-form')
      expect(within(form).getAllByRole('combobox')[1]).toHaveValue('HIGH')
    })

    it('Cancel clears the draft and empties the form', async () => {
      const form = await openWorkItemForm()

      fireEvent.change(screen.getByTestId('create-work-item-title-input'), {
        target: { value: 'Cancelled title' }
      })
      expect(localStorage.getItem(WORK_ITEM_DRAFT_KEY)).not.toBeNull()

      await act(async () => {
        fireEvent.click(within(form).getByRole('button', { name: 'Cancel' }))
      })
      await waitFor(() => {
        expect(screen.queryByTestId('create-work-item-form')).not.toBeInTheDocument()
      })
      expect(localStorage.getItem(WORK_ITEM_DRAFT_KEY)).toBeNull()

      fireEvent.keyDown(window, { key: 'c', code: 'KeyC' })
      await waitFor(() => {
        expect(screen.getByTestId('create-work-item-title-input')).toHaveValue('')
      })
    })

    it('Clear empties the form and removes the draft while the modal stays open', async () => {
      await openWorkItemForm()

      fireEvent.change(screen.getByTestId('create-work-item-title-input'), {
        target: { value: 'Clear me' }
      })
      fireEvent.change(screen.getByPlaceholderText('Detailed description or requirements...'), {
        target: { value: 'Clear me too' }
      })

      const clearButton = screen.getByTestId('clear-work-item-draft')
      expect(clearButton).toBeEnabled()
      expect(clearButton).toHaveAttribute('title', 'Clear draft')
      expect(clearButton).toHaveAttribute('aria-label', 'Clear draft')

      await act(async () => {
        fireEvent.click(clearButton)
      })

      expect(screen.getByTestId('create-work-item-form')).toBeInTheDocument()
      expect(screen.getByTestId('create-work-item-title-input')).toHaveValue('')
      expect(screen.getByPlaceholderText('Detailed description or requirements...')).toHaveValue('')
      expect(localStorage.getItem(WORK_ITEM_DRAFT_KEY)).toBeNull()
      expect(screen.getByTestId('clear-work-item-draft')).toBeDisabled()
    })

    it('a successful create removes the draft', async () => {
      const form = await openWorkItemForm()

      fireEvent.change(screen.getByTestId('create-work-item-title-input'), {
        target: { value: 'Created from draft' }
      })
      expect(localStorage.getItem(WORK_ITEM_DRAFT_KEY)).not.toBeNull()

      await act(async () => {
        fireEvent.click(within(form).getByRole('button', { name: 'Create Item' }))
      })

      await waitFor(() => {
        expect(screen.queryByTestId('create-work-item-form')).not.toBeInTheDocument()
      })
      expect(localStorage.getItem(WORK_ITEM_DRAFT_KEY)).toBeNull()
    })

    it('ignores and cleans up a corrupt stored draft', async () => {
      localStorage.setItem(WORK_ITEM_DRAFT_KEY, '{this is not json')

      await renderWithRouter(['/projects/DAV'])
      await waitFor(() => {
        expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
      })

      fireEvent.keyDown(window, { key: 'c', code: 'KeyC' })
      await waitFor(() => {
        expect(screen.getByTestId('create-work-item-form')).toBeInTheDocument()
      })
      expect(screen.getByTestId('create-work-item-title-input')).toHaveValue('')
      expect(localStorage.getItem(WORK_ITEM_DRAFT_KEY)).toBeNull()
    })

    it('preserves a stored field that could not be restored instead of overwriting it', async () => {
      // "not-a-status" is not an available project status, so it cannot be
      // applied to the select — but it must not be silently deleted either.
      localStorage.setItem(
        WORK_ITEM_DRAFT_KEY,
        JSON.stringify({ title: 'Keep my status', status: 'not-a-status' })
      )

      await renderWithRouter(['/projects/DAV'])
      await waitFor(() => {
        expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
      })
      fireEvent.keyDown(window, { key: 'c', code: 'KeyC' })
      await waitFor(() => {
        expect(screen.getByTestId('create-work-item-title-input')).toHaveValue('Keep my status')
      })
      // The unsupported status falls back to the project default in the form...
      const form = screen.getByTestId('create-work-item-form')
      expect(within(form).getAllByRole('combobox')[0]).toHaveValue('todo')

      // ...and is kept in storage while the user edits another field.
      fireEvent.change(screen.getByPlaceholderText('Detailed description or requirements...'), {
        target: { value: 'edited description' }
      })
      expect(JSON.parse(localStorage.getItem(WORK_ITEM_DRAFT_KEY) as string)).toMatchObject({
        title: 'Keep my status',
        description: 'edited description',
        status: 'not-a-status'
      })
    })

    it('never stores a draft for an untouched create form', async () => {
      await openWorkItemForm()

      expect(localStorage.getItem(WORK_ITEM_DRAFT_KEY)).toBeNull()
      expect(screen.getByTestId('clear-work-item-draft')).toBeDisabled()
    })

    it('persists and clears the user support draft', async () => {
      await renderWithRouter(['/projects/DAV?view=user-support'])
      await waitFor(() => {
        expect(screen.getByTestId('user-support-list-view')).toBeInTheDocument()
      })

      await act(async () => {
        fireEvent.click(screen.getByTestId('create-user-support-button'))
      })
      fireEvent.change(screen.getByTestId('user-support-title-input'), {
        target: { value: 'Support draft' }
      })

      const key = 'davai_draft_user_support_DAV'
      expect(JSON.parse(localStorage.getItem(key) as string)).toMatchObject({
        title: 'Support draft'
      })

      await act(async () => {
        fireEvent.click(screen.getByTestId('clear-user-support-draft'))
      })
      expect(localStorage.getItem(key)).toBeNull()
      expect(screen.getByTestId('create-user-support-form')).toBeInTheDocument()
      expect(screen.getByTestId('user-support-title-input')).toHaveValue('')
    })

    it('persists and clears the incident draft', async () => {
      await renderWithRouter(['/projects/DAV?view=incidents'])
      await waitFor(() => {
        expect(screen.getByTestId('incident-list-view')).toBeInTheDocument()
      })

      await act(async () => {
        fireEvent.click(screen.getByTestId('create-incident-button'))
      })
      fireEvent.change(screen.getByTestId('create-incident-title-input'), {
        target: { value: 'Incident draft' }
      })

      const key = 'davai_draft_incident_DAV'
      expect(JSON.parse(localStorage.getItem(key) as string)).toMatchObject({
        title: 'Incident draft'
      })

      await act(async () => {
        fireEvent.click(screen.getByTestId('clear-incident-draft'))
      })
      expect(localStorage.getItem(key)).toBeNull()
      expect(screen.getByTestId('create-incident-form')).toBeInTheDocument()
      expect(screen.getByTestId('create-incident-title-input')).toHaveValue('')
    })

    it('persists and clears the monitoring log draft', async () => {
      await renderWithRouter(['/projects/DAV?view=monitoring-logs'])
      await waitFor(() => {
        expect(screen.getByTestId('monitoring-log-list-view')).toBeInTheDocument()
      })

      await act(async () => {
        fireEvent.click(screen.getByTestId('create-monitoring-log-button'))
      })
      fireEvent.change(screen.getByTestId('create-monitoring-log-description-input'), {
        target: { value: 'Monitoring draft' }
      })

      const key = 'davai_draft_monitoring_log_DAV'
      expect(JSON.parse(localStorage.getItem(key) as string)).toMatchObject({
        description: 'Monitoring draft'
      })

      await act(async () => {
        fireEvent.click(screen.getByTestId('clear-monitoring-log-draft'))
      })
      expect(localStorage.getItem(key)).toBeNull()
      expect(screen.getByTestId('create-monitoring-log-form')).toBeInTheDocument()
      expect(screen.getByTestId('create-monitoring-log-description-input')).toHaveValue('')
    })

    it('honours a stored draft status on "c" in the board view while a per-column "+" still overrides it', async () => {
      localStorage.setItem(
        WORK_ITEM_DRAFT_KEY,
        JSON.stringify({ title: 'Board draft', status: 'in progress' })
      )

      await renderWithRouter(['/projects/DAV?view=board'])
      await waitFor(() => {
        expect(screen.getByTestId('kanban-board-section')).toBeInTheDocument()
      })

      fireEvent.keyDown(window, { key: 'c', code: 'KeyC' })
      await waitFor(() => {
        expect(screen.getByTestId('create-work-item-form')).toBeInTheDocument()
      })
      // The draft's status wins over the first-column default.
      let form = screen.getByTestId('create-work-item-form')
      expect(within(form).getAllByRole('combobox')[0]).toHaveValue('in progress')

      // Accidental close keeps the draft (and its status).
      fireEvent.keyDown(window, { key: 'Escape' })
      await waitFor(() => {
        expect(screen.queryByTestId('create-work-item-form')).not.toBeInTheDocument()
      })
      expect(localStorage.getItem(WORK_ITEM_DRAFT_KEY)).toContain('in progress')

      // An explicit per-column "+" wins over the draft's status.
      await act(async () => {
        fireEvent.click(within(screen.getByTestId('kanban-column-done')).getByTitle('Add item to Done'))
      })
      await waitFor(() => {
        expect(screen.getByTestId('create-work-item-form')).toBeInTheDocument()
      })
      form = screen.getByTestId('create-work-item-form')
      expect(within(form).getAllByRole('combobox')[0]).toHaveValue('done')
    })

    it('keeps the draft and the modal open when the create call fails', async () => {
      const origFetch = globalThis.fetch
      globalThis.fetch = vi.fn((url: string | URL | Request, init?: RequestInit) => {
        const urlStr = url.toString()
        const method = init?.method?.toUpperCase() || 'GET'
        if (method === 'POST' && urlStr.includes('/api/work-items')) {
          return Promise.resolve({
            ok: false,
            status: 400,
            json: () => Promise.resolve({ message: 'Title is invalid' })
          } as Response)
        }
        return origFetch(url, init)
      })

      const form = await openWorkItemForm()
      fireEvent.change(screen.getByTestId('create-work-item-title-input'), {
        target: { value: 'Rejected title' }
      })

      await act(async () => {
        fireEvent.click(within(form).getByRole('button', { name: 'Create Item' }))
      })

      // Modal stays open, draft survives, submit button is usable again.
      await waitFor(() => {
        expect(screen.getByTestId('create-work-item-form')).toBeInTheDocument()
      })
      expect(screen.getByTestId('create-work-item-title-input')).toHaveValue('Rejected title')
      expect(JSON.parse(localStorage.getItem(WORK_ITEM_DRAFT_KEY) as string)).toMatchObject({
        title: 'Rejected title'
      })
      const submitButton = within(screen.getByTestId('create-work-item-form')).getByRole(
        'button',
        { name: 'Create Item' }
      )
      expect(submitButton).toBeEnabled()

      globalThis.fetch = origFetch
    })

    it('does not leak a project draft into another project', async () => {
      const { router } = await renderWithRouter(['/projects/DAV'])

      await waitFor(() => {
        expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
      })

      await act(async () => {
        fireEvent.click(screen.getByTestId('create-work-item-button'))
      })
      fireEvent.change(screen.getByTestId('create-work-item-title-input'), {
        target: { value: 'Project A draft' }
      })
      fireEvent.keyDown(window, { key: 'Escape' })
      await waitFor(() => {
        expect(screen.queryByTestId('create-work-item-form')).not.toBeInTheDocument()
      })

      await act(async () => {
        await router.navigate('/projects/CEMS')
      })
      await waitFor(() => {
        expect(router.state.location.pathname).toBe('/projects/CEMS')
      })

      await act(async () => {
        fireEvent.click(screen.getByTestId('create-work-item-button'))
      })

      // Project A's text must not be carried over into project B's form.
      const titleInput = screen.getByTestId('create-work-item-title-input')
      expect(titleInput).toHaveValue('')

      fireEvent.change(titleInput, { target: { value: 'Project B draft' } })

      expect(JSON.parse(localStorage.getItem('davai_draft_work_item_DAV') as string)).toMatchObject({
        title: 'Project A draft'
      })
      expect(JSON.parse(localStorage.getItem('davai_draft_work_item_CEMS') as string)).toMatchObject({
        title: 'Project B draft'
      })
    })

    it('shares one work item draft between the list and the board view', async () => {
      const { router } = await renderWithRouter(['/projects/DAV'])
      await waitFor(() => {
        expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument()
      })

      await act(async () => {
        fireEvent.click(screen.getByTestId('create-work-item-button'))
      })
      fireEvent.change(screen.getByTestId('create-work-item-title-input'), {
        target: { value: 'Written in the list' }
      })
      fireEvent.keyDown(window, { key: 'Escape' })
      await waitFor(() => {
        expect(screen.queryByTestId('create-work-item-form')).not.toBeInTheDocument()
      })

      await act(async () => {
        await router.navigate('/projects/DAV?view=board')
      })
      await waitFor(() => {
        expect(screen.getByTestId('kanban-board-section')).toBeInTheDocument()
      })

      fireEvent.keyDown(window, { key: 'c', code: 'KeyC' })
      await waitFor(() => {
        expect(screen.getByTestId('create-work-item-title-input')).toHaveValue('Written in the list')
      })
    })

    it('keeps a restored draft status when the board header "New Item" button opens the form', async () => {
      localStorage.setItem(
        WORK_ITEM_DRAFT_KEY,
        JSON.stringify({ title: 'Header draft', status: 'in progress' })
      )

      await renderWithRouter(['/projects/DAV?view=board'])
      await waitFor(() => {
        expect(screen.getByTestId('kanban-board-section')).toBeInTheDocument()
      })

      await act(async () => {
        fireEvent.click(screen.getByTestId('kanban-create-item-button'))
      })
      await waitFor(() => {
        expect(screen.getByTestId('create-work-item-form')).toBeInTheDocument()
      })

      let form = screen.getByTestId('create-work-item-form')
      expect(screen.getByTestId('create-work-item-title-input')).toHaveValue('Header draft')
      expect(within(form).getAllByRole('combobox')[0]).toHaveValue('in progress')

      // ...while an explicit per-column "+" still overrides it.
      fireEvent.keyDown(window, { key: 'Escape' })
      await waitFor(() => {
        expect(screen.queryByTestId('create-work-item-form')).not.toBeInTheDocument()
      })
      await act(async () => {
        fireEvent.click(within(screen.getByTestId('kanban-column-done')).getByTitle('Add item to Done'))
      })
      await waitFor(() => {
        expect(screen.getByTestId('create-work-item-form')).toBeInTheDocument()
      })
      form = screen.getByTestId('create-work-item-form')
      expect(within(form).getAllByRole('combobox')[0]).toHaveValue('done')
    })

    it('Clear in the per-column "+" flow keeps that column status and is disabled until something is typed', async () => {
      await renderWithRouter(['/projects/DAV?view=board'])
      await waitFor(() => {
        expect(screen.getByTestId('kanban-board-section')).toBeInTheDocument()
      })

      await act(async () => {
        fireEvent.click(within(screen.getByTestId('kanban-column-done')).getByTitle('Add item to Done'))
      })
      await waitFor(() => {
        expect(screen.getByTestId('create-work-item-form')).toBeInTheDocument()
      })

      const form = screen.getByTestId('create-work-item-form')
      expect(within(form).getAllByRole('combobox')[0]).toHaveValue('done')
      // The pre-selected status alone is not draft content.
      expect(screen.getByTestId('clear-work-item-draft')).toBeDisabled()
      expect(localStorage.getItem(WORK_ITEM_DRAFT_KEY)).toBeNull()

      fireEvent.change(screen.getByTestId('create-work-item-title-input'), {
        target: { value: 'Typed into the Done column' }
      })
      expect(screen.getByTestId('clear-work-item-draft')).toBeEnabled()

      await act(async () => {
        fireEvent.click(screen.getByTestId('clear-work-item-draft'))
      })

      // Still open, blank, and still targeting the Done column.
      expect(screen.getByTestId('create-work-item-form')).toBeInTheDocument()
      expect(screen.getByTestId('create-work-item-title-input')).toHaveValue('')
      expect(
        within(screen.getByTestId('create-work-item-form')).getAllByRole('combobox')[0]
      ).toHaveValue('done')
      expect(localStorage.getItem(WORK_ITEM_DRAFT_KEY)).toBeNull()
      expect(screen.getByTestId('clear-work-item-draft')).toBeDisabled()
    })
  })

  it('saves a ticket source and opens it in a new tab without an iframe', async () => {
    const sourceUrl = 'https://teams.microsoft.com/l/message/channel/123?groupId=456'
    await renderWithRouter(['/projects/DAV/items/DAV-1'])

    fireEvent.click(await screen.findByRole('button', { name: 'Add source link…' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Ticket source' }), {
      target: { value: `  ${sourceUrl}  ` }
    })
    fireEvent.click(screen.getByTestId('save-work-item-button'))

    const link = await screen.findByRole('link', { name: /Open ticket source in a new tab/ })
    expect(link).toHaveAttribute('href', sourceUrl)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    fireEvent.click(link)
    expect(screen.getByTestId('work-item-detail-modal')).toHaveAttribute('data-session-open', 'false')
    expect(document.querySelector('iframe')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Edit ticket source' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Ticket source' }), { target: { value: '' } })
    fireEvent.click(screen.getByTestId('save-work-item-button'))
    expect(await screen.findByRole('button', { name: 'Add source link…' })).toBeInTheDocument()
  })

  it.each(['Support portal', 'javascript:alert(1)'])('shows %s as source text without a link', source => {
    render(<WorkItemDetailModal item={{ ...mockWorkItem, source }} sprints={[]} releases={[]} onClose={vi.fn()} />)

    expect(screen.getByText(source)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Open ticket source/ })).not.toBeInTheDocument()
  })

  describe('session_url split-pane iframe in WorkItemDetailModal', () => {
    const sampleSessionUrl =
      'https://pi-lfcb.dtasev.co.uk/server/aHR0cHM6Ly9waS1sZmNiLmR0YXNldi5jby51aw/session/ses_ded3bdf8dffeD2RGxqDRs0IG0T'

    it('widens the modal and opens an iframe on the right when clicking session_url, with a separate external link', () => {
      const itemWithSession: WorkItem = {
        ...mockWorkItem,
        session_url: sampleSessionUrl
      }

      render(
        <WorkItemDetailModal
          item={itemWithSession}
          sprints={[]}
          releases={[]}
          onClose={vi.fn()}
        />
      )

      const modalWrapper = screen.getByTestId('work-item-detail-modal')
      expect(modalWrapper).toHaveAttribute('data-session-open', 'false')
      expect(screen.queryByTestId('work-item-session-iframe-pane')).not.toBeInTheDocument()

      // External link icon points to session_url in a new tab and does not trigger split pane
      const extLink = screen.getByTestId('work-item-session-external-link')
      expect(extLink).toHaveAttribute('href', sampleSessionUrl)
      expect(extLink).toHaveAttribute('target', '_blank')
      expect(extLink).toHaveAttribute('rel', 'noopener noreferrer')
      fireEvent.click(extLink)
      expect(modalWrapper).toHaveAttribute('data-session-open', 'false')

      // Clicking the session URL button widens the modal and renders details on left + iframe on right
      const sessionBtn = screen.getByTestId('work-item-session-url-button')
      fireEvent.click(sessionBtn)

      expect(modalWrapper).toHaveAttribute('data-session-open', 'true')
      expect(modalWrapper.className).toContain('grid-cols-1')
      expect(screen.getByTestId('work-item-details-pane')).toBeInTheDocument()
      expect(screen.getByTestId('work-item-session-iframe-pane')).toBeInTheDocument()

      const iframe = screen.getByTestId('work-item-session-iframe')
      expect(iframe).toHaveAttribute('src', sampleSessionUrl)

      // Pane header also includes a new-tab link and close button
      const paneExtLink = screen.getByTestId('work-item-session-pane-external-link')
      expect(paneExtLink).toHaveAttribute('href', sampleSessionUrl)
      expect(paneExtLink).toHaveAttribute('target', '_blank')

      fireEvent.click(screen.getByTestId('close-session-iframe-button'))
      expect(modalWrapper).toHaveAttribute('data-session-open', 'false')
      expect(screen.queryByTestId('work-item-session-iframe-pane')).not.toBeInTheDocument()
    })

    it('supports editing and saving session_url in WorkItemDetailModal', async () => {
      const onUpdateDetailsMock = vi.fn().mockResolvedValue(undefined)

      render(
        <WorkItemDetailModal
          item={{ ...mockWorkItem, session_url: '' }}
          sprints={[]}
          releases={[]}
          onClose={vi.fn()}
          onUpdateDetails={onUpdateDetailsMock}
        />
      )

      fireEvent.click(screen.getByTestId('add-session-url-button'))
      const input = screen.getByTestId('edit-work-item-session-url-input')
      fireEvent.change(input, { target: { value: `  ${sampleSessionUrl}  ` } })

      await act(async () => {
        fireEvent.click(screen.getByTestId('save-work-item-button'))
      })

      expect(onUpdateDetailsMock).toHaveBeenCalledWith(
        expect.objectContaining({
          session_url: sampleSessionUrl
        })
      )
    })

    it('refuses unsafe non-http(s) session_url values', () => {
      render(
        <WorkItemDetailModal
          item={{ ...mockWorkItem, session_url: 'javascript:alert(1)' }}
          sprints={[]}
          releases={[]}
          onClose={vi.fn()}
        />
      )

      expect(screen.queryByTestId('work-item-session-url-button')).not.toBeInTheDocument()
      expect(screen.queryByTestId('work-item-session-external-link')).not.toBeInTheDocument()
      expect(screen.queryByTestId('work-item-session-iframe')).not.toBeInTheDocument()
      expect(screen.getByTestId('work-item-session-url-invalid')).toBeInTheDocument()
    })
  })
})
