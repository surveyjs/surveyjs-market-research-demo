import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SendScreenerDialog } from '../components/screeners/SendScreenerDialog';
import { PARTICIPANT_STATUSES, PARTICIPATION_METHODS, PARTICIPATION_STATUSES, QUALIFICATION_STATUSES } from '../domain/constants';
import { formatDate, formatDateTime, formatMoney } from '../domain/format';
import { errorMessage } from '../repositories/api';
import { formRepository } from '../repositories/formRepository';
import { researchRepository } from '../repositories/researchRepository';
import { confirmSurveyAction } from '../survey/confirm';
import { FilterFieldConfig, RecordColumn, RecordGrid, recordDate } from '../survey/RecordGrid';
import { SurveyDialog } from '../survey/SurveyDialog';
import { CreatorState } from '../types/creator';
import { AuthUser } from '../types/auth';
import { ScreeningRecord } from '../types/research';
import { canDesign, canWrite } from '../ui/access';
import { PageHeader, PageState, StatusBadge, useAsync, useDocumentTitle } from '../ui/components';

const PARTICIPATION_COLUMNS: RecordColumn[] = [
  { name: 'study', title: 'Study', minWidth: '10rem' },
  { name: 'date', title: 'Date', inputType: 'date', minWidth: '7rem' },
  { name: 'method', title: 'Method', choices: PARTICIPATION_METHODS, minWidth: '8rem' },
  { name: 'incentive', title: 'Incentive', minWidth: '10rem' },
  { name: 'status', title: 'Status', choices: PARTICIPATION_STATUSES, minWidth: '8rem' },
];
const PARTICIPATION_SEARCH = ['study', 'incentive'];
const PARTICIPATION_FILTERS: FilterFieldConfig[] = [
  { name: 'status' },
  { name: 'method' },
  { name: 'date', showInQuickFilters: false },
];

const SCREENING_COLUMNS: RecordColumn[] = [
  { name: 'screener', title: 'Screener', minWidth: '10rem' },
  { name: 'submitted', title: 'Submitted', inputType: 'date', minWidth: '8rem' },
  { name: 'result', title: 'Result', choices: QUALIFICATION_STATUSES, minWidth: '9rem' },
  { name: 'reason', title: 'Reason', minWidth: '12rem' },
];
const SCREENING_SEARCH = ['screener', 'reason'];
const SCREENING_FILTERS: FilterFieldConfig[] = [
  { name: 'result' },
  { name: 'submitted', showInQuickFilters: false },
];

const NOTE_COLUMNS: RecordColumn[] = [
  { name: 'note', title: 'Note', minWidth: '16rem' },
  { name: 'author', title: 'Author', minWidth: '8rem' },
  { name: 'created', title: 'Created', minWidth: '9rem', format: (value) => formatDateTime(String(value ?? '')) },
];

export function ParticipantProfilePage({
  user,
  openCreator,
  showToast,
}: {
  user: AuthUser;
  openCreator: (state: CreatorState) => void;
  showToast: (message: string) => void;
}) {
  const { participantId = '' } = useParams();
  const { data, error, loading, reload } = useAsync(() => researchRepository.participant(participantId), [participantId]);
  const [editing, setEditing] = useState(false);
  const [participation, setParticipation] = useState(false);
  const [screener, setScreener] = useState(false);
  const [note, setNote] = useState(false);
  const [view, setView] = useState<ScreeningRecord | null>(null);
  const [tab, setTab] = useState<'details' | 'participation' | 'screening' | 'notes'>('details');
  const writing = canWrite(user.role);
  const designing = canDesign(user.role);
  const person = data?.participant;
  useDocumentTitle(person?.fullName ?? 'Participant');

  return (
    <PageState loading={loading} error={error}>
      {person && data ? (
        <>
          <nav aria-label="Breadcrumb">
            <ol className="breadcrumb">
              <li className="breadcrumb-item">
                <Link to="/participants">Participants</Link>
              </li>
              <li className="breadcrumb-item active" aria-current="page">
                {person.fullName}
              </li>
            </ol>
          </nav>
          <section className="card app-card mb-3">
            <div className="card-body">
              <div className="d-flex gap-3">
                <div className="person-avatar" aria-hidden="true">
                  {initials(person.fullName)}
                </div>
                <div className="flex-grow-1">
                  <PageHeader
                    compact
                    title={person.fullName}
                    description={`${person.participantCode} · ${person.segment || 'No segment'} · ${person.city || 'City not set'}`}
                    actions={
                      writing ? (
                        <>
                          <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setEditing(true)}>
                            Edit participant
                          </button>
                          <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setParticipation(true)}>
                            Add study participation
                          </button>
                          <button type="button" className="btn btn-sm btn-primary" onClick={() => setScreener(true)}>
                            Send screener
                          </button>
                        </>
                      ) : null
                    }
                  />
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <StatusBadge value={person.status} />
                    <StatusBadge value={person.segment} />
                    <StatusBadge value={person.consentStatus} />
                    {writing ? (
                      <label className="d-flex align-items-center gap-2 small mb-0 ms-md-2">
                        Change status
                        <select
                          className="form-select form-select-sm"
                          value={person.status}
                          onChange={(event) => {
                            researchRepository
                              .setParticipantStatus(person.id, event.target.value)
                              .then(() => {
                                showToast(`Status set to ${event.target.value}.`);
                                reload();
                              })
                              .catch((err) => showToast(errorMessage(err)));
                          }}
                        >
                          {PARTICIPANT_STATUSES.map((status) => (
                            <option key={status}>{status}</option>
                          ))}
                        </select>
                      </label>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          </section>
          <ul className="nav nav-tabs mb-3" role="tablist">
            {(
              [
                ['details', 'Overview'],
                ['participation', 'Projects'],
                ['screening', 'Screeners'],
                ['notes', 'Activity'],
              ] as const
            ).map(([id, label]) => (
              <li className="nav-item" key={id}>
                <button type="button" className={`nav-link ${tab === id ? 'active' : ''}`} aria-selected={tab === id} onClick={() => setTab(id)}>
                  {label}
                </button>
              </li>
            ))}
          </ul>
          {tab === 'details' ? (
          <div className="row g-3">
            <div className="col-lg-6">
              <section className="card app-card h-100">
                <div className="card-body">
                  <h2 className="h5">Basic details</h2>
                  <dl className="row mb-0">
                    <dt className="col-sm-5">Age band</dt>
                    <dd className="col-sm-7">{person.ageBand}</dd>
                    <dt className="col-sm-5">Occupation</dt>
                    <dd className="col-sm-7">{person.occupation || '—'}</dd>
                    <dt className="col-sm-5">Recruitment source</dt>
                    <dd className="col-sm-7">{person.recruitmentSource || '—'}</dd>
                    <dt className="col-sm-5">Shopping frequency</dt>
                    <dd className="col-sm-7">{person.shoppingFrequency || '—'}</dd>
                    <dt className="col-sm-5">Date of birth</dt>
                    <dd className="col-sm-7">{formatDate(person.dateOfBirth)}</dd>
                  </dl>
                </div>
              </section>
            </div>
            <div className="col-lg-6">
              <section className="card app-card h-100">
                <div className="card-body">
                  <h2 className="h5">Contact details</h2>
                  <dl className="row mb-0">
                    <dt className="col-sm-5">Email</dt>
                    <dd className="col-sm-7">{person.email}</dd>
                    <dt className="col-sm-5">Phone</dt>
                    <dd className="col-sm-7">{person.phone || '—'}</dd>
                    <dt className="col-sm-5">City</dt>
                    <dd className="col-sm-7">{person.city || '—'}</dd>
                    <dt className="col-sm-5">Preferred device</dt>
                    <dd className="col-sm-7">{person.preferredDevice || '—'}</dd>
                  </dl>
                </div>
              </section>
            </div>
          </div>
          ) : null}
          {tab === 'participation' ? (
            <div className="col-12">
              <section className="card app-card">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h2 className="h5 mb-0">Study participation</h2>
                    {writing ? (
                      <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setParticipation(true)}>
                        Add study participation
                      </button>
                    ) : null}
                  </div>
                  {data.participations.length === 0 ? (
                    <p className="text-secondary mb-0">No participation records yet.</p>
                  ) : (
                    <RecordGrid
                      id="records-profile-participation"
                      columns={PARTICIPATION_COLUMNS}
                      searchFields={PARTICIPATION_SEARCH}
                      filterFields={PARTICIPATION_FILTERS}
                      searchPlaceholder="Study or incentive"
                      rows={data.participations.map((item) => ({
                        id: item.id,
                        cells: {
                          study: item.studyName,
                          date: recordDate(item.participationDate),
                          method: item.method,
                          incentive: item.incentiveDescription,
                          status: item.status,
                        },
                        links: {
                          study: { href: `/projects/${item.projectId}`, detail: item.notes || undefined },
                          ...(item.incentiveAmount != null
                            ? { incentive: { detail: `${formatMoney(item.incentiveAmount)} · ${item.incentiveStatus ?? ''}` } }
                            : {}),
                        },
                      }))}
                    />
                  )}
                </div>
              </section>
            </div>
          ) : null}
          {tab === 'screening' ? (
            <div className="col-12">
              <section className="card app-card">
                <div className="card-body">
                  <h2 className="h5">Screening history</h2>
                  {data.screening.length === 0 ? (
                    <p className="text-secondary mb-0">No screener submissions yet.</p>
                  ) : (
                    <RecordGrid
                      id="records-profile-screening"
                      columns={SCREENING_COLUMNS}
                      searchFields={SCREENING_SEARCH}
                      filterFields={SCREENING_FILTERS}
                      searchPlaceholder="Screener or reason"
                      rows={data.screening.map((item) => ({
                        id: item.id,
                        cells: {
                          screener: item.screenerName,
                          submitted: recordDate(item.submittedAt),
                          result: item.qualificationStatus,
                          reason: item.reason,
                        },
                      }))}
                      getActions={(id) => {
                        const item = data.screening.find((entry) => entry.id === id);
                        if (!item) return [];
                        return [{ id: 'view-responses', title: 'View responses', ariaLabel: `View responses: ${item.screenerName}`, run: () => setView(item) }];
                      }}
                    />
                  )}
                </div>
              </section>
            </div>
          ) : null}
          {tab === 'notes' ? (
            <div className="col-12">
              <section className="card app-card">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h2 className="h5 mb-0">Research notes</h2>
                    {writing ? (
                      <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setNote(true)}>
                        Add note
                      </button>
                    ) : null}
                  </div>
                  {person.researchNotes ? <p>{person.researchNotes}</p> : null}
                  {data.notes.length === 0 ? (
                    <p className="text-secondary mb-0">No notes yet.</p>
                  ) : (
                    <RecordGrid
                      id="records-profile-notes"
                      columns={NOTE_COLUMNS}
                      rows={data.notes.map((item) => ({
                        id: item.id,
                        cells: { note: item.note, author: item.authorName, created: item.createdAt },
                      }))}
                      getActions={
                        writing
                          ? (id) => [
                              {
                                id: 'delete-note',
                                title: 'Delete',
                                ariaLabel: 'Delete note',
                                run: () => {
                                  void confirmSurveyAction('Delete this note?', 'Delete').then((accepted) => {
                                    if (!accepted) return;
                                    researchRepository.deleteNote(id).then(() => {
                                      showToast('Note deleted.');
                                      reload();
                                    });
                                  });
                                },
                              },
                            ]
                          : undefined
                      }
                    />
                  )}
                </div>
              </section>
            </div>
          ) : null}
          {editing ? (
            <SurveyDialog
              title="Edit participant"
              id="participant-edit"
              presentation="panel"
              schema={formRepository.getForm('participant')}
              data={person}
              onCustomize={designing ? () => openCreator({ kind: 'form', formId: 'participant' }) : undefined}
              onClose={() => setEditing(false)}
              onSave={async (record) => {
                await researchRepository.updateParticipant(person.id, record);
                showToast('Participant updated.');
                reload();
              }}
            />
          ) : null}
          {participation ? (
            <SurveyDialog
              title="Add study participation"
              id="participation-create"
              schema={formRepository.getForm('participation')}
              data={{ participantId: person.id, incentiveType: 'None' }}
              configure={(model) => {
                const question = model.getQuestionByName('participantId');
                if (question) question.readOnly = true;
              }}
              onCustomize={designing ? () => openCreator({ kind: 'form', formId: 'participation' }) : undefined}
              onClose={() => setParticipation(false)}
              onSave={async (record) => {
                const saved = await researchRepository.createParticipation({ ...record, participantId: person.id });
                showToast(`${person.fullName} was added to ${saved.projectName}.`);
                reload();
              }}
            />
          ) : null}
          {screener ? (
            <SendScreenerDialog
              participantId={person.id}
              onClose={() => setScreener(false)}
              onComplete={(message) => {
                showToast(message);
                reload();
              }}
            />
          ) : null}
          {note ? (
            <SurveyDialog
              title="Add research note"
              id="participant-note"
              schema={formRepository.getForm('note')}
              onCustomize={designing ? () => openCreator({ kind: 'form', formId: 'note' }) : undefined}
              onClose={() => setNote(false)}
              onSave={async (record) => {
                await researchRepository.addNote(person.id, String(record.note ?? ''));
                showToast('Note added.');
                reload();
              }}
            />
          ) : null}
          {view ? (
            <SurveyDialog
              title={view.screenerName}
              id={`screening-${view.id}`}
              schema={view.schema}
              data={view.responseData}
              readOnly
              onClose={() => setView(null)}
            />
          ) : null}
        </>
      ) : null}
    </PageState>
  );
}

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}
