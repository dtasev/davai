import pytest
import urllib.parse
from mcp_server.client import DavaiClient
from mcp_server.server import (
    list_work_items,
    create_work_item,
    update_work_item,
    get_work_item,
    set_work_item_context,
    log_work_item_progress,
    update_work_item_progress,
    delete_work_item_progress,
    list_sprints,
    create_sprint,
    update_sprint,
    list_releases,
    create_release,
    update_release,
    get_project_summary,
    create_incident,
    get_incident,
    search_incidents,
    update_incident,
    append_log_to_incident,
    create_monitoring_log,
    get_monitoring_log,
    get_board_state,
    set_client
)
from tracker.models import Sprint, Release

class InProcessDavaiClient(DavaiClient):
    """
    Adapter running DavaiClient methods against Django Ninja's native TestClient
    for lightning-fast in-memory test execution without network sockets.
    """
    def __init__(self, ninja_client, api_key=None):
        super().__init__(base_url="http://testserver/api", api_key=api_key)
        self.ninja_client = ninja_client

    def _request(self, method, path, data=None, params=None):
        headers = {}
        if self.api_key:
            headers["X-API-Key"] = self.api_key
        query = ""
        if params:
            query = "?" + urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
        url = f"/{path.lstrip('/')}{query}"
        fn = getattr(self.ninja_client, method.lower())
        kwargs = {"headers": headers}
        if data is not None:
            kwargs["json"] = data
        res = fn(url, **kwargs)
        if res.status_code >= 400:
            raise RuntimeError(f"Davai API error ({res.status_code}): {res.content.decode()}")
        return res.json()

@pytest.mark.django_db
class TestMCPWithApiClient:
    @pytest.fixture(autouse=True)
    def cleanup_mcp_client(self):
        yield
        set_client(None)

    def test_mcp_tools_via_api_client(self, ninja_client, test_user, test_project, test_api_key):
        _, raw_key = test_api_key
        client = InProcessDavaiClient(ninja_client, api_key=raw_key)
        set_client(client)

        # 1. Verify get_me through client
        me = client.get_me()
        assert me["username"] == test_user.username

        # 2. Create work item via MCP tool
        created = create_work_item(
            title="MCP Tool Generated Ticket",
            description="Created through MCP API Client",
            priority="HIGH",
            status="todo",
            project_key=test_project.key
        )
        assert created["title"] == "MCP Tool Generated Ticket"
        assert created["description"] == "Created through MCP API Client"
        assert created["key"].startswith("DAV-")
        assert created["active_assignee"] == test_user.username
        item_key = created["key"]

        # 2b. Create work item with active_assignee_username="" (explicit unassigned)
        created_unassigned = create_work_item(
            title="Unassigned Ticket",
            active_assignee_username="",
            project_key=test_project.key
        )
        assert created_unassigned["active_assignee"] is None

        # 2c. Create work item with initial LLM context and verify semantic guidelines
        assert "description (Human Request)" in create_work_item.__doc__
        assert "context (LLM Technical Plan)" in create_work_item.__doc__
        created_with_ctx = create_work_item(
            title="Ticket with Initial Context",
            description="Original human request",
            context="# Initial LLM Analysis\nArchitecture plan and constraints.",
            project_key=test_project.key
        )
        assert created_with_ctx["description"] == "Original human request"
        assert created_with_ctx["context"] is not None
        assert created_with_ctx["context"]["summary"] == "# Initial LLM Analysis\nArchitecture plan and constraints."
        assert created_with_ctx["context"]["updated_by"] == test_user.username

        # 3. Fetch single item via MCP tool
        fetched = get_work_item(item_key)
        assert fetched["key"] == item_key
        assert fetched["priority"] == "HIGH"
        assert fetched["description"] == "Created through MCP API Client"
        assert fetched["subtasks"] == []

        # 3b. Create subtask via MCP tool and verify parent's subtasks list
        child_item = create_work_item(
            title="MCP Child Subtask",
            parent_key=item_key,
            project_key=test_project.key
        )
        assert child_item["parent_key"] == item_key
        fetched_parent = get_work_item(item_key)
        assert len(fetched_parent["subtasks"]) == 1
        assert fetched_parent["subtasks"][0] == {"key": child_item["key"], "title": "MCP Child Subtask"}

        mcp_items = list_work_items(project_key=test_project.key)
        parent_mcp = next(i for i in mcp_items if i["key"] == item_key)
        assert parent_mcp["subtasks"] == [{"key": child_item["key"], "title": "MCP Child Subtask"}]

        # 4. Update item via MCP tool (rejects 'done' and invalid statuses, accepts valid progress statuses)
        with pytest.raises(ValueError, match="The 'done' status can only be set by a human"):
            update_work_item(key=item_key, status="done")
        with pytest.raises(ValueError, match="Invalid status 'completed'"):
            update_work_item(key=item_key, status="completed")

        updated = update_work_item(key=item_key, status="planned")
        assert updated["status"] == "planned"

        # 5. Set technical context via MCP tool (contract verification)
        assert "NO VERSIONING" in set_work_item_context.__doc__
        assert "LATEST FACTS ONLY" in set_work_item_context.__doc__
        assert "overwrites" in set_work_item_context.__doc__.lower()

        ctx1 = set_work_item_context(key=item_key, summary="# Technical Context\nInitial constraints.")
        assert ctx1["summary"] == "# Technical Context\nInitial constraints."
        assert ctx1["updated_by"] == test_user.username
        assert "timestamp" in ctx1

        # Re-set context to verify complete replacement, not append
        ctx2 = set_work_item_context(key=item_key, summary="# Technical Context v2\nOverwritten facts.")
        assert ctx2["summary"] == "# Technical Context v2\nOverwritten facts."
        assert "Initial constraints" not in ctx2["summary"]

        fetched_after_ctx = get_work_item(key=item_key)
        assert fetched_after_ctx["context"]["summary"] == "# Technical Context v2\nOverwritten facts."
        assert "Initial constraints" not in fetched_after_ctx["context"]["summary"]
        assert fetched_after_ctx["context"]["updated_by"] == test_user.username
        assert "timestamp" in fetched_after_ctx["context"]

        # 6. Log progress with git_proof via MCP.
        with pytest.raises(ValueError, match="The 'done' status can only be set by a human"):
            log_work_item_progress(key=item_key, summary="Try done", agent_id="claude-code/sonnet/sess-1", status="done")
        with pytest.raises(ValueError, match="Invalid status 'completed'"):
            log_work_item_progress(key=item_key, summary="Try completed", agent_id="claude-code/sonnet/sess-1", status="completed")
        with pytest.raises(ValueError, match="agent_id"):
            log_work_item_progress(key=item_key, summary="Missing agent_id", agent_id="   ", status="in progress")

        prog = log_work_item_progress(
            key=item_key,
            summary="Shipped MCP integration",
            agent_id="claude-code/sonnet-4-5/sess-1",
            agent_hostname="worker-node-1",
            git_proof="https://github.com/org/repo/commit/987abc0",
            status="in progress"
        )
        assert prog["summary"] == "Shipped MCP integration"
        assert prog["agent_id"] == "claude-code/sonnet-4-5/sess-1"
        assert prog["agent_hostname"] == "worker-node-1"
        assert prog["git_proof"] == "https://github.com/org/repo/commit/987abc0"
        assert prog["status"] == "in progress"
        assert prog["created_by"] == test_user.username
        assert "created_at" in prog
        prog_id = prog["id"]

        # Update progress entry via MCP tool
        with pytest.raises(ValueError, match="The 'done' status can only be set by a human"):
            update_work_item_progress(key=item_key, progress_id=prog_id, status="done")
        with pytest.raises(ValueError, match="Invalid status 'in_progress'"):
            update_work_item_progress(key=item_key, progress_id=prog_id, status="in_progress")

        updated_prog = update_work_item_progress(
            key=item_key,
            progress_id=prog_id,
            summary="Shipped MCP integration with tests",
            git_proof="https://github.com/org/repo/pull/42",
            agent_id="claude-code/sonnet-4-5/sess-2",
            agent_hostname="worker-node-2",
            status="review"
        )
        assert updated_prog["summary"] == "Shipped MCP integration with tests"
        assert updated_prog["git_proof"] == "https://github.com/org/repo/pull/42"
        assert updated_prog["agent_id"] == "claude-code/sonnet-4-5/sess-2"
        assert updated_prog["agent_hostname"] == "worker-node-2"
        assert updated_prog["status"] == "review"
        assert updated_prog["created_by"] == test_user.username
        assert updated_prog["updated_by"] == test_user.username
        assert updated_prog["updated_at"] is not None

        # Delete progress entry via MCP tool
        del_prog = delete_work_item_progress(key=item_key, progress_id=prog_id)
        assert del_prog["success"] is True

        # Clear any remaining progress entries and verify work item reverts to 'todo'
        for remaining in get_work_item(key=item_key)["progress"]:
            delete_work_item_progress(key=item_key, progress_id=remaining["id"])

        # Verify get_work_item has 0 progress entries and status is 'todo'
        fetched_after_del = get_work_item(key=item_key)
        assert len(fetched_after_del["progress"]) == 0
        assert fetched_after_del["status"] == "todo"

        # 7. List items via MCP tool (omits description, context, and progress)
        items = list_work_items(project_key=test_project.key)
        assert any(i["key"] == item_key for i in items)
        for item in items:
            assert "description" not in item
            assert "context" not in item
            assert "progress" not in item

        # 8. Create a Release and a Sprint, associate item
        rel = Release.objects.create(project=test_project, name="v1.0.0", description="First stable release")
        sp = Sprint.objects.create(project=test_project, release=rel, name="Sprint 1", description="Initial sprint")
        # Human verifies and sets item to done via progress
        from tracker.models import Progress as ProgressModel, WorkItem as WorkItemModel
        item_obj = WorkItemModel.objects.get(key=item_key)
        ProgressModel.objects.create(work_item=item_obj, summary="Human verified and closed", status="done", created_by=test_user)

        update_work_item(key=item_key, sprint_id=sp.id, release_id=rel.id)

        # Create work item directly with sprint_id and release_id
        item_with_sprint = create_work_item(
            title="Item in sprint",
            project_key=test_project.key,
            sprint_id=sp.id,
            release_id=rel.id
        )
        assert item_with_sprint["sprint_id"] == sp.id
        assert item_with_sprint["release_id"] == rel.id

        # 9. List sprints and releases via MCP tools
        sprints = list_sprints(project_key=test_project.key)
        assert len(sprints) >= 1
        assert any(s["name"] == "Sprint 1" and s["release_id"] == rel.id for s in sprints)

        releases = list_releases(project_key=test_project.key)
        assert len(releases) >= 1
        assert any(r["name"] == "v1.0.0" for r in releases)

        # 10. Project summary with sprint and release integration
        summary = get_project_summary(project_key=test_project.key)
        assert summary["project"] == test_project.key
        assert summary["total_items"] >= 1
        assert summary["done"] >= 1
        assert summary["sprints_count"] >= 1
        assert summary["releases_count"] >= 1
        assert "sprints" in summary
        assert "releases" in summary
        assert any(s["name"] == "Sprint 1" and s["done"] >= 1 for s in summary["sprints"])
        assert any(r["name"] == "v1.0.0" and "Sprint 1" in r["linked_sprints"] for r in summary["releases"])

        # 11. Board state resource
        board_state = get_board_state()
        assert "MCP Tool Generated Ticket" in board_state

        # 12. Create and update sprint with dates via MCP tools
        mcp_sprint = create_sprint(
            name="Sprint 2 - MCP",
            project_key=test_project.key,
            description="Created via MCP tool",
            start_date="2026-10-01",
            end_date="2026-10-15"
        )
        assert mcp_sprint["name"] == "Sprint 2 - MCP"
        assert mcp_sprint["start_date"].startswith("2026-10-01")
        assert mcp_sprint["end_date"].startswith("2026-10-15")

        # Update sprint dates and status, and clear end_date
        with pytest.raises(ValueError, match="can only be set by a human"):
            update_sprint(sprint_id=mcp_sprint["id"], project_key=test_project.key, status="done")

        updated_sp = update_sprint(
            sprint_id=mcp_sprint["id"],
            project_key=test_project.key,
            status="in progress",
            start_date="2026-10-05",
            end_date="clear"
        )
        assert updated_sp["status"] == "in progress"
        assert updated_sp["start_date"].startswith("2026-10-05")
        assert updated_sp["end_date"] is None

        # 13. Create and update release with dates via MCP tools
        mcp_release = create_release(
            name="v2.0.0",
            project_key=test_project.key,
            description="Major release via MCP",
            start_date="2026-10-01",
            end_date="2026-11-01"
        )
        assert mcp_release["name"] == "v2.0.0"
        assert mcp_release["status"] == "planned"
        assert mcp_release["start_date"].startswith("2026-10-01")
        assert mcp_release["end_date"].startswith("2026-11-01")

        # Clear start_date and update end_date and status
        with pytest.raises(ValueError, match="can only be set by a human"):
            update_release(release_id=mcp_release["id"], project_key=test_project.key, status="done")

        updated_rel = update_release(
            release_id=mcp_release["id"],
            project_key=test_project.key,
            status="in progress",
            start_date="",
            end_date="2026-12-01"
        )
        assert updated_rel["status"] == "in progress"
        assert updated_rel["start_date"] is None
        assert updated_rel["end_date"].startswith("2026-12-01")

        # 14. Create work item with dates and update/clear dates via MCP
        dated_item = create_work_item(
            title="Work item with dates",
            project_key=test_project.key,
            start_date="2026-10-02",
            target_date="2026-10-10"
        )
        assert dated_item["start_date"].startswith("2026-10-02")
        assert dated_item["target_date"].startswith("2026-10-10")

        # Clear target date and update start date
        updated_dated_item = update_work_item(
            key=dated_item["key"],
            start_date="2026-10-03",
            target_date="null"
        )
        assert updated_dated_item["start_date"].startswith("2026-10-03")
        assert updated_dated_item["target_date"] is None

        # 15. Incidents & Monitoring Logs via MCP tools
        with pytest.raises(ValueError, match="can only be set by a human"):
            create_incident(
                title="Human Only Status Check",
                status="done",
                project_key=test_project.key
            )
        with pytest.raises(ValueError, match="can only be set by a human"):
            create_incident(
                title="Human Only Irrelevant Check",
                status="no longer relevant",
                project_key=test_project.key
            )

        mcp_inc = create_incident(
            title="PostgreSQL Replication Lag Spike",
            cause="Heavy bulk insert job blocked WAL replay",
            investigation_note="Check pg_stat_replication replay_lag on replica-01",
            status="reported",
            work_item_keys=[dated_item["key"]],
            project_key=test_project.key,
        )
        assert mcp_inc["key"].startswith(f"{test_project.key}-INC-")
        assert mcp_inc["title"] == "PostgreSQL Replication Lag Spike"
        assert mcp_inc["status"] == "reported"
        assert mcp_inc["work_item_keys"] == [dated_item["key"]]
        inc_key = mcp_inc["key"]

        # Update incident via MCP
        with pytest.raises(ValueError, match="can only be set by a human"):
            update_incident(incident_id=inc_key, status="done")
        with pytest.raises(ValueError, match="can only be set by a human"):
            update_incident(incident_id=inc_key, status="no longer relevant")

        updated_inc = update_incident(
            incident_id=inc_key,
            status="ongoing",
            investigation_note="Check pg_stat_replication and vacuum activity",
        )
        assert updated_inc["status"] == "ongoing"
        assert "vacuum activity" in updated_inc["investigation_note"]

        # Create monitoring log via MCP (rejects empty agent_id)
        with pytest.raises(ValueError, match="agent_id"):
            create_monitoring_log(
                description="Missing agent_id",
                agent_id="   ",
                status="OK",
                project_key=test_project.key,
            )

        mcp_log = create_monitoring_log(
            agent_id="db-replication-monitor/sonnet/sess-1",
            description="Replication lag 45s on replica-01",
            status="Error",
            incident_id=inc_key,
            jira_url="https://jira.ecmwf.int/browse/DB-101",
            project_key=test_project.key,
        )
        assert mcp_log["key"].startswith(f"{test_project.key}-LOG-")
        assert mcp_log["status"] == "error"
        assert mcp_log["incident_key"] == inc_key
        log_key = mcp_log["key"]
        log_id = mcp_log["id"]

        # Fetch incident via MCP -> includes linked log IDs/keys without log description
        fetched_inc = get_incident(inc_key)
        assert fetched_inc["key"] == inc_key
        assert log_id in fetched_inc["monitoring_log_ids"]
        assert log_key in fetched_inc["monitoring_log_keys"]
        assert "description" not in fetched_inc["monitoring_logs"][0]

        # Append a second, previously unlinked log without unlinking the first one
        mcp_log2 = create_monitoring_log(
            agent_id="db-replication-monitor/sonnet/sess-2",
            description="Replication lag 62s on replica-02",
            status="Error",
            project_key=test_project.key,
        )
        assert mcp_log2["incident_key"] is None
        log2_key = mcp_log2["key"]
        log2_id = mcp_log2["id"]

        appended_inc = append_log_to_incident(incident_id=inc_key, log_id=log2_key)
        assert appended_inc["key"] == inc_key
        assert set(appended_inc["monitoring_log_ids"]) == {log_id, log2_id}
        assert set(appended_inc["monitoring_log_keys"]) == {log_key, log2_key}

        # Re-appending the same log to the same incident is an idempotent success
        reappended_inc = append_log_to_incident(incident_id=inc_key, log_id=log2_key)
        assert set(reappended_inc["monitoring_log_ids"]) == {log_id, log2_id}
        assert set(reappended_inc["monitoring_log_keys"]) == {log_key, log2_key}

        # update_incident no longer accepts monitoring_log_ids (replaced by append_log_to_incident)
        with pytest.raises(TypeError, match="monitoring_log_ids"):
            update_incident(incident_id=inc_key, monitoring_log_ids=[log_id])

        # Fetch monitoring log via MCP -> includes full description
        fetched_log = get_monitoring_log(log_key)
        assert fetched_log["key"] == log_key
        assert fetched_log["description"] == "Replication lag 45s on replica-01"
        assert fetched_log["agent_id"] == "db-replication-monitor/sonnet/sess-1"

        # Search incidents via MCP
        from tracker.embedding import flush_indexing_queue
        flush_indexing_queue()
        search_res = search_incidents(
            query="PostgreSQL replication WAL",
            project_key=test_project.key,
            mode="hybrid",
        )
        assert search_res["total"] >= 1
        assert any(r["incident"]["key"] == inc_key for r in search_res["results"])

        # 16. User Support Tickets via MCP tools (<PROJECT>-SUP-<ID>)
        from mcp_server.server import (
            create_user_support_ticket,
            get_user_support_ticket,
            list_user_support_tickets,
            update_user_support_ticket,
        )

        with pytest.raises(ValueError, match="can only be set by a human"):
            create_user_support_ticket(
                title="Done not allowed via MCP",
                status="done",
                project_key=test_project.key,
            )

        sup_ticket = create_user_support_ticket(
            title="User cannot access Mars archive",
            description="Permission denied for group ecmwf-mars",
            context="Check LDAP group membership",
            priority="HIGH",
            status="planned",
            project_key=test_project.key,
        )
        assert sup_ticket["key"] == f"{test_project.key}-SUP-1"
        assert sup_ticket["is_support"] is True
        assert sup_ticket["sprint_id"] is None
        assert sup_ticket["release_id"] is None
        assert sup_ticket["status"] == "planned"
        assert sup_ticket["context"]["summary"] == "Check LDAP group membership"
        sup_key = sup_ticket["key"]

        # Verify isolation: list_work_items does NOT include DAV-SUP-1, and list_user_support_tickets only includes DAV-SUP-1
        regular_items = list_work_items(project_key=test_project.key)
        assert all(i["key"] != sup_key for i in regular_items)

        support_items = list_user_support_tickets(project_key=test_project.key)
        assert [i["key"] for i in support_items] == [sup_key]

        # Update user support ticket via MCP
        with pytest.raises(ValueError, match="can only be set by a human"):
            update_user_support_ticket(key=sup_key, status="done")

        updated_sup = update_user_support_ticket(
            key=sup_key,
            title="User cannot access Mars archive (resolved group)",
            status="in progress",
            priority="MEDIUM",
        )
        assert updated_sup["title"] == "User cannot access Mars archive (resolved group)"
        assert updated_sup["status"] == "in progress"
        assert updated_sup["priority"] == "MEDIUM"

        # Context & progress tools work seamlessly on DAV-SUP-1
        set_work_item_context(key=sup_key, summary="Updated support context")
        log_work_item_progress(
            key=sup_key,
            summary="Granted group permission",
            agent_id="support-agent/sonnet/sess-42",
            status="review"
        )

        fetched_sup = get_user_support_ticket(key=sup_key)
        assert fetched_sup["key"] == sup_key
        assert fetched_sup["status"] == "review"
        assert fetched_sup["context"]["summary"] == "Updated support context"

    def test_no_default_project_key_in_mcp(self):
        import inspect
        from mcp_server.server import (
            create_user_support_ticket,
            list_user_support_tickets,
        )

        required_project_tools = [
            create_work_item,
            list_sprints,
            list_releases,
            create_sprint,
            update_sprint,
            create_release,
            update_release,
            get_project_summary,
            create_incident,
            search_incidents,
            create_monitoring_log,
            create_user_support_ticket,
        ]
        for tool_fn in required_project_tools:
            sig = inspect.signature(tool_fn)
            param = sig.parameters["project_key"]
            assert param.default is inspect.Parameter.empty, (
                f"{tool_fn.__name__} must not have a default project_key"
            )
            assert "no default project" in (tool_fn.__doc__ or "").lower()
            assert "default 'dav'" not in (tool_fn.__doc__ or "").lower()
            assert "defaults to 'dav'" not in (tool_fn.__doc__ or "").lower()

        for optional_filter_fn in (list_work_items, list_user_support_tickets):
            sig = inspect.signature(optional_filter_fn)
            param = sig.parameters["project_key"]
            assert param.default is None
            assert "no default project" in (optional_filter_fn.__doc__ or "").lower()
            assert "default 'dav'" not in (optional_filter_fn.__doc__ or "").lower()

    def test_append_log_to_incident_schema_accepts_int_ids(self):
        import asyncio
        from mcp_server.server import mcp_server

        tools = asyncio.run(mcp_server.list_tools())
        tool = next(t for t in tools if t.name == "append_log_to_incident")
        for field in ("incident_id", "log_id"):
            allowed = {b.get("type") for b in tool.input_schema["properties"][field]["anyOf"]}
            assert allowed == {"integer", "string"}, f"{field} must accept JSON ints and strings"

    def test_session_url_and_source_in_mcp_tools(self, ninja_client, test_project, test_user, test_api_key):
        from mcp_server.server import (
            create_user_support_ticket,
            update_user_support_ticket,
            get_user_support_ticket,
        )

        _, raw_key = test_api_key
        set_client(InProcessDavaiClient(ninja_client, api_key=raw_key))

        sample_url = (
            "https://pi-lfcb.dtasev.co.uk/server/"
            "aHR0cHM6Ly9waS1sZmNiLmR0YXNldi5jby51aw/session/ses_ded3bdf8dffeD2RGxqDRs0IG0T"
        )
        jira_url = "https://jira.example.com/browse/DAV-42"
        teams_url = "https://teams.microsoft.com/l/message/channel/123"
        created = create_work_item(
            title="MCP Session Task",
            project_key=test_project.key,
            session_url=sample_url,
            source=jira_url,
        )
        assert created["session_url"] == sample_url
        assert get_work_item(key=created["key"])["session_url"] == sample_url
        assert get_work_item(key=created["key"])["source"] == jira_url

        updated_url = "https://pi-lfcb.dtasev.co.uk/server/xyz/session/ses_2"
        updated = update_work_item(key=created["key"], session_url=updated_url, source=teams_url)
        assert updated["session_url"] == updated_url
        assert updated["source"] == teams_url

        # Updating another field without session_url preserves the existing session_url
        preserved = update_work_item(key=created["key"], title="MCP Session Task Renamed")
        assert preserved["session_url"] == updated_url
        assert preserved["source"] == teams_url

        cleared = update_work_item(key=created["key"], session_url="", source="")
        assert cleared["session_url"] == ""
        assert cleared["source"] == ""

        sup = create_user_support_ticket(
            title="MCP Support Session",
            project_key=test_project.key,
            session_url=sample_url,
            source=jira_url,
        )
        assert sup["session_url"] == sample_url
        assert sup["source"] == jira_url
        sup_updated = update_user_support_ticket(key=sup["key"], session_url=updated_url, source=teams_url)
        assert sup_updated["session_url"] == updated_url
        assert get_user_support_ticket(key=sup["key"])["session_url"] == updated_url
        assert get_user_support_ticket(key=sup["key"])["source"] == teams_url

    def test_deployment_steps_in_work_item_tools_and_list(self, ninja_client, test_project, test_api_key):
        _, raw_key = test_api_key
        set_client(InProcessDavaiClient(ninja_client, api_key=raw_key))
        steps = "1. Apply the migration.\n2. Verify the service."

        item = create_work_item(title="Deploy the service", project_key=test_project.key, deployment_steps=steps)
        key = item["key"]
        assert item["deployment_steps"] == steps
        assert get_work_item(key=key)["deployment_steps"] == steps

        response = ninja_client.get(f"/work-items?project_key={test_project.key}", headers={"X-API-Key": raw_key})
        assert response.status_code == 200
        assert next(row for row in response.json() if row["key"] == key)["deployment_steps"] == steps

        assert update_work_item(key=key, title="Updated title")["deployment_steps"] == steps
        assert update_work_item(key=key, deployment_steps="Verify the service.")["deployment_steps"] == "Verify the service."
        assert update_work_item(key=key, deployment_steps="")["deployment_steps"] == ""
