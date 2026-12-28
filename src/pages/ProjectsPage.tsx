import React, { useMemo, useState } from 'react';
import { PROJECT_STATUSES } from '../domain/constants';
import { formatDate } from '../domain/format';
import { formRepository } from '../repositories/formRepository';
import { researchRepository } from '../repositories/researchRepository';
import { FilterFieldConfig, RecordColumn, RecordGrid, RecordRow, recordChoices, recordDate } from '../survey/RecordGrid';
import { SurveyDialog } from '../survey/SurveyDialog';
import { CreatorState } from '../types/creator';
import { AuthUser } from '../types/auth';
import { canDesign, canWrite } from '../ui/access';
import { EmptyState, PageHeader, PageState, useAsync, useDocumentTitle } from '../ui/components';

const PREFILL = {
  name: 'Checkout Friction Study',
  client: 'Northstar Retail',
  objective: 'Find where shoppers abandon the checkout.',
  description: 'A short remote interview wave.',
  targetAudience: 'Adults who bought online in the last month',
  startDate: '2026-12-01',
  endDate: '2026-12-20',
  recruitmentTarget: 16,
  status: 'Planned',
  allowRepeat: false,
};

const PAGE_SIZE = 5;
const STATUSES = [...PROJECT_STATUSES, 'Archived'];
const SEARCH_FIELDS = ['name', 'objective', 'audience'];
const FILTER_FIELDS: FilterFieldConfig[] = [
  { name: 'status' },
  { name: 'client' },
  { name: 'start', title: 'Start date' },
  { name: 'end', showInQuickFilters: false },
  { name: 'recruited', title: 'Recruited', showInQuickFilters: false },
  { name: 'updated', showInQuickFilters: false },
];

export function ProjectsPage({
  user,
  openCreator,
  showToast,
}: {
  user: AuthUser;
  openCreator: (state: CreatorState) => void;
  showToast: (message: string) => void;
}) {
  useDocumentTitle('Research Projects');
  const { data, error, loading, reload } = useAsync(() => researchRepository.projects(), []);
  const [creating, setCreating] = useState(false);
  const writing = canWrite(user.role);
  const designing = canDesign(user.role);
  const columns = useMemo<RecordColumn[]>(
    () => [
      { name: 'name', title: 'Project', minWidth: '12rem' },
      { name: 'client', title: 'Client', choices: recordChoices((data ?? []).map((project) => project.client)), minWidth: '8rem' },
      { name: 'status', title: 'Status', choices: STATUSES, minWidth: '8rem' },
      { name: 'objective', title: 'Objective', minWidth: '12rem' },
      {
        name: 'start',
        title: 'Dates',
        inputType: 'date',
        minWidth: '10rem',
        format: (value, cells) => `${formatDate(String(value ?? ''))} – ${cells.end ? formatDate(String(cells.end)) : 'Open'}`,
      },
      { name: 'end', title: 'End date', inputType: 'date', hidden: true },
      { name: 'audience', title: 'Target audience', minWidth: '10rem' },
      {
        name: 'recruited',
        title: 'Recruited / required',
        inputType: 'number',
        minWidth: '8rem',
        format: (value, cells) => `${value ?? 0} / ${cells.required ?? 0}`,
      },
      { name: 'required', title: 'Required', inputType: 'number', hidden: true },
      { name: 'updated', title: 'Updated', inputType: 'date', hidden: true },
    ],
    [data],
  );
  const rows = useMemo<RecordRow[]>(
    () =>
      (data ?? []).map((project) => ({
        id: project.id,
        cells: {
          name: project.name,
          client: project.client,
          status: project.archived ? 'Archived' : project.status,
          objective: project.objective,
          start: recordDate(project.startDate),
          end: recordDate(project.endDate),
          audience: project.targetAudience,
          recruited: project.recruited,
          required: project.recruitmentTarget,
          updated: recordDate(project.updatedAt),
        },
        links: { name: { href: `/projects/${project.id}` } },
      })),
    [data],
  );

  return (
    <>
      <PageHeader
        title="Research Projects"
        description="Search, filter, and open a project workspace."
        actions={
          writing ? (
            <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
              Create project
            </button>
          ) : null
        }
      />
      <PageState loading={loading} error={error}>
        {rows.length === 0 ? (
          <EmptyState>No research projects yet.</EmptyState>
        ) : (
          <div className="card app-card">
            <RecordGrid
              id="records-projects"
              pageSize={PAGE_SIZE}
              columns={columns}
              rows={rows}
              sortBy="name"
              searchFields={SEARCH_FIELDS}
              filterFields={FILTER_FIELDS}
              searchPlaceholder="Name, objective, or audience"
            />
          </div>
        )}
      </PageState>
      {creating ? (
        <SurveyDialog
          title="Create project"
          id="project-create"
          schema={formRepository.getForm('project')}
          prefill={PREFILL}
          onCustomize={designing ? () => openCreator({ kind: 'form', formId: 'project' }) : undefined}
          onClose={() => setCreating(false)}
          onSave={async (record) => {
            const saved = await researchRepository.createProject(record);
            showToast(`${saved.project.name} was created.`);
            reload();
          }}
        />
      ) : null}
    </>
  );
}
