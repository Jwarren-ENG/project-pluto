import React, { useId, useState } from 'react'
import { Button } from './components/ui/button'
import { Input } from './components/ui/input'
import { saveReviewed } from './Profile.jsx'
import { sponsorshipOptions } from '../desktop/student-search.mjs'

export function StudentSearchFields({ value, edit }) {
  const sponsorshipId = useId()
  const enabled = value('internationalStudentMode') === true
  return <>
    <label className="check"><input type="checkbox" checked={enabled}
      onChange={event => edit({ internationalStudentMode: event.target.checked })}/> International student search</label>
    {enabled && <>
      <p>Find listings that mention work permits or sponsorship. You can use this search even if you already have permission to work.</p>
      <div className="field-grid">
        <label>Country where you want to work<Input value={value('targetWorkCountry') || ''} maxLength={100}
          placeholder="e.g. Canada" onChange={event => edit({ targetWorkCountry: event.target.value })}/></label>
        <div><label htmlFor={sponsorshipId}>When would you need employer sponsorship?</label><select id={sponsorshipId} value={value('sponsorshipNeed') || 'unknown'}
          onChange={event => edit({ sponsorshipNeed: event.target.value })}>
          {Object.entries(sponsorshipOptions).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </select></div>
      </div>
      <small>Your country can be included in web searches. Your sponsorship preference stays local.</small>
    </>}
  </>
}

export default function StudentSearchSettings({ profile, refresh, notify }) {
  const [session, setSession] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  function edit(changes) {
    setError('')
    setSession(previous => ({ base: previous?.base || profile, changes: { ...previous?.changes, ...changes } }))
  }
  async function save(event) {
    event.preventDefault()
    if (!session || saving) return
    setSaving(true)
    try {
      const changes = { ...session.changes }
      if (typeof changes.targetWorkCountry === 'string') changes.targetWorkCountry = changes.targetWorkCountry.trim()
      await saveReviewed(session.base, changes)
      await refresh()
      setSession(null)
      notify('Search preferences saved.')
    } catch (failure) { setError(failure.message) }
    finally { setSaving(false) }
  }
  const current = session ? { ...session.base, ...session.changes } : profile
  return <form onSubmit={save}>
    <fieldset disabled={saving} aria-label="Student search preferences"><StudentSearchFields value={key => current[key]} edit={edit}/></fieldset>
    {session && <div className="actions"><Button disabled={saving}>Save search preferences</Button>
      <Button type="button" disabled={saving} onClick={() => { setSession(null); setError('') }}>Cancel</Button></div>}
    {error && <p role="alert">{error}</p>}
  </form>
}
