import React, { useMemo, useState } from 'react';
import { INCENTIVE_STATUSES, INCENTIVE_TYPES } from '../domain/constants';
import { formatMoney } from '../domain/format';
import { formRepository } from '../repositories/formRepository';
import { researchRepository } from '../repositories/researchRepository';
import { FilterFieldConfig, RecordColumn, RecordGrid, RecordRow, recordChoices, recordDate } from '../survey/RecordGrid';
import { SurveyDialog } from '../survey/SurveyDialog';
import { CreatorState } from '../types/creator';
import { AuthUser } from '../types/auth';
import { Incentive } from '../types/research';
import { canDesign, canWrite } from '../ui/access';
import { EmptyState, PageHeader, PageState, useAsync, useDocumentTitle } from '../ui/components';

const SEARCH_FIELDS = ['participant', 'participantId', 'description'];
const FILTER_FIELDS: FilterFieldConfig[] = [
  { name: 'status' },
  { name: 'project' },
  { name: 'type' },
  { name: 'amount', title: 'Amount (£)', showInQuickFilters: false },
  { name: 'updated', showInQuickFilters: false },
];

export function IncentivesPage({
  user,
  openCreator,
  showToast,
}: {
  user: AuthUser;
  openCreator: (state: CreatorState) => void;
  showToast: (message: string) => void;
}) {
  useDocumentTitle('Incentives');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Incentive | null>(null);
  const { data, error, loading, reload } = useAsync(() => researchRepository.incentives({}), []);
  const writing = canWrite(user.role);
  const designing = canDesign(user.role);
  const incentives = data ?? [];
  const count = (status: string) => incentives.filter((item) => item.status === status).length;
  const budget = incentives.filter((item) => item.status !== 'Cancelled').reduce((sum, item) => sum + item.amount, 0);
  const columns = useMemo<RecordColumn[]>(
    () => [
      { name: 'participant', title: 'Participant', minWidth: '10rem' },
      { name: 'participantId', title: 'Participant ID', hidden: true },
      { name: 'project', title: 'Project', choices: recordChoices((data ?? []).map((item) => item.projectName)), minWidth: '12rem' },
      { name: 'description', title: 'Description', hidden: true },
      { name: 'type', title: 'Type', choices: INCENTIVE_TYPES, minWidth: '7rem' },
      { name: 'amount', title: 'Amount', inputType: 'number', format: (value) => formatMoney(Number(value ?? 0)) },
      { name: 'status', title: 'Status', choices: INCENTIVE_STATUSES, minWidth: '8rem' },
      { name: 'updated', title: 'Updated', inputType: 'date', minWidth: '8rem' },
    ],
    [data],
  );
  const rows = useMemo<RecordRow[]>(
    () =>
      (data ?? []).map((item) => ({
        id: item.id,
        cells: {
          participant: item.participantName,
          participantId: item.participantCode,
          project: item.projectName,
          description: item.description,
          type: item.incentiveType,
          amount: item.amount,
          status: item.status,
          updated: recordDate(item.updatedAt),
        },
        links: {
          participant: { href: `/participants/${item.participantId}`, detail: item.participantCode },
          project: {
            href: `/projects/${item.projectId}`,
            detail: item.description && item.description !== formatMoney(item.amount) ? item.description : undefined,
          },
        },
      })),
    [data],
  );

  return (
    <>
      <PageHeader
        title="Incentives"
        description="Manage participant compensation and incentive records."
        actions={
          writing ? (
            <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
              Create incentive
            </button>
          ) : null
        }
      />
      <div className="row g-3 mb-3">
        {[
          ['Records', String(incentives.length)],
          ['Pending', String(count('Pending'))],
          ['Distributed', String(count('Distributed'))],
          ['Budget', formatMoney(budget)],
        ].map(([label, value]) => (
          <div className="col-6 col-lg-3" key={label}>
            <section className="card app-card h-100">
              <div className="card-body">
                <p className="small text-secondary mb-1">{label}</p>
                <p className="h5 mb-0">{value}</p>
              </div>
            </section>
          </div>
        ))}
      </div>
      <PageState loading={loading} error={error}>
        {rows.length === 0 ? (
          <EmptyState>No incentives yet.</EmptyState>
        ) : (
          <div className="card app-card">
            <RecordGrid
              id="records-incentives"
              columns={columns}
              rows={rows}
              searchFields={SEARCH_FIELDS}
              filterFields={FILTER_FIELDS}
              searchPlaceholder="Participant, ID, or description"
              getActions={
                writing
                  ? (id) => {
                      const item = incentives.find((entry) => entry.id === id);
                      if (!item) return [];
                      return [{ id: 'edit-incentive', title: 'Edit', ariaLabel: `Edit incentive: ${item.participantName}`, run: () => setEditing(item) }];
                    }
                  : undefined
              }
            />
          </div>
        )}
      </PageState>
      {creating ? (
        <SurveyDialog
          title="Add incentive"
          id="incentive-create"
          schema={formRepository.getForm('incentive')}
          data={{ status: 'Planned', incentiveType: 'Voucher' }}
          onCustomize={designing ? () => openCreator({ kind: 'form', formId: 'incentive' }) : undefined}
          onClose={() => setCreating(false)}
          onSave={async (record) => {
            const saved = await researchRepository.createIncentive(record);
            showToast(`Incentive saved for ${saved.participantName}.`);
            reload();
          }}
        />
      ) : null}
      {editing ? (
        <SurveyDialog
          title="Edit incentive"
          id="incentive-edit"
          schema={formRepository.getForm('incentive')}
          data={editing}
          configure={(model) => {
            ['participantId', 'projectId'].forEach((name) => {
              const question = model.getQuestionByName(name);
              if (question) question.readOnly = true;
            });
          }}
          onCustomize={designing ? () => openCreator({ kind: 'form', formId: 'incentive' }) : undefined}
          onClose={() => setEditing(null)}
          onSave={async (record) => {
            await researchRepository.updateIncentive(editing.id, record);
            showToast('Incentive updated.');
            reload();
          }}
        />
      ) : null}
    </>
  );
}
