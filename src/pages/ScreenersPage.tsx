import React, { useMemo, useState } from 'react';
import { RULE_OPERATORS, SCREENER_STATUSES } from '../domain/constants';
import { questionNames } from '../domain/questions';
import { QualificationRule } from '../domain/qualify';
import { errorMessage } from '../repositories/api';
import { formRepository } from '../repositories/formRepository';
import { researchRepository } from '../repositories/researchRepository';
import { FilterFieldConfig, RecordColumn, RecordGrid, RecordRow, recordChoices, recordDate } from '../survey/RecordGrid';
import { SurveyDialog } from '../survey/SurveyDialog';
import { CreatorState } from '../types/creator';
import { AuthUser } from '../types/auth';
import { ScreenerRecord } from '../types/research';
import { canDesign } from '../ui/access';
import { EmptyState, Modal, PageHeader, PageState, useAsync, useDocumentTitle } from '../ui/components';

const PAGE_SIZE = 5;
const SEARCH_FIELDS = ['name', 'description'];
const FILTER_FIELDS: FilterFieldConfig[] = [
  { name: 'status' },
  { name: 'project' },
  { name: 'updated' },
  { name: 'screened', showInQuickFilters: false },
  { name: 'eligible', showInQuickFilters: false },
  { name: 'disqualified', showInQuickFilters: false },
  { name: 'rate', title: 'Eligibility (%)', showInQuickFilters: false },
];

const OPERATOR_LABEL: Record<string, string> = {
  eq: 'Equals',
  neq: 'Does not equal',
  in: 'Is one of',
  nin: 'Is not one of',
  empty: 'Is empty',
  notEmpty: 'Is not empty',
};

export function ScreenersPage({
  user,
  openCreator,
  showToast,
}: {
  user: AuthUser;
  openCreator: (state: CreatorState) => void;
  showToast: (message: string) => void;
}) {
  useDocumentTitle('Screeners');
  const { data, error, loading, reload } = useAsync(() => researchRepository.screeners(), []);
  const [creating, setCreating] = useState(false);
  const designing = canDesign(user.role);
  const columns = useMemo<RecordColumn[]>(
    () => [
      { name: 'name', title: 'Screener', minWidth: '10rem' },
      { name: 'description', title: 'Description', hidden: true },
      { name: 'project', title: 'Project', choices: recordChoices((data ?? []).map((screener) => screener.projectName)), minWidth: '8rem' },
      { name: 'status', title: 'Status', choices: SCREENER_STATUSES, minWidth: '7rem' },
      { name: 'screened', title: 'Screened', inputType: 'number' },
      { name: 'eligible', title: 'Eligible', inputType: 'number' },
      { name: 'disqualified', title: 'Disqualified', inputType: 'number', minWidth: '7rem' },
      {
        name: 'rate',
        title: 'Eligibility',
        inputType: 'number',
        format: (value) => (typeof value === 'number' ? `${value}%` : '—'),
      },
      { name: 'updated', title: 'Updated', inputType: 'date', minWidth: '8rem' },
    ],
    [data],
  );
  const rows = useMemo<RecordRow[]>(
    () =>
      (data ?? []).map((screener) => ({
        id: screener.id,
        cells: {
          name: screener.name,
          description: screener.description,
          project: screener.projectName,
          status: screener.status,
          screened: screener.responseCount,
          eligible: screener.eligibleCount,
          disqualified: screener.disqualifiedCount,
          rate: screener.responseCount ? Math.round((screener.eligibleCount / screener.responseCount) * 100) : undefined,
          updated: recordDate(screener.updatedAt),
        },
        links: { name: { href: `/screeners/${screener.id}` } },
      })),
    [data],
  );

  return (
    <>
      <PageHeader
        title="Screeners"
        description="Manage participant eligibility screening."
        actions={
          designing ? (
            <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
              Create screener
            </button>
          ) : null
        }
      />
      <PageState loading={loading} error={error}>
        {rows.length === 0 ? (
          <EmptyState>No screeners yet.</EmptyState>
        ) : (
          <div className="card app-card">
            <RecordGrid
              id="records-screeners"
              pageSize={PAGE_SIZE}
              columns={columns}
              rows={rows}
              searchFields={SEARCH_FIELDS}
              filterFields={FILTER_FIELDS}
              searchPlaceholder="Screener name or description"
            />
          </div>
        )}
      </PageState>
      {creating ? (
        <SurveyDialog
          title="Create screener"
          id="screener-create"
          schema={formRepository.getForm('screener-details')}
          data={{ status: 'Draft' }}
          onCustomize={() => openCreator({ kind: 'form', formId: 'screener-details' })}
          onClose={() => setCreating(false)}
          onSave={async (record) => {
            const saved = await researchRepository.createScreener(record);
            showToast('Screener created. The builder is open.');
            reload();
            if (saved.schema) openCreator({ kind: 'screener', id: saved.id, title: saved.name, schema: saved.schema, reload });
          }}
        />
      ) : null}
    </>
  );
}

export function RulesDialog({
  screener,
  canEdit,
  onClose,
  onSaved,
}: {
  screener: ScreenerRecord;
  canEdit: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const names = questionNames(screener.schema ?? {});
  const [qualifiedReason, setQualifiedReason] = useState(screener.qualification.qualifiedReason ?? '');
  const [rules, setRules] = useState<QualificationRule[]>(screener.qualification.rules);
  const [error, setError] = useState('');
  const update = (index: number, patch: Partial<QualificationRule>) => {
    setRules((current) => current.map((rule, ruleIndex) => (ruleIndex === index ? { ...rule, ...patch } : rule)));
  };

  return (
    <Modal title={`Qualification rules: ${screener.name}`} onClose={onClose} size="xl">
      <p className="text-secondary">A response is qualified only when every rule matches. A failed rule records its own result.</p>
      {error ? <div className="alert alert-danger">{error}</div> : null}
      <div className="mb-3">
        <label className="form-label" htmlFor="qualified-reason">
          Reason when the participant qualifies
        </label>
        <input id="qualified-reason" className="form-control" value={qualifiedReason} disabled={!canEdit} onChange={(event) => setQualifiedReason(event.target.value)} />
      </div>
      {rules.map((rule, index) => (
        <div className="border rounded-3 p-3 mb-3" key={rule.id}>
          <div className="row g-3">
            <div className="col-md-3">
              <label className="form-label" htmlFor={`rule-question-${rule.id}`}>Question</label>
              <select id={`rule-question-${rule.id}`} className="form-select" value={rule.question} disabled={!canEdit} onChange={(event) => update(index, { question: event.target.value })}>
                {names.includes(rule.question) ? null : <option value={rule.question}>{rule.question || 'Choose a question'}</option>}
                {names.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label" htmlFor={`rule-operator-${rule.id}`}>Operator</label>
              <select id={`rule-operator-${rule.id}`} className="form-select" value={rule.operator} disabled={!canEdit} onChange={(event) => update(index, { operator: event.target.value as QualificationRule['operator'] })}>
                {RULE_OPERATORS.map((operator) => (
                  <option key={operator} value={operator}>
                    {OPERATOR_LABEL[operator]}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label" htmlFor={`rule-expected-${rule.id}`}>Expected value</label>
              <input id={`rule-expected-${rule.id}`} className="form-control" value={rule.expected} disabled={!canEdit || rule.operator === 'empty' || rule.operator === 'notEmpty'} onChange={(event) => update(index, { expected: event.target.value })} />
            </div>
            <div className="col-md-3">
              <label className="form-label" htmlFor={`rule-fail-${rule.id}`}>If it fails</label>
              <select id={`rule-fail-${rule.id}`} className="form-select" value={rule.failStatus} disabled={!canEdit} onChange={(event) => update(index, { failStatus: event.target.value as QualificationRule['failStatus'] })}>
                <option>Disqualified</option>
                <option>Pending review</option>
              </select>
            </div>
            <div className="col-md-9">
              <label className="form-label" htmlFor={`rule-reason-${rule.id}`}>Reason</label>
              <input id={`rule-reason-${rule.id}`} className="form-control" value={rule.reason} disabled={!canEdit} onChange={(event) => update(index, { reason: event.target.value })} />
            </div>
            {canEdit ? (
              <div className="col-md-3 d-flex align-items-end">
                <button type="button" className="btn btn-outline-danger w-100" onClick={() => setRules((current) => current.filter((_, ruleIndex) => ruleIndex !== index))}>
                  Remove
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ))}
      {rules.length === 0 ? <p className="text-secondary">No rules yet. A submission stays in pending review until a rule is saved.</p> : null}
      {canEdit ? (
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() =>
              setRules((current) => [
                ...current,
                {
                  id: crypto.randomUUID(),
                  question: names[0] ?? '',
                  operator: 'eq',
                  expected: '',
                  failStatus: 'Disqualified',
                  reason: '',
                },
              ])
            }
          >
            Add rule
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setError('');
              researchRepository
                .saveScreenerRules(screener.id, { qualifiedReason, rules })
                .then(onSaved)
                .catch((err) => setError(errorMessage(err)));
            }}
          >
            Save rules
          </button>
        </div>
      ) : null}
    </Modal>
  );
}
