
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './workspace-controls.css';
import {
  Activity, AlertCircle, AlertTriangle, ArrowRight, ArrowUpRight,
  Bell, Bug, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, Code2, Download, ExternalLink, FileCheck2, FileJson2,
  FileText, Filter, Gauge, LayoutDashboard, ListFilter, LoaderCircle,
  Menu, MoreHorizontal, Play, RefreshCw, Search, Settings, ShieldCheck,
  Sparkles, Trash2, TrendingUp, X, Zap
} from 'lucide-react';
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis
} from 'recharts';
import { api, formatDate, formatDuration } from './lib/api';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, section: 'WORKSPACE' },
  { id: 'reports', label: 'Bug reports', icon: Bug, section: 'WORKSPACE' },
  { id: 'runs', label: 'Test executions', icon: Activity, section: 'WORKSPACE' },
  { id: 'settings', label: 'Settings', icon: Settings, section: 'PREFERENCES' }
];

function Badge({ children, tone = 'neutral', dot = false }) {
  return <span className={`badge badge-${tone}`}>{dot && <i />}{children}</span>;
}

function MetricCard({ label, value, helper, icon: Icon, tone = 'orange', trend }) {
  return (
    <div className="metric-card">
      <div className="metric-head">
        <span>{label}</span>
        <span className={`metric-icon metric-${tone}`}><Icon size={18} /></span>
      </div>
      <div className="metric-value-row">
        <strong>{value ?? '—'}</strong>
        {trend && <span className="metric-trend"><ArrowUpRight size={13} />{trend}</span>}
      </div>
      <div className="metric-helper">{helper}</div>
    </div>
  );
}

function EmptyState({ icon: Icon = FileText, title, description, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Icon size={24} /></div>
      <strong>{title}</strong>
      <p>{description}</p>
      {action}
    </div>
  );
}

function ReportRow({ report, onOpen }) {
  const severityTone =
    report.severity === 'Critical' ? 'critical' :
    report.severity === 'High' ? 'high' :
    report.severity === 'Medium' ? 'medium' : 'low';

  const statusTone =
    report.status === 'Approved' ? 'success' :
    report.status === 'In review' ? 'info' : 'neutral';

  return (
    <button className="report-row" onClick={() => onOpen(report)}>
      <div className="report-id-icon"><Bug size={16} /></div>
      <div className="report-main">
        <div className="report-title-line">
          <strong>{report.title}</strong>
          <span className="report-id">{report.id}</span>
        </div>
        <div className="report-subline">
          <span>{report.testName}</span>
          <span className="sub-dot">·</span>
          <span>{formatDate(report.createdAt)}</span>
        </div>
      </div>
      <div className="report-meta">
        <Badge tone={severityTone} dot>{report.severity}</Badge>
        <Badge tone={statusTone}>{report.status}</Badge>
      </div>
      <ChevronRight className="row-chevron" size={17} />
    </button>
  );
}

function ReportModal({ report, onClose, onUpdate, onApprove, onDelete, notify }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({});

  useEffect(() => {
    if (report) {
      setForm({ ...report });
      setEditing(false);
    }
  }, [report]);

  if (!report) return null;

  const set = (key, value) =>
    setForm(current => ({ ...current, [key]: value }));

  const stepsText = Array.isArray(form.reproductionSteps)
    ? form.reproductionSteps.join('\n')
    : (form.reproductionSteps || '');

  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        ...form,
        reproductionSteps:
          typeof form.reproductionSteps === 'string'
            ? form.reproductionSteps.split('\n').map(item => item.trim()).filter(Boolean)
            : form.reproductionSteps
      };

      await onUpdate(report.id, payload);
      setEditing(false);
      notify('Bug report updated successfully.', 'success');
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={event => event.target === event.currentTarget && onClose()}
    >
      <div className="report-modal">
        <div className="modal-topline">
          <div>
            <span className="eyebrow">BUG REPORT · {report.id}</span>
            <h2>{editing ? 'Edit bug report' : 'Bug report details'}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close">
            <X size={19} />
          </button>
        </div>

        <div className="modal-scroll">
          <div className="modal-statusline">
            <Badge tone="info" dot>{report.severity} severity</Badge>
            <Badge tone={report.status === 'Approved' ? 'success' : 'info'}>
              {report.status}
            </Badge>
            <span className="modal-date">Created {formatDate(report.createdAt)}</span>
          </div>

          <div className="form-section">
            <label>Bug title</label>
            {editing
              ? <input value={form.title || ''} onChange={e => set('title', e.target.value)} />
              : <h3 className="detail-title">{report.title}</h3>}
          </div>

          <div className="detail-grid">
            <div className="form-section">
              <label>Severity</label>
              {editing
                ? <select value={form.severity || 'Medium'} onChange={e => set('severity', e.target.value)}>
                    {['Critical', 'High', 'Medium', 'Low'].map(item => <option key={item}>{item}</option>)}
                  </select>
                : <strong>{report.severity}</strong>}
            </div>
            <div className="form-section">
              <label>Priority</label>
              {editing
                ? <select value={form.priority || 'P2'} onChange={e => set('priority', e.target.value)}>
                    {['P0', 'P1', 'P2', 'P3'].map(item => <option key={item}>{item}</option>)}
                  </select>
                : <strong>{report.priority}</strong>}
            </div>
            <div className="form-section">
              <label>Status</label>
              {editing
                ? <select value={form.status || 'Open'} onChange={e => set('status', e.target.value)}>
                    {['Open', 'In review', 'Approved', 'Resolved', 'Rejected'].map(item => <option key={item}>{item}</option>)}
                  </select>
                : <strong>{report.status}</strong>}
            </div>
            <div className="form-section">
              <label>Category</label>
              {editing
                ? <input value={form.category || ''} onChange={e => set('category', e.target.value)} />
                : <strong>{report.category}</strong>}
            </div>
          </div>

          <div className="form-section">
            <label>Description</label>
            {editing
              ? <textarea rows="3" value={form.summary || ''} onChange={e => set('summary', e.target.value)} />
              : <p>{report.summary}</p>}
          </div>

          <div className="detail-grid two">
            <div className="form-section">
              <label>Expected result</label>
              {editing
                ? <textarea rows="3" value={form.expectedResult || ''} onChange={e => set('expectedResult', e.target.value)} />
                : <p>{report.expectedResult}</p>}
            </div>
            <div className="form-section">
              <label>Actual result</label>
              {editing
                ? <textarea rows="3" value={form.actualResult || ''} onChange={e => set('actualResult', e.target.value)} />
                : <p>{report.actualResult}</p>}
            </div>
          </div>

          <div className="form-section">
            <label>Steps to reproduce</label>
            {editing
              ? <textarea rows="5" value={stepsText} onChange={e => set('reproductionSteps', e.target.value)} placeholder="One step per line" />
              : <ol className="steps-list">
                  {(report.reproductionSteps || []).map((step, index) =>
                    <li key={index}>{step}</li>
                  )}
                </ol>}
          </div>

          <div className="detail-grid two">
            <div className="form-section">
              <label>AI probable cause</label>
              {editing
                ? <textarea rows="3" value={form.probableCause || ''} onChange={e => set('probableCause', e.target.value)} />
                : <p>{report.probableCause}</p>}
            </div>
            <div className="form-section">
              <label>Suggested next step</label>
              {editing
                ? <textarea rows="3" value={form.recommendation || ''} onChange={e => set('recommendation', e.target.value)} />
                : <p>{report.recommendation}</p>}
            </div>
          </div>

          <div className="evidence-panel">
            <div className="evidence-heading">
              <div>
                <strong><ShieldCheck size={16} /> Evidence & environment</strong>
                <span>Captured during test execution</span>
              </div>
              <Badge tone="info">{report.analysisMode || 'AI analysis'}</Badge>
            </div>

            <div className="evidence-facts">
              <div><span>Test</span><strong>{report.testName}</strong></div>
              <div><span>Browser</span><strong>{report.environment?.browser || '—'}</strong></div>
              <div><span>Platform</span><strong>{report.environment?.platform || '—'}</strong></div>
              <div><span>Duration</span><strong>{formatDuration(report.testDurationMs)}</strong></div>
            </div>

            {report.rawError && (
              <div className="raw-error">
                <span>Raw error</span>
                <code>{report.rawError}</code>
              </div>
            )}

            {report.evidence?.screenshot && (
              <a className="evidence-link" href={report.evidence.screenshot} target="_blank" rel="noreferrer">
                <ExternalLink size={14} /> View failure screenshot
              </a>
            )}

            {report.stackTrace && (
              <details className="stack-details">
                <summary>Stack trace</summary>
                <pre>{report.stackTrace}</pre>
              </details>
            )}

            {!!report.evidence?.networkErrors?.length && (
              <details className="stack-details">
                <summary>Network errors ({report.evidence.networkErrors.length})</summary>
                <pre>{JSON.stringify(report.evidence.networkErrors, null, 2)}</pre>
              </details>
            )}

            {!!report.evidence?.consoleErrors?.length && (
              <details className="stack-details">
                <summary>Console errors ({report.evidence.consoleErrors.length})</summary>
                <pre>{JSON.stringify(report.evidence.consoleErrors, null, 2)}</pre>
              </details>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button
            className="button button-ghost"
            onClick={() => editing ? setEditing(false) : onDelete(report.id)}
          >
            {editing ? 'Cancel' : <><Trash2 size={15} /> Delete</>}
          </button>

          <div className="footer-actions">
            {editing ? (
              <button className="button button-primary" onClick={save} disabled={saving}>
                {saving ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />}
                Save changes
              </button>
            ) : (
              <>
                <button className="button button-secondary" onClick={() => setEditing(true)}>
                  Edit report
                </button>
                {report.status !== 'Approved' && (
                  <button className="button button-primary" onClick={() => onApprove(report.id)}>
                    <CheckCircle2 size={16} /> Approve report
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [activePage, setActivePage] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [dashboard, setDashboard] = useState(null);
  const [reports, setReports] = useState([]);
  const [runs, setRuns] = useState([]);
  const [health, setHealth] = useState(null);

  const [refreshing, setRefreshing] = useState(false);
  const [serviceError, setServiceError] = useState('');
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState(null);
  const [selectedReport, setSelectedReport] = useState(null);
  const [toast, setToast] = useState(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [runDetail, setRunDetail] = useState(null);

  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [topProfileMenuOpen, setTopProfileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [seenNotifications, setSeenNotifications] = useState(() => {
    try {
      const saved = JSON.parse(
        window.localStorage.getItem('bugreport-ai-seen-notifications') || '[]'
      );
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const workspaceMenuRef = useRef(null);
  const profileMenuRef = useRef(null);
  const notificationsMenuRef = useRef(null);
  const topProfileMenuRef = useRef(null);

  const notify = useCallback((message, type = 'info') => {
    setToast({ message, type });
    window.clearTimeout(window.__bugToastTimer);
    window.__bugToastTimer = window.setTimeout(() => setToast(null), 3600);
  }, []);

  const loadDashboard = useCallback(async () => {
    const data = await api('/api/dashboard');
    setDashboard(data);
  }, []);

  const loadReports = useCallback(async () => {
    const params = new URLSearchParams({
      search,
      status: statusFilter,
      severity: severityFilter,
      priority: priorityFilter
    });
    const data = await api(`/api/reports?${params.toString()}`);
    setReports(data.reports);
  }, [search, statusFilter, severityFilter, priorityFilter]);

  const loadRuns = useCallback(async () => {
    const data = await api('/api/runs');
    setRuns(data.runs);
  }, []);

  const loadHealth = useCallback(async () => {
    const data = await api('/api/health');
    setHealth(data);
  }, []);

  const refreshAll = useCallback(async ({ announce = false } = {}) => {
    setRefreshing(true);
    try {
      await Promise.all([
        loadDashboard(),
        loadReports(),
        loadRuns(),
        loadHealth()
      ]);
      setServiceError('');
      if (announce) notify('Workspace data refreshed successfully.', 'success');
    } catch (error) {
      setServiceError(error.message || 'Unable to connect to the API server.');
      notify(error.message || 'Unable to refresh workspace data.', 'error');
    } finally {
      setRefreshing(false);
    }
  }, [loadDashboard, loadReports, loadRuns, loadHealth, notify]);

  useEffect(() => {
    refreshAll();
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'bugreport-ai-seen-notifications',
        JSON.stringify(seenNotifications)
      );
    } catch {
      // Notifications still work for this session if storage is blocked.
    }
  }, [seenNotifications]);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (workspaceMenuRef.current && !workspaceMenuRef.current.contains(event.target)) {
        setWorkspaceMenuOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setProfileMenuOpen(false);
      }
      if (topProfileMenuRef.current && !topProfileMenuRef.current.contains(event.target)) {
        setTopProfileMenuOpen(false);
      }
      if (notificationsMenuRef.current && !notificationsMenuRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setWorkspaceMenuOpen(false);
        setProfileMenuOpen(false);
        setTopProfileMenuOpen(false);
        setNotificationsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (activePage === 'reports') {
      loadReports().catch(error => notify(error.message, 'error'));
    }
  }, [activePage, loadReports]);

  const filteredCount = reports.length;

  const runTests = async () => {
    setRunning(true);
    setRunResult(null);

    try {
      const result = await api('/api/runs/demo', {
        method: 'POST',
        body: JSON.stringify({})
      });

      setRunResult(result);
      await Promise.all([loadDashboard(), loadReports(), loadRuns()]);

      notify(
        `${result.run.failed} failed tests analysed · ${result.reports.length} reports generated`,
        'success'
      );
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      setRunning(false);
    }
  };

  const updateReport = async (id, updates) => {
    const { report } = await api(`/api/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });

    setReports(current => current.map(item => item.id === id ? report : item));
    setSelectedReport(report);
    await loadDashboard();
  };

  const approveReport = async (id) => {
    try {
      const { report } = await api(`/api/reports/${id}/approve`, {
        method: 'POST',
        body: JSON.stringify({})
      });

      setReports(current => current.map(item => item.id === id ? report : item));
      setSelectedReport(report);
      await loadDashboard();
      notify('Report approved and ready to share.', 'success');
    } catch (error) {
      notify(error.message, 'error');
    }
  };

  const deleteReport = async (id) => {
    if (!window.confirm('Delete this bug report permanently?')) return;

    try {
      await api(`/api/reports/${id}`, { method: 'DELETE' });
      setReports(current => current.filter(item => item.id !== id));
      setSelectedReport(null);
      await loadDashboard();
      notify('Bug report deleted.', 'success');
    } catch (error) {
      notify(error.message, 'error');
    }
  };

  const exportCsv = () => {
    const rows = [
      ['ID', 'Title', 'Test', 'Severity', 'Priority', 'Status', 'Category', 'Created'],
      ...reports.map(item => [
        item.id, item.title, item.testName, item.severity,
        item.priority, item.status, item.category, item.createdAt
      ])
    ];

    const csv = rows.map(row =>
      row.map(cell => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')
    ).join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');

    anchor.href = url;
    anchor.download = 'bugreport-ai-reports.csv';
    anchor.click();

    URL.revokeObjectURL(url);
  };

  const openReport = (report) => {
    setSelectedReport(report);
    setSidebarOpen(false);
    setNotificationsOpen(false);
  };

  const navTo = (page) => {
    setActivePage(page);
    setSidebarOpen(false);
    setRunDetail(null);
    setWorkspaceMenuOpen(false);
    setProfileMenuOpen(false);
    setTopProfileMenuOpen(false);
    setNotificationsOpen(false);
  };

  const notificationItems = useMemo(() => {
    const reportItems = (dashboard?.recentReports || []).map(report => ({
      key: `report-${report.id}`,
      kind: 'report',
      ref: report.id,
      title: report.title,
      description: `${report.severity} severity · ${report.status}`,
      date: report.createdAt,
      tone: report.severity === 'Critical' ? 'critical' :
        report.severity === 'High' ? 'high' :
        report.severity === 'Medium' ? 'medium' : 'low'
    }));

    const runItems = (runs || [])
      .filter(run => Number(run.failed) > 0)
      .map(run => ({
        key: `run-${run.id}`,
        kind: 'run',
        ref: run.id,
        title: `${run.failed} failed test${run.failed === 1 ? '' : 's'} detected`,
        description: `${run.id} · ${run.reportsGenerated || 0} report${run.reportsGenerated === 1 ? '' : 's'} generated`,
        date: run.startedAt,
        tone: 'info'
      }));

    return [...reportItems, ...runItems]
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
      .slice(0, 8);
  }, [dashboard, runs]);

  const unreadNotifications = notificationItems.filter(
    item => !seenNotifications.includes(item.key)
  ).length;

  const markAllNotificationsRead = () => {
    setSeenNotifications(current => [
      ...new Set([...current, ...notificationItems.map(item => item.key)])
    ]);
  };

  const openNotification = async (item) => {
    setSeenNotifications(current => [...new Set([...current, item.key])]);
    setNotificationsOpen(false);

    if (item.kind === 'report') {
      const report =
        reports.find(entry => entry.id === item.ref) ||
        dashboard?.recentReports?.find(entry => entry.id === item.ref);

      if (report) {
        openReport(report);
        return;
      }

      try {
        const data = await api(`/api/reports/${item.ref}`);
        openReport(data.report);
      } catch (error) {
        notify(error.message, 'error');
      }
      return;
    }

    const run =
      runs.find(entry => entry.id === item.ref) ||
      dashboard?.recentRuns?.find(entry => entry.id === item.ref);

    if (run) {
      setActivePage('runs');
      setSidebarOpen(false);
      setRunDetail(run);
    }
  };

  const totalReports = dashboard?.stats?.totalReports || 0;
  const activeLabel = NAV_ITEMS.find(item => item.id === activePage)?.label || 'Overview';

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      {sidebarOpen && (
        <button
          className="mobile-scrim"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-lockup">
          <div className="brand-mark"><Bug size={21} strokeWidth={2.3} /></div>
          <div className="brand-copy">
            <strong>bugreport<span>ai</span></strong>
            <small>QA INTELLIGENCE</small>
          </div>
          <button
            className="collapse-button"
            onClick={() => setSidebarCollapsed(value => !value)}
            title="Collapse sidebar"
          >
            <ChevronLeft size={16} />
          </button>
        </div>

        <div className="workspace-menu-anchor" ref={workspaceMenuRef}>
          <button
            type="button"
            className={`workspace-switcher ${workspaceMenuOpen ? 'is-open' : ''}`}
            onClick={() => {
              setWorkspaceMenuOpen(value => !value);
              setProfileMenuOpen(false);
              setTopProfileMenuOpen(false);
            }}
            aria-expanded={workspaceMenuOpen}
            aria-haspopup="true"
            title="Open workspace menu"
          >
            <div className="workspace-avatar">Q</div>
            <div className="workspace-info">
              <strong>QA Workspace</strong>
              <span>Personal workspace</span>
            </div>
            <ChevronDown size={15} className={workspaceMenuOpen ? 'menu-chevron-open' : ''} />
          </button>

          {workspaceMenuOpen && (
            <div className="workspace-popover control-popover" role="menu">
              <div className="popover-kicker">CURRENT WORKSPACE</div>
              <div className="workspace-popover-current">
                <span className="workspace-avatar">Q</span>
                <div>
                  <strong>QA Workspace</strong>
                  <small>Personal workspace</small>
                </div>
                <Badge tone="success" dot>Active</Badge>
              </div>
              <div className="popover-divider" />
              <div className="workspace-popover-note">
                This version runs as one local workspace. Test runs and reports are stored in the project’s local database.
              </div>
              <button type="button" className="popover-action" onClick={() => navTo('settings')}>
                <Settings size={15} /> Workspace settings <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>

        <nav className="side-nav">
          {['WORKSPACE', 'PREFERENCES'].map(section => (
            <div className="nav-section" key={section}>
              <span className="nav-section-label">{section}</span>
              {NAV_ITEMS.filter(item => item.section === section).map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    className={`nav-item ${activePage === item.id ? 'active' : ''}`}
                    onClick={() => navTo(item.id)}
                    title={item.label}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                    {item.id === 'reports' && totalReports > 0 && <em>{totalReports}</em>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <section className="ai-status-card" aria-label="AI analysis engine status">
            <div className="ai-status-top">
              <span className="ai-orb"><Sparkles size={14} /></span>
              <Badge
                tone={serviceError ? 'high' : health?.ok ? 'success' : 'neutral'}
                dot
              >
                {serviceError ? 'Offline' : health?.ok ? 'Online' : 'Checking'}
              </Badge>
            </div>

            <strong>AI analysis engine</strong>

            <p>
              {serviceError
                ? 'API server is unavailable. Check that the backend is running.'
                : health?.aiProvider === 'OpenAI'
                  ? 'OpenAI connected and ready.'
                  : health?.ok
                    ? 'Local analysis is active. No API key needed.'
                    : 'Checking the analysis service connection…'}
            </p>

            <button type="button" onClick={() => navTo('settings')}>
              Configure AI <ArrowRight size={13} />
            </button>
          </section>

          <div className="profile-menu-anchor" ref={profileMenuRef}>
            <button
              type="button"
              className="profile-row"
              onClick={() => {
                setProfileMenuOpen(value => !value);
                setTopProfileMenuOpen(false);
                setWorkspaceMenuOpen(false);
              }}
              aria-expanded={profileMenuOpen}
              aria-haspopup="true"
              title="Open administrator menu"
            >
              <span className="profile-avatar">QA</span>
              <span className="profile-copy">
                <strong>QA Administrator</strong>
                <span>Workspace owner</span>
              </span>
              <MoreHorizontal size={18} />
            </button>

            {profileMenuOpen && (
              <div className="profile-popover control-popover" role="menu">
                <div className="profile-popover-heading">
                  <span className="profile-avatar">QA</span>
                  <div>
                    <strong>QA Administrator</strong>
                    <small>Local workspace owner</small>
                  </div>
                </div>
                <div className="popover-divider" />
                <div className="profile-session-note">
                  <span className="session-dot" />
                  Local demo session · Authentication is not enabled
                </div>
                <button type="button" className="popover-action" onClick={() => navTo('settings')}>
                  <Settings size={15} /> Workspace settings <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  className="popover-action"
                  onClick={() => {
                    setTopProfileMenuOpen(false);
                    setProfileMenuOpen(false);
                    refreshAll({ announce: true });
                  }}
                >
                  <RefreshCw size={15} /> Refresh workspace <ChevronRight size={14} />
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu icon-button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div className="breadcrumbs">
              <span>Workspace</span>
              <ChevronRight size={14} />
              <strong>{activeLabel}</strong>
            </div>
          </div>

          <div className="topbar-right">
            <div
              className={`system-indicator ${
                serviceError ? 'system-offline' : health?.ok ? 'system-online' : 'system-checking'
              }`}
              title={serviceError || 'Backend health status'}
            >
              <span className="live-dot" />
              {serviceError
                ? 'Service connection issue'
                : health?.ok
                  ? 'API server connected'
                  : 'Checking services…'}
            </div>

            <button
              type="button"
              className="icon-button top-refresh"
              onClick={() => refreshAll({ announce: true })}
              title="Refresh workspace data"
              aria-label="Refresh workspace data"
              disabled={refreshing}
            >
              <RefreshCw className={refreshing ? 'control-spin' : ''} size={17} />
            </button>

            <div className="top-control-anchor" ref={notificationsMenuRef}>
              <button
                type="button"
                className="icon-button notification-button"
                title="Notifications"
                aria-label={`Notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ''}`}
                aria-expanded={notificationsOpen}
                aria-haspopup="true"
                onClick={() => {
                  setNotificationsOpen(value => !value);
                  setProfileMenuOpen(false);
                  setTopProfileMenuOpen(false);
                  setWorkspaceMenuOpen(false);
                }}
              >
                <Bell size={17} />
                {unreadNotifications > 0 && <i />}
              </button>

              {notificationsOpen && (
                <div className="notifications-popover control-popover" role="dialog" aria-label="Recent notifications">
                  <div className="notifications-heading">
                    <div>
                      <strong>Notifications</strong>
                      <span>Recent test activity and bug reports</span>
                    </div>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      disabled={unreadNotifications === 0}
                    >
                      Mark all read
                    </button>
                  </div>

                  <div className="popover-divider" />

                  {notificationItems.length ? (
                    <div className="notifications-list">
                      {notificationItems.map(item => (
                        <button
                          type="button"
                          key={item.key}
                          className={`notification-item ${
                            seenNotifications.includes(item.key) ? 'is-read' : 'is-unread'
                          }`}
                          onClick={() => openNotification(item)}
                        >
                          <span className={`notification-item-icon ${item.kind === 'run' ? 'run-notification-icon' : ''}`}>
                            {item.kind === 'run' ? <Activity size={15} /> : <Bug size={15} />}
                          </span>
                          <span className="notification-item-copy">
                            <strong>{item.title}</strong>
                            <small>{item.description}</small>
                            <time>{formatDate(item.date)}</time>
                          </span>
                          {!seenNotifications.includes(item.key) && <i className="notification-unread-dot" />}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="notifications-empty">
                      <Bell size={20} />
                      <strong>You’re all caught up</strong>
                      <span>New test failures and generated reports will appear here.</span>
                    </div>
                  )}

                  <div className="notifications-footer">
                    <button type="button" onClick={() => navTo('runs')}>
                      View test executions <ArrowRight size={13} />
                    </button>
                    <button type="button" onClick={() => navTo('reports')}>
                      View reports <ArrowRight size={13} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="top-control-anchor" ref={topProfileMenuRef}>
              <button
                type="button"
                className="top-avatar top-avatar-button"
                onClick={() => {
                  setTopProfileMenuOpen(value => !value);
                  setProfileMenuOpen(false);
                  setNotificationsOpen(false);
                  setWorkspaceMenuOpen(false);
                }}
                aria-label="Open QA Administrator menu"
                aria-expanded={topProfileMenuOpen}
              >
                QA
              </button>

              {topProfileMenuOpen && (
                <div className="top-profile-popover control-popover" role="menu">
                  <div className="profile-popover-heading">
                    <span className="profile-avatar">QA</span>
                    <div>
                      <strong>QA Administrator</strong>
                      <small>Local workspace owner</small>
                    </div>
                  </div>
                  <div className="popover-divider" />
                  <div className="profile-session-note">
                    <span className="session-dot" />
                    Local demo session · Authentication is not enabled
                  </div>
                  <button type="button" className="popover-action" onClick={() => navTo('settings')}>
                    <Settings size={15} /> Workspace settings <ChevronRight size={14} />
                  </button>
                  <button
                    type="button"
                    className="popover-action"
                    onClick={() => {
                      setTopProfileMenuOpen(false);
                      setProfileMenuOpen(false);
                      refreshAll({ announce: true });
                    }}
                  >
                    <RefreshCw size={15} /> Refresh workspace <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="page-content">
          {activePage === 'overview' && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow"><span className="eyebrow-line" /> QUALITY ENGINEERING OVERVIEW</div>
                  <h1>Good afternoon, team <span className="wave">✳</span></h1>
                  <p>Here’s what’s happening across your automated testing workspace.</p>
                </div>
                <div className="heading-actions">
                  <button
                    className="button button-secondary"
                    onClick={() => window.open('/demo', '_blank', 'noopener,noreferrer')}
                  >
                    <ExternalLink size={15} /> Open demo app
                  </button>
                  <button className="button button-primary" onClick={runTests} disabled={running}>
                    <Play size={15} fill="currentColor" />
                    {running ? 'Running tests…' : 'Run test suite'}
                  </button>
                </div>
              </div>

              {running && (
                <div className="run-progress">
                  <div className="run-progress-icon"><LoaderCircle className="spin" size={18} /></div>
                  <div>
                    <strong>Executing Playwright demo suite</strong>
                    <span>Launching Chromium, collecting test evidence and analysing failures…</span>
                  </div>
                  <div className="progress-track"><i /></div>
                </div>
              )}

              {runResult && (
                <div className="run-result-banner">
                  <div className="run-result-icon"><CheckCircle2 size={19} /></div>
                  <div>
                    <strong>Test execution completed</strong>
                    <span>{runResult.run.passed} passed · {runResult.run.failed} failed · {runResult.reports.length} bug reports generated</span>
                  </div>
                  <button onClick={() => { navTo('runs'); setRunDetail(runResult.run); }}>
                    View run <ArrowRight size={14} />
                  </button>
                  <button className="banner-close" onClick={() => setRunResult(null)}>
                    <X size={16} />
                  </button>
                </div>
              )}

              <div className="metrics-grid">
                <MetricCard label="Total test runs" value={dashboard?.stats?.totalRuns ?? '0'} helper="All recorded executions" icon={Activity} tone="blue" />
                <MetricCard label="Tests executed" value={dashboard?.stats?.testsExecuted ?? '0'} helper="Across every test run" icon={Gauge} tone="purple" />
                <MetricCard label="Failed tests" value={dashboard?.stats?.failed ?? '0'} helper="Failures detected" icon={AlertTriangle} tone="red" />
                <MetricCard label="Bug reports" value={dashboard?.stats?.totalReports ?? '0'} helper={`${dashboard?.stats?.openReports ?? 0} awaiting review`} icon={FileCheck2} tone="orange" />
              </div>

              <div className="dashboard-grid">
                <section className="panel chart-panel">
                  <div className="panel-heading">
                    <div>
                      <span className="eyebrow">TEST HEALTH</span>
                      <h2>Failure activity</h2>
                      <p>Failed test cases from your latest executions</p>
                    </div>
                    <div className="chart-legend">
                      <span><i className="legend-dot orange" /> Test failures</span>
                      <span className="period-chip">Last 7 days</span>
                    </div>
                  </div>

                  <div className="chart-area">
                    {(dashboard?.trend || []).some(item => item.failures > 0) ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={dashboard.trend} margin={{ top: 12, right: 8, left: -18, bottom: 0 }}>
                          <defs>
                            <linearGradient id="failureFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#f28a2e" stopOpacity={0.22} />
                              <stop offset="95%" stopColor="#f28a2e" stopOpacity={0.01} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#edf0f4" />
                          <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#929cad', fontSize: 11 }} dy={10} />
                          <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#929cad', fontSize: 11 }} />
                          <Tooltip contentStyle={{ border: '1px solid #e8ecf2', borderRadius: 12, boxShadow: '0 8px 28px #17203312' }} />
                          <Area type="monotone" dataKey="failures" stroke="#ef8b35" strokeWidth={2.5} fill="url(#failureFill)" activeDot={{ r: 5, strokeWidth: 0, fill: '#ef8b35' }} />
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="chart-empty">
                        <div>
                          <TrendingUp size={24} />
                          <strong>No test activity yet</strong>
                          <span>Run the demo suite to start building your quality trend.</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="chart-footer">
                    <span><strong>{dashboard?.stats?.passed ?? 0}</strong> passed tests</span>
                    <span><strong>{dashboard?.stats?.failed ?? 0}</strong> failed tests</span>
                    <span>
                      <strong>
                        {dashboard?.stats?.testsExecuted
                          ? `${Math.round((dashboard.stats.passed / dashboard.stats.testsExecuted) * 100)}%`
                          : '—'}
                      </strong> pass rate
                    </span>
                  </div>
                </section>

                <section className="panel severity-panel">
                  <div className="panel-heading">
                    <div>
                      <span className="eyebrow">ISSUE BREAKDOWN</span>
                      <h2>By severity</h2>
                      <p>Distribution of generated bug reports</p>
                    </div>
                    <button className="more-button" onClick={() => navTo('reports')}>
                      <MoreHorizontal size={18} />
                    </button>
                  </div>

                  <div className="severity-chart-wrap">
                    <div className="severity-donut">
                      {dashboard?.severityCounts?.some(item => item.value > 0) ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={dashboard.severityCounts}
                              dataKey="value"
                              nameKey="name"
                              innerRadius="68%"
                              outerRadius="92%"
                              paddingAngle={3}
                              stroke="none"
                            >
                              {dashboard.severityCounts.map((entry, index) => (
                                <Cell key={entry.name} fill={['#e45454', '#ed8e37', '#e9bb55', '#51aa87'][index]} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      ) : <div className="donut-placeholder" />}
                      <div className="donut-center">
                        <strong>{dashboard?.stats?.totalReports ?? 0}</strong>
                        <span>Total issues</span>
                      </div>
                    </div>
                  </div>

                  <div className="severity-legend">
                    {(dashboard?.severityCounts || []).map((item, index) => (
                      <div key={item.name}>
                        <span><i style={{ background: ['#e45454', '#ed8e37', '#e9bb55', '#51aa87'][index] }} />{item.name}</span>
                        <strong>{item.value}</strong>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <section className="panel recent-panel">
                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">LATEST FINDINGS</span>
                    <h2>Recent bug reports</h2>
                    <p>AI-generated reports from your latest failed executions</p>
                  </div>
                  <button className="text-button" onClick={() => navTo('reports')}>
                    View all reports <ArrowRight size={14} />
                  </button>
                </div>

                {dashboard?.recentReports?.length ? (
                  <div className="report-list">
                    {dashboard.recentReports.map(report => (
                      <ReportRow key={report.id} report={report} onOpen={openReport} />
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon={Bug}
                    title="No bug reports yet"
                    description="Run the demo test suite and BugReport AI will turn failed tests into structured reports."
                    action={
                      <button className="button button-primary button-small" onClick={runTests} disabled={running}>
                        <Play size={14} /> Run your first test
                      </button>
                    }
                  />
                )}
              </section>

              <div className="bottom-note">
                <div><Sparkles size={16} /><span>AI-assisted reporting, with a human in the loop.</span></div>
                <button onClick={() => navTo('settings')}>How it works <ArrowRight size={13} /></button>
              </div>
            </>
          )}

          {activePage === 'reports' && (
            <>
              <div className="page-heading compact-heading">
                <div>
                  <div className="eyebrow"><span className="eyebrow-line" /> ISSUE MANAGEMENT</div>
                  <h1>Bug reports</h1>
                  <p>Review, refine and share issues identified by your automated tests.</p>
                </div>
                <div className="heading-actions">
                  <button className="button button-secondary" onClick={exportCsv}>
                    <Download size={15} /> Export CSV
                  </button>
                  <a className="button button-primary" href="/api/export/reports" download>
                    <FileJson2 size={15} /> Export JSON
                  </a>
                </div>
              </div>

              <div className="filter-toolbar">
                <div className="search-box">
                  <Search size={17} />
                  <input
                    placeholder="Search by title, ID or test name…"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                  <kbd>⌘ K</kbd>
                </div>

                <div className="filter-control">
                  <ListFilter size={15} />
                  <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                    <option>All</option>
                    {['Open', 'In review', 'Approved', 'Resolved', 'Rejected'].map(value => <option key={value}>{value}</option>)}
                  </select>
                </div>

                <div className="filter-control">
                  <Filter size={15} />
                  <select value={severityFilter} onChange={e => setSeverityFilter(e.target.value)}>
                    <option>All</option>
                    {['Critical', 'High', 'Medium', 'Low'].map(value => <option key={value}>{value}</option>)}
                  </select>
                </div>

                <div className="filter-control priority-filter">
                  <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)}>
                    <option>All</option>
                    {['P0', 'P1', 'P2', 'P3'].map(value => <option key={value}>{value}</option>)}
                  </select>
                </div>
              </div>

              <div className="results-caption">
                <span>Showing <strong>{filteredCount}</strong> {filteredCount === 1 ? 'report' : 'reports'}</span>
                <button onClick={() => {
                  setSearch('');
                  setStatusFilter('All');
                  setSeverityFilter('All');
                  setPriorityFilter('All');
                }}>
                  Clear filters
                </button>
              </div>

              <section className="panel reports-table-panel">
                <div className="table-header">
                  <span>BUG REPORT</span><span>SEVERITY</span><span>STATUS</span><span>UPDATED</span><span />
                </div>

                {reports.length ? reports.map(report => (
                  <button className="table-report-row" key={report.id} onClick={() => openReport(report)}>
                    <div className="table-report-name">
                      <span className="table-bug-icon"><Bug size={16} /></span>
                      <div>
                        <strong>{report.title}</strong>
                        <span>{report.id} <i>·</i> {report.testName}</span>
                      </div>
                    </div>
                    <div>
                      <Badge
                        tone={report.severity === 'Critical' ? 'critical' : report.severity === 'High' ? 'high' : report.severity === 'Medium' ? 'medium' : 'low'}
                        dot
                      >
                        {report.severity}
                      </Badge>
                    </div>
                    <div>
                      <Badge tone={report.status === 'Approved' || report.status === 'Resolved' ? 'success' : report.status === 'In review' ? 'info' : 'neutral'}>
                        {report.status}
                      </Badge>
                    </div>
                    <span className="table-date">{formatDate(report.updatedAt || report.createdAt)}</span>
                    <ChevronRight size={16} className="row-chevron" />
                  </button>
                )) : (
                  <EmptyState
                    icon={Search}
                    title="No matching reports"
                    description="Try changing the search term or clearing one of the filters."
                  />
                )}
              </section>
            </>
          )}

          {activePage === 'runs' && (
            <>
              <div className="page-heading compact-heading">
                <div>
                  <div className="eyebrow"><span className="eyebrow-line" /> AUTOMATION ACTIVITY</div>
                  <h1>Test executions</h1>
                  <p>See every run, inspect individual test results and trace generated reports.</p>
                </div>
                <div className="heading-actions">
                  <button className="button button-primary" onClick={runTests} disabled={running}>
                    <Play size={15} fill="currentColor" /> {running ? 'Running…' : 'Run demo suite'}
                  </button>
                </div>
              </div>

              {running && (
                <div className="run-progress">
                  <div className="run-progress-icon"><LoaderCircle className="spin" size={18} /></div>
                  <div>
                    <strong>Playwright suite is running</strong>
                    <span>Chromium is executing the sample scenarios.</span>
                  </div>
                  <div className="progress-track"><i /></div>
                </div>
              )}

              <div className="run-summary-strip">
                <div><span>Total executions</span><strong>{runs.length}</strong></div>
                <div><span>Tests executed</span><strong>{runs.reduce((sum, run) => sum + run.total, 0)}</strong></div>
                <div><span>Passed</span><strong className="text-green">{runs.reduce((sum, run) => sum + run.passed, 0)}</strong></div>
                <div><span>Failed</span><strong className="text-red">{runs.reduce((sum, run) => sum + run.failed, 0)}</strong></div>
              </div>

              <div className="runs-list">
                {runs.length ? runs.map(run => (
                  <section className={`panel run-card ${runDetail?.id === run.id ? 'run-card-active' : ''}`} key={run.id}>
                    <button
                      className="run-card-head"
                      onClick={() => setRunDetail(current => current?.id === run.id ? null : run)}
                    >
                      <div className="run-status-icon"><Activity size={18} /></div>
                      <div className="run-card-title">
                        <strong>{run.id}</strong>
                        <span>{formatDate(run.startedAt)} <i>·</i> {formatDuration(run.durationMs)}</span>
                      </div>
                      <div className="run-pills">
                        <Badge tone="success"><Check size={12} /> {run.passed} passed</Badge>
                        <Badge tone={run.failed ? 'high' : 'neutral'}><AlertCircle size={12} /> {run.failed} failed</Badge>
                        <Badge tone="info">{run.reportsGenerated} reports</Badge>
                      </div>
                      <ChevronDown className={runDetail?.id === run.id ? 'rotate-chevron' : ''} size={18} />
                    </button>

                    {runDetail?.id === run.id && (
                      <div className="run-expanded">
                        <div className="run-expanded-heading">
                          <strong>Test results</strong>
                          <span>{run.total} scenarios · Chromium</span>
                        </div>
                        {run.results.map((result, index) => (
                          <div className="test-result-row" key={`${result.name}-${index}`}>
                            <span className={`test-status-dot ${result.status}`} />
                            <div>
                              <strong>{result.name}</strong>
                              <span>{result.status === 'failed' ? result.error : result.actual}</span>
                            </div>
                            <span className="test-duration">{formatDuration(result.durationMs)}</span>
                            <Badge tone={result.status === 'passed' ? 'success' : 'high'}>{result.status}</Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )) : (
                  <section className="panel">
                    <EmptyState
                      icon={Activity}
                      title="No test executions yet"
                      description="Your Playwright test run history will appear here."
                      action={
                        <button className="button button-primary button-small" onClick={runTests}>
                          <Play size={14} /> Run demo suite
                        </button>
                      }
                    />
                  </section>
                )}
              </div>
            </>
          )}

          {activePage === 'settings' && (
            <>
              <div className="page-heading compact-heading">
                <div>
                  <div className="eyebrow"><span className="eyebrow-line" /> WORKSPACE CONFIGURATION</div>
                  <h1>Settings</h1>
                  <p>Manage your AI analysis mode and understand how the reporting pipeline works.</p>
                </div>
              </div>

              <div className="settings-grid">
                <section className="panel settings-panel">
                  <div className="settings-title">
                    <div className="settings-icon orange-bg"><Sparkles size={19} /></div>
                    <div>
                      <h2>AI analysis engine</h2>
                      <p>Choose how failed test evidence is converted into bug reports.</p>
                    </div>
                  </div>

                  <div className="ai-mode-card">
                    <div className="ai-mode-status">
                      <span className={`ai-status-dot ${serviceError ? 'ai-status-dot-offline' : health?.ok ? '' : 'ai-status-dot-checking'}`} />
                      <div>
                        <strong>{serviceError ? 'Unavailable' : health?.aiProvider || 'Checking…'}</strong>
                        <span>
                          {serviceError
                            ? 'API server connection is unavailable'
                            : health?.aiProvider === 'OpenAI'
                              ? 'External AI provider connected'
                              : health?.ok
                                ? 'Built-in rule-based analysis is active'
                                : 'Checking the backend connection'}
                        </span>
                      </div>
                      <Badge tone={serviceError ? 'high' : health?.ok ? 'success' : 'neutral'}>
                        {serviceError ? 'Unavailable' : health?.ok ? 'Active' : 'Checking'}
                      </Badge>
                    </div>

                    <p>
                      {health?.aiProvider === 'OpenAI'
                        ? `Model: ${health?.model || 'Configured model'}`
                        : 'The project works without an API key. Local rules classify common failures and generate structured reports. Add an OpenAI key to enable richer natural-language analysis.'}
                    </p>
                  </div>

                  <div className="settings-instructions">
                    <strong>Enable OpenAI analysis (optional)</strong>
                    <ol>
                      <li>Stop the development server.</li>
                      <li>Copy <code>.env.example</code> to <code>.env</code> in the project root.</li>
                      <li>Set <code>AI_PROVIDER=openai</code>, add <code>AI_API_KEY</code> and optionally set <code>AI_MODEL</code>.</li>
                      <li>Restart the server. Your key remains on the backend.</li>
                    </ol>
                  </div>

                  <div className="settings-footnote">
                    <ShieldCheck size={16} />
                    <span>API keys are read server-side and are never requested by the browser UI.</span>
                  </div>
                </section>

                <section className="panel settings-panel">
                  <div className="settings-title">
                    <div className="settings-icon blue-bg"><WorkflowIcon /></div>
                    <div>
                      <h2>How the pipeline works</h2>
                      <p>From browser failure to reviewed bug report.</p>
                    </div>
                  </div>

                  <div className="pipeline-list">
                    {[
                      { icon: Play, title: 'Playwright execution', desc: 'Runs five repeatable browser scenarios against the bundled QA Sandbox.' },
                      { icon: Activity, title: 'Failure collection', desc: 'Captures assertion details, browser context, stack trace and screenshots.' },
                      { icon: Sparkles, title: 'AI analysis', desc: 'Classifies likely failure type and drafts a structured report.' },
                      { icon: FileCheck2, title: 'Human review', desc: 'Edit, approve, reject or export reports before sharing.' }
                    ].map((step, index) => {
                      const Icon = step.icon;
                      return (
                        <div className="pipeline-step" key={step.title}>
                          <div className="pipeline-icon"><Icon size={16} /></div>
                          <div><strong>{step.title}</strong><span>{step.desc}</span></div>
                          {index < 3 && <div className="pipeline-connector" />}
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="panel settings-panel environment-panel">
                  <div className="settings-title">
                    <div className="settings-icon green-bg"><Code2 size={19} /></div>
                    <div>
                      <h2>Environment</h2>
                      <p>Current application status and local services.</p>
                    </div>
                  </div>

                  <div className="environment-rows">
                    <div>
                      <span>API server</span>
                      <Badge tone={serviceError ? 'high' : health?.ok ? 'success' : 'neutral'} dot>
                        {serviceError ? 'Unavailable' : health?.ok ? 'Connected' : 'Checking…'}
                      </Badge>
                    </div>
                    <div><span>AI analysis</span><strong>{serviceError ? 'Unavailable' : health?.aiProvider || 'Checking…'}</strong></div>
                    <div><span>Browser automation</span><strong>Playwright / Chromium</strong></div>
                    <div><span>Data storage</span><strong>Local JSON database</strong></div>
                    <div>
                      <span>Demo application</span>
                      <a href="/demo" target="_blank" rel="noreferrer">Open sandbox <ExternalLink size={12} /></a>
                    </div>
                  </div>
                </section>
              </div>
            </>
          )}

          <footer className="app-footer">
            <span>BugReport AI <b>v1.0.0</b></span>
            <span>Built for clearer bugs and faster fixes <span className="footer-heart">✦</span></span>
            <a href="/demo" target="_blank" rel="noreferrer">QA Sandbox <ExternalLink size={11} /></a>
          </footer>
        </div>
      </main>

      <ReportModal
        report={selectedReport}
        onClose={() => setSelectedReport(null)}
        onUpdate={updateReport}
        onApprove={approveReport}
        onDelete={deleteReport}
        notify={notify}
      />

      {toast && (
        <div className={`toast toast-${toast.type}`}>
          <span>
            {toast.type === 'success'
              ? <CheckCircle2 size={17} />
              : toast.type === 'error'
                ? <AlertCircle size={17} />
                : <CircleHelp size={17} />}
          </span>
          {toast.message}
          <button onClick={() => setToast(null)}><X size={14} /></button>
        </div>
      )}
    </div>
  );
}

function WorkflowIcon() {
  return <Zap size={19} />;
}

export default App;
