export const token = localStorage.getItem('token')
export const role = localStorage.getItem('role')
export const isOwner = role === 'owner'
export const ownerShownName = import.meta.env.VITE_SITE_OWNER || 'Noname?';

// Helper
export const api = async (url, method = 'GET', body = null) => {
  const opts = {
    method,
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
  }
  if (body) opts.body = JSON.stringify(body)
  const res = await fetch(url, opts)
  const data = await res.json()
  if (!res.ok) throw new Error(data.error)
  return data
}

export const doCheckIn = async () => {
  await api('/api/owner/checkin', 'POST')
  alert('Checked in successfully!')
}