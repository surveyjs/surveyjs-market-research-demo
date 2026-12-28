import React, { useMemo, useState } from 'react';
import { PARTICIPANT_STATUSES, SEGMENTS } from '../domain/constants';
import { formRepository } from '../repositories/formRepository';
import { researchRepository } from '../repositories/researchRepository';
import { FilterFieldConfig, RecordColumn, RecordGrid, RecordRow, recordDate } from '../survey/RecordGrid';
import { SurveyDialog } from '../survey/SurveyDialog';
import { CreatorState } from '../types/creator';
import { AuthUser } from '../types/auth';
import { canDesign, canWrite } from '../ui/access';
import { EmptyState, PageHeader, PageState, useAsync, useDocumentTitle } from '../ui/components';

const PREFILL = {
  firstName: 'Jordan',
  lastName: 'Blake',
  dateOfBirth: '1992-03-14',
  email: 'jordan.blake@example.com',
  phone: '+44 7700 900321',
  city: 'Leeds',
  occupation: 'Product Designer',
  preferredDevice: 'Laptop',
  shoppingFrequency: 'Weekly',
  recruitmentSource: 'Website signup',
  consentStatus: 'Consented',
  status: 'Active',
  segment: 'Frequent Online Shopper',
  researchNotes: 'Prefers lunchtime sessions.',
};

const COLUMNS: RecordColumn[] = [
  { name: 'name', title: 'Participant', minWidth: '9rem' },
  { name: 'participantId', title: 'Participant ID', minWidth: '6.5rem' },
  { name: 'phone', title: 'Phone', hidden: true },
  { name: 'segment', title: 'Segment', choices: SEGMENTS, minWidth: '8rem' },
  { name: 'email', title: 'Email', minWidth: '12rem' },
  { name: 'status', title: 'Status', choices: PARTICIPANT_STATUSES, minWidth: '7rem' },
  { name: 'projects', title: 'Projects', inputType: 'number' },
  { name: 'studies', title: 'Studies', inputType: 'number', hidden: true },
  { name: 'screeners', title: 'Screeners', inputType: 'number', hidden: true },
  { name: 'added', title: 'Date added', inputType: 'date', minWidth: '7rem', hidden: true },
  { name: 'lastStudy', title: 'Last activity', minWidth: '8rem' },
];

const SEARCH_FIELDS = ['name', 'participantId', 'email', 'phone', 'lastStudy'];

const FILTER_FIELDS: FilterFieldConfig[] = [
  { name: 'status' },
  { name: 'segment' },
  { name: 'projects', showInQuickFilters: false },
  { name: 'studies', showInQuickFilters: false },
  { name: 'screeners', showInQuickFilters: false },
  { name: 'added', showInQuickFilters: false },
];

export function ParticipantsPage({
  user,
  openCreator,
  showToast,
}: {
  user: AuthUser;
  openCreator: (state: CreatorState) => void;
  showToast: (message: string) => void;
}) {
  useDocumentTitle('Participants');
  const [creating, setCreating] = useState(false);
  const { data, error, loading, reload } = useAsync(() => researchRepository.participants({}), []);
  const writing = canWrite(user.role);
  const designing = canDesign(user.role);
  const rows = useMemo<RecordRow[]>(
    () =>
      (data ?? []).map((person) => ({
        id: person.id,
        cells: {
          name: person.fullName,
          participantId: person.participantCode,
          phone: person.phone,
          segment: person.segment,
          email: person.email,
          status: person.status,
          projects: person.projectCount,
          studies: person.studyCount,
          screeners: person.screenerCount,
          added: recordDate(person.createdAt),
          lastStudy: person.lastStudy,
        },
        links: { name: { href: `/participants/${person.id}` } },
      })),
    [data],
  );

  return (
    <>
      <PageHeader
        title="Participants"
        description="Search the panel by name, participant ID, email, phone number, or last activity."
        actions={
          writing ? (
            <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
              Add participant
            </button>
          ) : null
        }
      />
      <PageState loading={loading} error={error}>
        {rows.length === 0 ? (
          <EmptyState>No participants yet.</EmptyState>
        ) : (
          <div className="card app-card">
            <RecordGrid
              id="records-participants"
              pageSize={10}
              columns={COLUMNS}
              rows={rows}
              sortBy="name"
              searchFields={SEARCH_FIELDS}
              filterFields={FILTER_FIELDS}
              searchPlaceholder="Name, ID, email, phone, or last activity"
            />
          </div>
        )}
      </PageState>
      {creating ? (
        <SurveyDialog
          title="Add participant"
          id="participant-create"
          presentation="panel"
          schema={formRepository.getForm('participant')}
          prefill={PREFILL}
          onCustomize={designing ? () => openCreator({ kind: 'form', formId: 'participant' }) : undefined}
          onClose={() => setCreating(false)}
          onSave={async (record) => {
            const saved = await researchRepository.createParticipant(record);
            showToast(`${saved.participant.fullName} was added.`);
            reload();
          }}
        />
      ) : null}
    </>
  );
}
