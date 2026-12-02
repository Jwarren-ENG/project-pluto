import { requireFeature } from './workflow-features.mjs'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile, rename, rm } from 'node:fs/promises'
import path from 'node:path'

const tasks = {
  run: 'Run the configured job search cycle. Review current sources, check employer listings and deduplicate against existing roles and receipts before preparing applications.',
  status: 'Review the status of tracked roles. Match each response to the role, record its evidence and show interviews or recruiter follow-ups that need attention.',
  'interview-prep': 'Prepare for the next confirmed interview. Use the job posting, the actual submitted materials when recorded, the interview invitation and my confirmed experience.',
}

export function managedSummary(settings) {
  if (settings?.configured !== true) return null
  return {
    configured: true, tracker: settings.tracker, vault: settings.vault,
    ok: settings.ok === true, lastCompleted: settings.lastCompleted || null,
  }
}

export function workflowTask(skill, folders, managed, desktopDatabase, features = {}) {
  if (!Object.hasOwn(tasks, skill)) throw new Error('Choose a Job Kit task.')
  if (skill === 'interview-prep') requireFeature(features, 'interviewPrep')
  const workspace = folders.kit || managed?.workspacePath
  if (!workspace) throw new Error('Connect a private job workspace first.')
  const vault = folders.vault || managed?.vaultPath
  const useManaged = !folders.kit && managed?.configured
  const instructions = useManaged && managed.skillPath ? managed.skillPath :
    (managed?.kitPath ? path.join(managed.kitPath, 'skills', skill, 'SKILL.md') :
    'https://github.com/Jwarren-ENG/lockedin-job-kit/blob/main/skills/' + skill + '/SKILL.md')
  return [
    tasks[skill], 'Use my existing local workspace ' + JSON.stringify(workspace) + '.',
    'Follow the installed job workflow for this task. Skill reference ' + JSON.stringify(instructions) + '.',
    'Read my current profile, permission choices, schedule, active run locks and existing evidence before acting. Use the same tracker and identifiers as my other runs. Leave unresolved facts for me to answer.',
    desktopDatabase && 'Also check the connected Project Pluto database ' + JSON.stringify(desktopDatabase) + ' in read-only mode. Its jobs, submissions and events tables contain the dashboard’s local edits and immutable receipts. Compare matching roles, preserve both sources when they disagree and resolve any submission uncertainty before retrying. Record confirmed outcomes in the existing tracker so the next refresh can bring them back into Pluto.',
    skill === 'run' && desktopDatabase && [
      'Read internationalStudentMode in the linked profile. Only when it is true, use targetWorkCountry (United States if blank) and the selected sponsorshipNeed.',
      'For US roles, usTrainingInterest is optional search context for CPT, OPT or STEM OPT. Leave missing or unsure facts open. Ignore US training preferences for other countries.',
      'Check the current official employer posting for this role. Record its link and exact wording about practical training, E-Verify, citizenship or clearance restrictions, and sponsorship to start or in the future.',
      'Review current permission for this job and future sponsorship separately. A visa, training interest, directory entry or missing policy cannot answer an employer form. Keep unclear requirements for review. Exclude only a verified conflict with confirmed facts. Resolve disagreements with the private Job Kit profile before any submission.',
    ].join(' '),
    skill === 'run' && (features.autoApply === true && desktopDatabase
      ? 'Auto apply is enabled for this dashboard task. Before each submission, read optionalWorkflows from the settings table of the linked database and verify autoApply is still true. Require the existing Job Kit submission permission, confirmed facts, an eligible role and remaining capacity under both the Job Kit cap and the saved daily target in the linked profile budget. A missing or zero target means prepare drafts only. If any check fails, stop at a draft.'
      : 'Prepare drafts only. Auto apply is off for this task. Do not submit any applications.'),
    features.emailCheck === true && desktopDatabase
      ? 'Before each mailbox access verify optionalWorkflows.emailCheck is still true in the linked database and the account is permitted. Only check role-specific verification codes, receipts and interview scheduling.'
      : 'Email checker is off for this task. Do not access any mailbox. Use recorded evidence only.',
    'Count a submission only with a role-matched receipt or my explicit confirmation. Preserve uncertain submissions and previous outcomes.',
    vault && 'Update my connected Obsidian vault at ' + JSON.stringify(vault) + ' if my current permissions allow it.',
  ].filter(Boolean).join('\n\n')
}

export function vaultAddress(folders, managed) {
  const vault = folders.vault || managed?.vaultPath
  if (!vault) throw new Error('Connect an Obsidian vault first.')
  if (!folders.vault && managed?.vaultHome) {
    const home = path.resolve(vault, managed.vaultHome)
    if (!home.startsWith(path.resolve(vault) + path.sep)) throw new Error('Invalid vault home.')
    return 'obsidian://open?path=' + encodeURIComponent(home)
  }
  return 'obsidian://open?vault=' + encodeURIComponent(path.basename(vault))
}

// A separate local synchronizer watches this fixed directory. The request has
// no executable content. Existing host schedules keep ownership of job actions.
export async function requestManagedRefresh(directory) {
  const folder = path.join(directory, 'workflow-requests')
  await mkdir(folder, { recursive: true, mode: 0o700 })
  const request = randomUUID()
  const temp = path.join(folder, request + '.tmp')
  try {
    await writeFile(temp, JSON.stringify({ request }), { flag: 'wx', mode: 0o600 })
    await rename(temp, path.join(folder, 'sync.json'))
  } finally { await rm(temp, { force: true }) }
}
