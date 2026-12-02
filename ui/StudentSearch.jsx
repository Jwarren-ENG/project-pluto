import React, { useId, useState } from 'react'
import { Button } from './components/ui/button'
import { Input } from './components/ui/input'
import { saveReviewed } from './Profile.jsx'
import { defaultWorkCountry, isUSWorkCountry, sponsorshipOptions, trainingOptions } from '../desktop/student-search.mjs'

export function StudentSearchFields({ value, edit }) {
  const sponsorshipId = useId()
  const trainingId = useId()
  const enabled = value('internationalStudentMode') === true
  const country = value('targetWorkCountry') || ''
  const usSearch = isUSWorkCountry(country)
  function toggle(enabled) {
    edit({ internationalStudentMode: enabled, ...(enabled && !country.trim() && { targetWorkCountry: defaultWorkCountry }) })
  }
  return <>
    <label className="check student-search-toggle"><input type="checkbox" checked={enabled}
      onChange={event => toggle(event.target.checked)}/>{usSearch ? 'Find US jobs on a student visa' : 'Find jobs on a student visa'}</label>
    {enabled && <>
      <p>Permission to start a job and employer sponsorship later are separate questions. Check what work you can do and for how long with your school’s international student adviser.</p>
      <div className="field-grid">
        <label>Country where you want to work<Input value={country} maxLength={100}
          placeholder={defaultWorkCountry} onChange={event => edit({ targetWorkCountry: event.target.value })}/></label>
        <div><label htmlFor={sponsorshipId}>When would you need employer sponsorship?</label><select id={sponsorshipId} value={value('sponsorshipNeed') || 'unknown'}
          onChange={event => edit({ sponsorshipNeed: event.target.value })}>
          {Object.entries(sponsorshipOptions).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </select></div>
        {usSearch && <div><label htmlFor={trainingId}>Practical training to check (optional)</label><select id={trainingId} value={value('usTrainingInterest') || ''}
          onChange={event => edit({ usTrainingInterest: event.target.value })}>
          <option value="">Leave unanswered</option>
          {Object.entries(trainingOptions).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </select></div>}
      </div>
      <small>Web searches include the work country. Your training and sponsorship choices guide review and never fill in application answers.</small>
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
