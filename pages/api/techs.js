import { getTechs, saveTechs } from '../../lib/db'

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const techs = await getTechs()
    return res.status(200).json(techs)
  }
  if (req.method === 'POST') {
    await saveTechs(req.body)
    return res.status(200).json({ ok: true })
  }
  res.status(405).json({ error: 'Method not allowed' })
}
