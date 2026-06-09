import { getSettings, saveSettings } from '../../lib/db'

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const settings = await getSettings()
    return res.status(200).json(settings)
  }
  if (req.method === 'POST') {
    await saveSettings(req.body)
    return res.status(200).json({ ok: true })
  }
  res.status(405).json({ error: 'Method not allowed' })
}
