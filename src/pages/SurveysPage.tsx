import React, { useMemo, useState } from 'react';
import { SURVEY_STATUSES } from '../domain/constants';
import { formRepository } from '../repositories/formRepository';
import { researchRepository } from '../repositories/researchRepository';
import { FilterFieldConfig, RecordColumn, RecordGrid, RecordRow, recordChoices, recordDate } from '../survey/RecordGrid';
import { SurveyDialog } from '../survey/SurveyDialog';
import { CreatorState } from '../types/creator';
import { AuthUser } from '../types/auth';
import { canDesign } from '../ui/access';
import { EmptyState, PageHeader, PageState, useAsync, useDocumentTitle } from '../ui/components';

const PAGE_SIZE = 5;
const SEARCH_FIELDS = ['name', 'description'];
const FILTER_FIELDS: FilterFieldConfig[] = [
  { name: 'status' },
  { name: 'project' },
  { name: 'updated' },
  { name: 'responses', showInQuickFilters: false },
  { name: 'questions', showInQuickFilters: false },
];

export function SurveysPage({
  user,
  openCreator,
  showToast,
}: {
  user: AuthUser;
  openCreator: (state: CreatorState) => void;
  showToast: (message: string) => void;
}) {
  useDocumentTitle('Surveys');
  const { data, error, loading, reload } = useAsync(() => researchRepository.surveys(), []);
  const [creating, setCreating] = useState(false);
  const designing = canDesign(user.role);
  const columns = useMemo<RecordColumn[]>(
    () => [
      { name: 'name', title: 'Survey', minWidth: '12rem' },
      { name: 'description', title: 'Description', hidden: true },
      { name: 'project', title: 'Project', choices: recordChoices((data ?? []).map((survey) => survey.projectName)), minWidth: '10rem' },
      { name: 'status', title: 'Status', choices: SURVEY_STATUSES, minWidth: '8rem' },
      { name: 'responses', title: 'Responses', inputType: 'number' },
      { name: 'questions', title: 'Questions', inputType: 'number' },
      { name: 'updated', title: 'Updated', inputType: 'date', minWidth: '8rem' },
    ],
    [data],
  );
  const rows = useMemo<RecordRow[]>(
    () =>
      (data ?? []).map((survey) => ({
        id: survey.id,
        cells: {
          name: survey.name,
          description: survey.description,
          project: survey.projectName,
          status: survey.status,
          responses: survey.responseCount,
          questions: survey.questionCount,
          updated: recordDate(survey.updatedAt),
        },
        links: { name: { href: `/surveys/${survey.id}` } },
      })),
    [data],
  );

  return (
    <>
      <PageHeader
        title="Surveys"
        description="Create, manage, and track research surveys."
        actions={
          designing ? (
            <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
              Create survey
            </button>
          ) : null
        }
      />
      <PageState loading={loading} error={error}>
        {rows.length === 0 ? (
          <EmptyState>No surveys yet.</EmptyState>
        ) : (
          <div className="card app-card">
            <RecordGrid
              id="records-surveys"
              pageSize={PAGE_SIZE}
              columns={columns}
              rows={rows}
              searchFields={SEARCH_FIELDS}
              filterFields={FILTER_FIELDS}
              searchPlaceholder="Survey name or description"
            />
          </div>
        )}
      </PageState>
      {creating ? (
        <SurveyDialog
          title="Create survey"
          id="survey-create"
          schema={formRepository.getForm('survey-details')}
          data={{ status: 'Draft', estimatedDuration: 10 }}
          onCustomize={() => openCreator({ kind: 'form', formId: 'survey-details' })}
          onClose={() => setCreating(false)}
          onSave={async (record) => {
            const saved = await researchRepository.createSurvey(record);
            showToast('Survey created. The builder is open.');
            reload();
            if (saved.schema) openCreator({ kind: 'survey', id: saved.id, title: saved.name, schema: saved.schema, reload });
          }}
        />
      ) : null}
    </>
  );
}
