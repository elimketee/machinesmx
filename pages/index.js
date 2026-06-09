import { useState, useEffect, useCallback } from 'react'
import Head from 'next/head'

const SITES = ['Nogales', 'Tucson', 'Philippines']
const PRIORITIES = ['Critical', 'High', 'Medium', 'Low']
const STATUSES = ['Open', 'In Progress', 'Resolved']

const PRIORITY_COLORS = {
  Critical: { bg: '#FCEBEB', color: '#A32D2D' },
  High: { bg: '#FAEEDA', color: '#854F0B' },
  Medium: { bg: '#E6F1FB', color: '#185FA5' },
  Low: { bg: '#EAF3DE', color: '#3B6D11' },
}
const STATUS_COLORS = {
  Open: { bg: '#FAEEDA', color: '#854F0B' },
  'In Progress': { bg: '#E6F1FB', color: '#185FA5' },
  Resolved: { bg: '#EAF3DE', color: '#3B6D11' },
}
const SITE_COLORS = {
  Nogales: { bg: '#EEEDFE', color: '#3C3489' },
  Tucson: { bg: '#E1F5EE', color: '#085041' },
  Philippines: { bg: '#FBEAF0', color: '#72243E' },
}

function Badge({ label, map }) {
  const style = map[label] || { bg: '#eee', color: '#333' }
  return (
    <span style={{
      background: style.bg, color: style.color,
      fontSize: 11, padding: '2px 8px', borderRadius: 20, fontWeight: 500, whiteSpace: 'nowrap'
    }}>{label}</span>
  )
}

function BarChart({ data, color }) {
  const max = Math.max(1, ...Object.values(data))
  return (
    <div>
      {Object.entries(data).map(([label, count]) => (
        <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 7 }}>
          <span style={{ width: 90, fontSize: 12, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
          <div style={{ flex: 1, background: 'var(--bg-secondary)', borderRadius: 4, height: 16 }}>
            <div style={{ width: `${Math.round(count / max * 100)}%`, height: '100%', borderRadius: 4, background: typeof color === 'object' ? (color[label] || '#888') : color, transition: 'width .3s' }} />
          </div>
          <span style={{ width: 20, textAlign: 'right', fontSize: 12, color: 'var(--text-secondary)' }}>{count}</span>
        </div>
      ))}
    </div>
  )
}

export default function App() {
  const [tab, setTab] = useState('log')
  const [issues, setIssues] = useState([])
  const [techs, setTechs] = useState([])
  const [settings, setSettings] = useState({ slack: '', email: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notif, setNotif] = useState(null)
  const [detail, setDetail] = useState(null)
  const [newTech, setNewTech] = useState('')

  // filters
  const [filSite, setFilSite] = useState('')
  const [filPriority, setFilPriority] = useState('')
  const [filStatus, setFilStatus] = useState('')
  const [filSearch, setFilSearch] = useState('')
  const [repSite, setRepSite] = useState('')

  // form
  const [form, setForm] = useState({ site: 'Nogales', machine: '', tech: '', priority: '', status: 'Open', desc: '', downtime: '', rootcause: '', resolution: '' })
  const [formMsg, setFormMsg] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    const [i, t, s] = await Promise.all([
      fetch('/api/issues').then(r => r.json()),
      fetch('/api/techs').then(r => r.json()),
      fetch('/api/settings').then(r => r.json()),
    ])
    setIssues(i)
    setTechs(t)
    setSettings(s)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  // poll every 30s for real-time feel
  useEffect(() => {
    const iv = setInterval(() => fetch('/api/issues').then(r => r.json()).then(setIssues), 30000)
    return () => clearInterval(iv)
  }, [])

  const ff = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const submitIssue = async () => {
    if (!form.machine.trim() || !form.priority) {
      setFormMsg({ type: 'error', text: 'Machine ID and priority are required.' })
      return
    }
    setSaving(true)
    const res = await fetch('/api/issues', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, downtime: parseFloat(form.downtime) || 0 })
    })
    const issue = await res.json()
    setIssues(prev => [issue, ...prev])
    if (form.priority === 'Critical') fireCriticalAlert(issue)
    setForm({ site: form.site, machine: '', tech: '', priority: '', status: 'Open', desc: '', downtime: '', rootcause: '', resolution: '' })
    setFormMsg({ type: 'success', text: 'Issue logged successfully.' })
    setSaving(false)
    setTimeout(() => setFormMsg(null), 3000)
  }

  const fireCriticalAlert = (issue) => {
    setNotif(`CRITICAL: ${issue.machine} (${issue.site}) — assigned to ${issue.tech || 'unassigned'}`)
    setTimeout(() => setNotif(null), 8000)
    if (settings.slack) {
      fetch(settings.slack, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: `🚨 *CRITICAL machine issue* — *${issue.machine}* (${issue.site})\nTech: ${issue.tech || 'unassigned'}\n${issue.desc}` })
      }).catch(() => {})
    }
  }

  const updateStatus = async (id, status) => {
    setIssues(prev => prev.map(i => i.id === id ? { ...i, status } : i))
    await fetch('/api/issues', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status })
    })
  }

  const deleteIssue = async (id) => {
    if (!confirm('Delete this issue?')) return
    setIssues(prev => prev.filter(i => i.id !== id))
    setDetail(null)
    await fetch(`/api/issues?id=${id}`, { method: 'DELETE' })
  }

  const saveSettings = async () => {
    await fetch('/api/settings', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings)
    })
    setFormMsg({ type: 'success', text: 'Settings saved.' })
    setTimeout(() => setFormMsg(null), 2000)
  }

  const addTech = async () => {
    if (!newTech.trim() || techs.includes(newTech.trim())) return
    const updated = [...techs, newTech.trim()]
    setTechs(updated)
    setNewTech('')
    await fetch('/api/techs', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated)
    })
  }

  const removeTech = async (t) => {
    const updated = techs.filter(x => x !== t)
    setTechs(updated)
    await fetch('/api/techs', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated)
    })
  }

  const exportCSV = () => {
    const data = issues.filter(i => !repSite || i.site === repSite)
    const headers = ['ID', 'Date', 'Site', 'Machine', 'Technician', 'Priority', 'Status', 'Downtime (hrs)', 'Description', 'Root Cause', 'Resolution']
    const rows = data.map(i => [i.id, i.date, i.site, i.machine, i.tech, i.priority, i.status, i.downtime || 0,
      `"${(i.desc || '').replace(/"/g, '""')}"`, `"${(i.rootcause || '').replace(/"/g, '""')}"`, `"${(i.resolution || '').replace(/"/g, '""')}"`])
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = `machine_issues_${repSite || 'all'}_${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
  }

  const filtered = issues.filter(i => {
    if (filSite && i.site !== filSite) return false
    if (filPriority && i.priority !== filPriority) return false
    if (filStatus && i.status !== filStatus) return false
    if (filSearch) {
      const q = filSearch.toLowerCase()
      if (!i.machine.toLowerCase().includes(q) && !(i.tech || '').toLowerCase().includes(q)) return false
    }
    return true
  })

  const repData = issues.filter(i => !repSite || i.site === repSite)
  const priCount = Object.fromEntries(PRIORITIES.map(p => [p, repData.filter(i => i.priority === p).length]))
  const priColors = { Critical: '#E24B4A', High: '#EF9F27', Medium: '#378ADD', Low: '#639922' }
  const machineCount = {}
  repData.forEach(i => machineCount[i.machine] = (machineCount[i.machine] || 0) + 1)
  const topMachines = Object.fromEntries(Object.entries(machineCount).sort((a, b) => b[1] - a[1]).slice(0, 6))
  const techCount = {}
  repData.forEach(i => i.tech && (techCount[i.tech] = (techCount[i.tech] || 0) + 1))
  const topTechs = Object.fromEntries(Object.entries(techCount).sort((a, b) => b[1] - a[1]).slice(0, 6))
  const siteCount = Object.fromEntries(SITES.map(s => [s, repData.filter(i => i.site === s).length]))
  const siteColors = { Nogales: '#7F77DD', Tucson: '#1D9E75', Philippines: '#D4537E' }
  const totalDowntime = repData.reduce((s, i) => s + (i.downtime || 0), 0)

  const s = { /* inline styles object */
    page: { fontFamily: 'system-ui, -apple-system, sans-serif', maxWidth: 860, margin: '0 auto', padding: '1.5rem 1rem', color: 'var(--text-primary)' },
    heading: { fontSize: 18, fontWeight: 600, marginBottom: '1.25rem', color: 'var(--text-primary)' },
    tabs: { display: 'flex', gap: 4, borderBottom: '1px solid var(--border)', marginBottom: '1.5rem' },
    tab: (active) => ({ padding: '8px 16px', fontSize: 14, cursor: 'pointer', border: 'none', background: 'none', fontFamily: 'inherit', borderBottom: active ? '2px solid var(--text-primary)' : '2px solid transparent', color: active ? 'var(--text-primary)' : 'var(--text-secondary)', fontWeight: active ? 500 : 400, marginBottom: -1 }),
    card: { background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, padding: '1rem 1.25rem', marginBottom: 12 },
    label: { fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 3 },
    input: { width: '100%', fontSize: 13, padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-card)', color: 'var(--text-primary)', fontFamily: 'inherit', boxSizing: 'border-box' },
    btn: { padding: '7px 16px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' },
    btnPrimary: { padding: '7px 18px', border: 'none', borderRadius: 8, background: 'var(--text-primary)', color: 'var(--bg)', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', fontWeight: 500 },
    grid2: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 },
    grid4: { display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginBottom: '1.25rem' },
    metricCard: { background: 'var(--bg-secondary)', borderRadius: 8, padding: '0.9rem', textAlign: 'center' },
    metricLabel: { fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 },
    metricValue: { fontSize: 22, fontWeight: 600 },
    formGroup: { marginBottom: 10 },
    filterRow: { display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' },
    filterSelect: { fontSize: 12, padding: '5px 8px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-card)', color: 'var(--text-primary)', fontFamily: 'inherit', maxWidth: 150 },
  }

  return (
    <>
      <Head>
        <title>Machine Issue Tracker — RespiraSource</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <style>{`
        :root {
          --bg: #ffffff; --bg-secondary: #f5f5f4; --bg-card: #ffffff;
          --text-primary: #1a1a1a; --text-secondary: #6b7280;
          --border: #e5e7eb;
        }
        @media (prefers-color-scheme: dark) {
          :root {
            --bg: #111110; --bg-secondary: #1c1c1a; --bg-card: #1c1c1a;
            --text-primary: #f5f5f4; --text-secondary: #9ca3af;
            --border: #2d2d2b;
          }
        }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: var(--bg); }
        input, select, textarea { outline: none; }
        input:focus, select:focus, textarea:focus { border-color: #888 !important; }
        button:hover { opacity: 0.85; }
        table { border-collapse: collapse; width: 100%; }
      `}</style>

      <div style={s.page}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
          <div>
            <h1 style={{ fontSize: 20, fontWeight: 600, color: 'var(--text-primary)' }}>Machine Issue Tracker</h1>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>RespiraSource — Nogales · Tucson · Philippines</p>
          </div>
          {loading && <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Loading…</span>}
        </div>

        {notif && (
          <div style={{ background: '#FCEBEB', border: '1px solid #F7C1C1', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: 13, color: '#A32D2D', display: 'flex', alignItems: 'center', gap: 8 }}>
            ⚠️ {notif}
            {settings.email && (
              <a href={`mailto:${settings.email}?subject=CRITICAL Machine Issue&body=${encodeURIComponent(notif)}`}
                style={{ marginLeft: 'auto', fontSize: 12, color: '#A32D2D' }}>Send email →</a>
            )}
          </div>
        )}

        <div style={s.tabs}>
          {[['log', '+ Log'], ['issues', '≡ Issues'], ['report', '▦ Report'], ['settings', '⚙ Settings']].map(([id, label]) => (
            <button key={id} style={s.tab(tab === id)} onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>

        {/* LOG TAB */}
        {tab === 'log' && (
          <div>
            <div style={s.grid2}>
              <div style={s.formGroup}>
                <label style={s.label}>Site</label>
                <select style={s.input} value={form.site} onChange={e => ff('site', e.target.value)}>
                  {SITES.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div style={s.formGroup}>
                <label style={s.label}>Machine ID / Name *</label>
                <input style={s.input} value={form.machine} onChange={e => ff('machine', e.target.value)} placeholder="e.g. INJ-01, Sealer Line 2" />
              </div>
              <div style={s.formGroup}>
                <label style={s.label}>Assigned technician</label>
                {techs.length ? (
                  <select style={s.input} value={form.tech} onChange={e => ff('tech', e.target.value)}>
                    <option value="">Select technician…</option>
                    {techs.map(t => <option key={t}>{t}</option>)}
                  </select>
                ) : (
                  <input style={s.input} value={form.tech} onChange={e => ff('tech', e.target.value)} placeholder="Full name" />
                )}
              </div>
              <div style={s.formGroup}>
                <label style={s.label}>Priority / Severity *</label>
                <select style={s.input} value={form.priority} onChange={e => ff('priority', e.target.value)}>
                  <option value="">Select…</option>
                  {PRIORITIES.map(p => <option key={p}>{p}</option>)}
                </select>
              </div>
              <div style={s.formGroup}>
                <label style={s.label}>Downtime duration (hrs)</label>
                <input style={s.input} type="number" min="0" step="0.5" value={form.downtime} onChange={e => ff('downtime', e.target.value)} placeholder="0.0" />
              </div>
              <div style={s.formGroup}>
                <label style={s.label}>Status</label>
                <select style={s.input} value={form.status} onChange={e => ff('status', e.target.value)}>
                  {STATUSES.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div style={s.formGroup}>
              <label style={s.label}>Issue description</label>
              <textarea style={{ ...s.input, resize: 'vertical' }} rows={2} value={form.desc} onChange={e => ff('desc', e.target.value)} placeholder="Briefly describe the problem…" />
            </div>
            <div style={s.formGroup}>
              <label style={s.label}>Root cause</label>
              <input style={s.input} value={form.rootcause} onChange={e => ff('rootcause', e.target.value)} placeholder="e.g. Worn seal, power surge, operator error…" />
            </div>
            <div style={{ ...s.formGroup, marginBottom: 14 }}>
              <label style={s.label}>Resolution notes</label>
              <textarea style={{ ...s.input, resize: 'vertical' }} rows={2} value={form.resolution} onChange={e => ff('resolution', e.target.value)} placeholder="What was done to resolve or mitigate…" />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button style={s.btnPrimary} onClick={submitIssue} disabled={saving}>{saving ? 'Saving…' : '✓ Log issue'}</button>
              <button style={s.btn} onClick={() => setForm({ site: form.site, machine: '', tech: '', priority: '', status: 'Open', desc: '', downtime: '', rootcause: '', resolution: '' })}>Clear</button>
            </div>
            {formMsg && <p style={{ marginTop: 8, fontSize: 13, color: formMsg.type === 'error' ? '#A32D2D' : '#3B6D11' }}>{formMsg.text}</p>}
          </div>
        )}

        {/* ISSUES TAB */}
        {tab === 'issues' && (
          <div>
            <div style={{ ...s.filterRow, justifyContent: 'space-between' }}>
              <div style={s.filterRow}>
                {[
                  [filSite, setFilSite, ['', ...SITES], 'All sites'],
                  [filPriority, setFilPriority, ['', ...PRIORITIES], 'All priorities'],
                  [filStatus, setFilStatus, ['', ...STATUSES], 'All statuses'],
                ].map(([val, setter, opts, placeholder], i) => (
                  <select key={i} style={s.filterSelect} value={val} onChange={e => setter(e.target.value)}>
                    {opts.map(o => <option key={o} value={o}>{o || placeholder}</option>)}
                  </select>
                ))}
                <input style={{ ...s.filterSelect, maxWidth: 130 }} value={filSearch} onChange={e => setFilSearch(e.target.value)} placeholder="Search…" />
              </div>
              <button style={s.btn} onClick={exportCSV}>↓ Export CSV</button>
            </div>

            <div style={s.card}>
              {filtered.length === 0 ? (
                <p style={{ textAlign: 'center', padding: '1.5rem', fontSize: 13, color: 'var(--text-secondary)' }}>No issues match your filters.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table>
                    <thead>
                      <tr style={{ fontSize: 12, color: 'var(--text-secondary)', borderBottom: '1px solid var(--border)' }}>
                        {['#', 'Site', 'Machine', 'Technician', 'Priority', 'Hrs', 'Status', ''].map(h => (
                          <th key={h} style={{ textAlign: 'left', padding: '6px 8px', fontWeight: 500 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map(issue => (
                        <tr key={issue.id} style={{ borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                          <td style={{ padding: '8px', color: 'var(--text-secondary)', fontSize: 11 }}>{issue.id}</td>
                          <td style={{ padding: '8px' }}><Badge label={issue.site} map={SITE_COLORS} /></td>
                          <td style={{ padding: '8px', fontWeight: 500 }}>{issue.machine}</td>
                          <td style={{ padding: '8px', color: 'var(--text-secondary)' }}>{issue.tech || '—'}</td>
                          <td style={{ padding: '8px' }}><Badge label={issue.priority} map={PRIORITY_COLORS} /></td>
                          <td style={{ padding: '8px', color: 'var(--text-secondary)' }}>{issue.downtime || '—'}</td>
                          <td style={{ padding: '8px' }}>
                            <select style={{ ...s.filterSelect, maxWidth: 120 }} value={issue.status} onChange={e => updateStatus(issue.id, e.target.value)}>
                              {STATUSES.map(s => <option key={s}>{s}</option>)}
                            </select>
                          </td>
                          <td style={{ padding: '8px', whiteSpace: 'nowrap' }}>
                            <button style={{ ...s.btn, padding: '4px 8px', fontSize: 12, marginRight: 4 }} onClick={() => setDetail(detail?.id === issue.id ? null : issue)}>Detail</button>
                            <button style={{ ...s.btn, padding: '4px 8px', fontSize: 12, color: '#A32D2D', borderColor: '#F7C1C1' }} onClick={() => deleteIssue(issue.id)}>✕</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {detail && (
              <div style={{ ...s.card, borderColor: '#e0e0e0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <strong style={{ fontSize: 14 }}>#{detail.id} — {detail.machine} <Badge label={detail.site} map={SITE_COLORS} /></strong>
                  <button style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-secondary)' }} onClick={() => setDetail(null)}>×</button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 13, marginBottom: 10 }}>
                  <div><span style={{ color: 'var(--text-secondary)' }}>Date: </span>{detail.date}</div>
                  <div><span style={{ color: 'var(--text-secondary)' }}>Technician: </span>{detail.tech || '—'}</div>
                  <div><span style={{ color: 'var(--text-secondary)' }}>Priority: </span><Badge label={detail.priority} map={PRIORITY_COLORS} /></div>
                  <div><span style={{ color: 'var(--text-secondary)' }}>Downtime: </span>{detail.downtime ? detail.downtime + ' hrs' : '—'}</div>
                </div>
                {detail.desc && <div style={{ fontSize: 13, marginBottom: 8 }}><span style={{ color: 'var(--text-secondary)' }}>Description: </span>{detail.desc}</div>}
                {detail.rootcause && <div style={{ fontSize: 13, marginBottom: 8 }}><span style={{ color: 'var(--text-secondary)' }}>Root cause: </span>{detail.rootcause}</div>}
                {detail.resolution && <div style={{ fontSize: 13 }}><span style={{ color: 'var(--text-secondary)' }}>Resolution: </span>{detail.resolution}</div>}
              </div>
            )}
          </div>
        )}

        {/* REPORT TAB */}
        {tab === 'report' && (
          <div>
            <div style={{ ...s.filterRow, justifyContent: 'space-between', marginBottom: '1rem' }}>
              <select style={s.filterSelect} value={repSite} onChange={e => setRepSite(e.target.value)}>
                <option value="">All sites</option>
                {SITES.map(s => <option key={s}>{s}</option>)}
              </select>
              <button style={s.btn} onClick={exportCSV}>↓ Export CSV</button>
            </div>
            <div style={s.grid4}>
              {[
                ['Total', repData.length, 'var(--text-primary)'],
                ['Open', repData.filter(i => i.status === 'Open').length, '#854F0B'],
                ['In Progress', repData.filter(i => i.status === 'In Progress').length, '#185FA5'],
                ['Downtime hrs', totalDowntime.toFixed(1), '#A32D2D'],
              ].map(([label, value, color]) => (
                <div key={label} style={s.metricCard}>
                  <div style={s.metricLabel}>{label}</div>
                  <div style={{ ...s.metricValue, color }}>{value}</div>
                </div>
              ))}
            </div>
            <div style={s.grid2}>
              <div style={s.card}>
                <p style={{ fontSize: 13, fontWeight: 500, marginBottom: 12 }}>By priority</p>
                <BarChart data={priCount} color={priColors} />
              </div>
              <div style={s.card}>
                <p style={{ fontSize: 13, fontWeight: 500, marginBottom: 12 }}>Top machines</p>
                {Object.keys(topMachines).length ? <BarChart data={topMachines} color="#7F77DD" /> : <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>No data yet.</p>}
              </div>
              <div style={s.card}>
                <p style={{ fontSize: 13, fontWeight: 500, marginBottom: 12 }}>Technician workload</p>
                {Object.keys(topTechs).length ? <BarChart data={topTechs} color="#1D9E75" /> : <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>No data yet.</p>}
              </div>
              <div style={s.card}>
                <p style={{ fontSize: 13, fontWeight: 500, marginBottom: 12 }}>By site</p>
                <BarChart data={siteCount} color={siteColors} />
              </div>
            </div>
          </div>
        )}

        {/* SETTINGS TAB */}
        {tab === 'settings' && (
          <div>
            <div style={s.card}>
              <p style={{ fontSize: 14, fontWeight: 500, marginBottom: 4 }}>Critical alerts</p>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>When a Critical issue is logged, an in-app banner fires. Optionally add a Slack webhook and email.</p>
              <div style={s.formGroup}>
                <label style={s.label}>Slack webhook URL</label>
                <input style={s.input} value={settings.slack} onChange={e => setSettings(p => ({ ...p, slack: e.target.value }))} placeholder="https://hooks.slack.com/services/…" />
              </div>
              <div style={{ ...s.formGroup, marginBottom: 14 }}>
                <label style={s.label}>Notify email</label>
                <input style={s.input} type="email" value={settings.email} onChange={e => setSettings(p => ({ ...p, email: e.target.value }))} placeholder="you@domain.com" />
              </div>
              <button style={s.btnPrimary} onClick={saveSettings}>Save settings</button>
              {formMsg && <p style={{ marginTop: 8, fontSize: 13, color: '#3B6D11' }}>{formMsg.text}</p>}
            </div>

            <div style={s.card}>
              <p style={{ fontSize: 14, fontWeight: 500, marginBottom: 4 }}>Technician roster</p>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 10 }}>Names added here appear as a dropdown in the Log form.</p>
              {techs.map(t => (
                <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, fontSize: 13 }}>
                  <span style={{ flex: 1 }}>{t}</span>
                  <button style={{ ...s.btn, padding: '3px 8px', fontSize: 12 }} onClick={() => removeTech(t)}>Remove</button>
                </div>
              ))}
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <input style={{ ...s.input, maxWidth: 220 }} value={newTech} onChange={e => setNewTech(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addTech()} placeholder="Technician name" />
                <button style={s.btn} onClick={addTech}>Add</button>
              </div>
            </div>

            <div style={{ ...s.card, borderColor: '#F7C1C1' }}>
              <p style={{ fontSize: 14, fontWeight: 500, color: '#A32D2D', marginBottom: 8 }}>Danger zone</p>
              <button style={{ ...s.btn, color: '#A32D2D', borderColor: '#F7C1C1' }}
                onClick={async () => {
                  if (!confirm('Delete ALL issues? This cannot be undone.')) return
                  setIssues([])
                  await fetch('/api/issues', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ _clearAll: true }) })
                }}>
                🗑 Clear all issues
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
