import { getIssues, saveIssues } from '../../lib/db'

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const issues = await getIssues()
    return res.status(200).json(issues)
  }

  if (req.method === 'POST') {
    if (req.body._clearAll) {
      await saveIssues([])
      return res.status(200).json({ ok: true })
    }
    const issues = await getIssues()
    const maxId = issues.length ? Math.max(...issues.map(i => i.id)) : 0
    const newIssue = {
      ...req.body,
      id: maxId + 1,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      createdAt: new Date().toISOString()
    }
    const updated = [newIssue, ...issues]
    await saveIssues(updated)
    return res.status(201).json(newIssue)
  }

  if (req.method === 'PUT') {
    const { id, ...updates } = req.body
    const issues = await getIssues()
    const idx = issues.findIndex(i => i.id === id)
    if (idx === -1) return res.status(404).json({ error: 'Not found' })
    issues[idx] = { ...issues[idx], ...updates }
    await saveIssues(issues)
    return res.status(200).json(issues[idx])
  }

  if (req.method === 'DELETE') {
    const { id } = req.query
    const issues = await getIssues()
    const updated = issues.filter(i => i.id !== parseInt(id))
    await saveIssues(updated)
    return res.status(200).json({ ok: true })
  }

  res.status(405).json({ error: 'Method not allowed' })
}
