import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Model, Question, QuestionFilterModel, QuestionMatrixDropdownModel } from 'survey-core';
import { Survey } from 'survey-react-ui';
import { formatDate } from '../domain/format';
import { demoTools } from '../theme/demoTools';

export type RecordColumn = {
  name: string;
  title: string;
  /** A choices list makes the column a dropdown, so the filter offers those values. */
  choices?: readonly string[];
  inputType?: 'number' | 'date';
  minWidth?: string;
  /** Hidden columns stay available to the filter. */
  hidden?: boolean;
  /** Text shown in the cell. Sorting and filtering use the stored value. */
  format?: (value: unknown, cells: Record<string, unknown>) => string;
};

export type RecordLink = { href?: string; detail?: string };

export type RecordRow = {
  id: string;
  cells: Record<string, unknown>;
  links?: Record<string, RecordLink>;
};

export type RecordAction = {
  id: string;
  title: string;
  ariaLabel?: string;
  run: () => void;
};

export type FilterFieldConfig = {
  name: string;
  title?: string;
  showInQuickFilters?: boolean;
};

const PAGE_SIZE = 10;

/** Distinct non-empty values, for a dropdown column whose options come from the records. */
export function recordChoices(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

/** ISO date part, so date columns sort and filter as dates. */
export function recordDate(value: string): string {
  return value ? value.slice(0, 10) : '';
}

function sameJson(left: unknown, right: unknown): boolean {
  return JSON.stringify(left ?? null) === JSON.stringify(right ?? null);
}

function applyRows(matrix: QuestionMatrixDropdownModel, rows: RecordRow[]) {
  const ids = rows.map((row) => row.id);
  if (!sameJson(matrix.rows.map((row) => row.value), ids)) matrix.rows = ids;
  const value: Record<string, unknown> = {};
  rows.forEach((row) => {
    value[row.id] = row.cells;
  });
  if (!sameJson(matrix.value, value)) matrix.value = value;
}

export function RecordGrid({
  id,
  columns,
  rows,
  pageSize = PAGE_SIZE,
  searchFields,
  filterFields,
  searchPlaceholder,
  sortBy,
  getActions,
}: {
  id: string;
  columns: RecordColumn[];
  rows: RecordRow[];
  pageSize?: number;
  searchFields?: string[];
  filterFields?: FilterFieldConfig[];
  searchPlaceholder?: string;
  sortBy?: string;
  getActions?: (id: string) => RecordAction[];
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const latest = useRef({ columns, rows, getActions });
  latest.current = { columns, rows, getActions };
  const [noMatches, setNoMatches] = useState(false);

  const schemaKey = JSON.stringify({
    showTitle: false,
    showNavigationButtons: 'none',
    questionErrorLocation: 'bottom',
    showQuestionNumbers: 'off',
    showCompletePage: false,
    widthMode: 'responsive',
    pages: [
      {
        name: 'grid',
        elements: [
          ...(searchFields?.length
            ? [
                {
                  type: 'filter',
                  name: 'recordFilter',
                  titleLocation: 'hidden',
                  targetQuestion: 'rows',
                  showPresets: false,
                  showSearchBar: true,
                  showQuickFilters: true,
                  showAllFiltersButton: true,
                  searchFields,
                  searchPlaceholder,
                  ...(filterFields ? { fields: filterFields } : {}),
                },
              ]
            : []),
          {
            type: 'matrixdropdown',
            name: 'rows',
            titleLocation: 'hidden',
            cellType: 'text',
            readOnly: true,
            readOnlyMode: 'view',
            displayMode: 'table',
            allowSort: true,
            pageSize,
            ...(sortBy ? { sortCriteria: [{ field: sortBy, direction: 'asc' }] } : {}),
            columns: columns.map((column) => ({
              name: column.name,
              title: column.title,
              cellType: column.choices ? 'dropdown' : 'text',
              readOnly: true,
              minWidth: column.minWidth ?? '6rem',
              ...(column.choices ? { choices: [...column.choices] } : {}),
              ...(column.inputType ? { inputType: column.inputType } : {}),
              ...(column.hidden ? { visible: false } : {}),
            })),
          },
        ],
      },
    ],
  });

  const model = useMemo(() => {
    const survey = new Model(JSON.parse(schemaKey));
    survey.elementIdPrefix = `${id}-`;
    survey.autoFocusFirstQuestion = false;
    survey.showCompleteButton = false;
    survey.onCompleting.add((_, options) => {
      options.allow = false;
    });
    const findRow = (rowId: string) => latest.current.rows.find((row) => row.id === rowId);

    survey.onGetQuestionDisplayValue.add((_, options) => {
      const question = options.question as Question & { data?: { rowName?: string } };
      const rowId = question.data?.rowName;
      if (!rowId) return;
      const column = latest.current.columns.find((item) => item.name === question.name);
      if (!column) return;
      const value = question.value;
      const empty = value === undefined || value === null || value === '';
      if (column.format) {
        options.displayValue = column.format(value, findRow(rowId)?.cells ?? {});
      } else if (empty) {
        options.displayValue = '—';
      } else if (column.inputType === 'date') {
        options.displayValue = formatDate(String(value));
      }
    });

    survey.onAfterRenderMatrixCell.add((_, options) => {
      const column = options.column;
      const name = column && 'name' in column ? column.name : undefined;
      const row = findRow(options.row.rowName);
      const link = name && row ? row.links?.[name] : undefined;
      if (!name || !row || !link) return;
      const label = String(row.cells[name] || '—');
      const host = options.htmlElement;
      host.classList.add('record-grid__link-cell');
      host.replaceChildren();
      if (link.href) {
        const anchor = document.createElement('a');
        anchor.href = link.href;
        anchor.textContent = label;
        host.append(anchor);
      } else {
        host.append(label);
      }
      if (link.detail) {
        const detail = document.createElement('div');
        detail.className = 'small text-body-secondary';
        detail.textContent = link.detail;
        host.append(detail);
      }
    });

    survey.onGetMatrixRowActions.add((_, options) => {
      if (options.question.name !== 'rows') return;
      const rowId = options.row.rowName;
      const planned = latest.current.getActions?.(rowId) ?? [];
      if (planned.some((item) => options.actions.some((existing) => existing.id === item.id))) return;
      planned.forEach((item) => {
        options.actions.push({
          id: item.id,
          title: item.title,
          ariaLabel: item.ariaLabel,
          location: 'end',
          showTitle: true,
          disableShrink: true,
          disableHide: true,
          appearance: { style: 'brand', mode: 'tertiary', size: 'small' },
          action: () => latest.current.getActions?.(rowId).find((action) => action.id === item.id)?.run(),
        });
      });
    });

    const filter = survey.getQuestionByName('recordFilter') as QuestionFilterModel | null;
    if (filter && filterFields) {
      // The Filter control only searches its own fields. Let searchFields also name target fields
      // left out of filterFields, so a search-only field stays out of the All Filters dialog.
      const searchOnly = (searchFields ?? []).filter((name) => !filterFields.some((field) => field.name === name));
      if (searchOnly.length) {
        const getSearchFields = filter.getSearchFields.bind(filter);
        filter.getSearchFields = () => [
          ...getSearchFields(),
          ...searchOnly.map((name) => filter.findTargetFilterField(name)).filter(Boolean),
        ];
      }
    }

    const matrix = survey.getQuestionByName('rows') as QuestionMatrixDropdownModel;
    matrix.blockAnimations();
    applyRows(matrix, latest.current.rows);
    if (filter) {
      const saved = readGridState(id);
      if (saved?.filters) filter.value = { filters: saved.filters };
      if (saved?.searchString) filter.searchString = saved.searchString;
    }
    return survey;
  }, [schemaKey, id]);

  useEffect(() => {
    const matrix = model.getQuestionByName('rows') as QuestionMatrixDropdownModel;
    applyRows(matrix, rows);
    setNoMatches(rows.length > 0 && matrix.visibleRows.length === 0);
  }, [model, rows]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const sync = () => {
      window.setTimeout(() => {
        const matrix = model.getQuestionByName('rows') as QuestionMatrixDropdownModel;
        const filter = model.getQuestionByName('recordFilter') as QuestionFilterModel | null;
        setNoMatches(latest.current.rows.length > 0 && matrix.visibleRows.length === 0);
        if (filter) {
          writeGridState(id, {
            searchString: filter.searchString,
            filters: (filter.value as { filters?: Record<string, unknown> } | undefined)?.filters,
          });
        }
      }, 0);
    };
    host.addEventListener('input', sync);
    host.addEventListener('click', sync);
    return () => {
      host.removeEventListener('input', sync);
      host.removeEventListener('click', sync);
    };
  }, [model, id]);

  useEffect(() => {
    if (hostRef.current) demoTools.mark(hostRef.current);
  }, []);

  const openLink = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const anchor = target.closest('a[href]');
    if (!(anchor instanceof HTMLAnchorElement)) return;
    const href = anchor.getAttribute('href') ?? '';
    if (!href.startsWith('/')) return;
    event.preventDefault();
    navigate(href);
  };

  return (
    <div id={id} ref={hostRef} className="survey-host record-grid" onClick={openLink}>
      <Survey model={model} />
      {noMatches ? (
        <p className="record-grid__empty text-secondary mb-0" role="status">
          No records match the current search and filters.
        </p>
      ) : null}
    </div>
  );
}

type GridState = { searchString?: string; filters?: Record<string, unknown> };

function readGridState(id: string): GridState | null {
  try {
    return JSON.parse(sessionStorage.getItem(`grid:${id}`) ?? 'null') as GridState | null;
  } catch {
    return null;
  }
}

function writeGridState(id: string, value: unknown) {
  try {
    const state = value as GridState;
    if (!state.searchString && !Object.keys(state.filters ?? {}).length) sessionStorage.removeItem(`grid:${id}`);
    else sessionStorage.setItem(`grid:${id}`, JSON.stringify(state));
  } catch {
    // Storage can be unavailable. The grid still works for this view.
  }
}
