import React, { useEffect, useMemo, useRef } from 'react';
import { IAction, Model } from 'survey-core';
import { Survey } from 'survey-react-ui';
import { demoTools } from '../theme/demoTools';

export type SurveyAction = Partial<IAction> & { id: string };

export function SurveyRenderer({
  id,
  schema,
  data,
  onSave,
  actions = [],
  prefill,
  readOnly = false,
  readOnlyMode,
  hideTitle = false,
  showNavigation = true,
  completeText,
  configure,
  onModel,
}: {
  id: string;
  schema: object;
  data?: object;
  onSave?: (data: Record<string, unknown>, model: Model) => void;
  actions?: SurveyAction[];
  prefill?: Record<string, unknown>;
  readOnly?: boolean;
  readOnlyMode?: 'readonly' | 'view';
  hideTitle?: boolean;
  showNavigation?: boolean;
  completeText?: string;
  configure?: (model: Model) => void;
  onModel?: (model: Model) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const handlers = useRef({ onSave, actions, onModel });
  handlers.current = { onSave, actions, onModel };

  const model = useMemo(() => {
    const next = new Model({
      ...structuredClone(schema),
      questionErrorLocation: 'bottom',
      showQuestionNumbers: 'off',
      showCompletePage: false,
      widthMode: 'responsive',
      showTitle: !hideTitle,
      showNavigationButtons: showNavigation,
      ...(readOnly && readOnlyMode ? { readOnly: true, readOnlyMode } : { mode: readOnly ? 'display' : 'edit' }),
      // An edit form shows every page, so Save stays one click away.
      ...(data && !readOnly ? { questionsOnPageMode: 'singlePage' } : {}),
    });
    next.elementIdPrefix = `${id}-`;
    next.autoFocusFirstQuestion = false;
    // A read-only survey still needs Next and Previous to reach its other pages.
    if (readOnly) next.showCompleteButton = false;
    if (!readOnly && next.visiblePages.length > 1 && !next.showProgressBar) {
      next.showProgressBar = 'top';
      next.progressBarType = 'pages';
    }
    // Commit text while the field is focused. The default onBlur mode drops a
    // Search click: blur writes the value, the survey re-renders, and the click is lost.
    next.textUpdateMode = 'onTyping';
    if (completeText) next.completeText = completeText;
    if (data) next.data = structuredClone(data) as Record<string, unknown>;
    next.onCompleting.add((sender, options) => {
      options.allow = false;
      handlers.current.onSave?.(structuredClone(sender.data), sender);
    });
    if (prefill) {
      const sample = prefill;
      next.addNavigationItem({
        id: 'prefill-demo-data',
        title: 'Prefill Demo Data',
        visibleIndex: 40,
        showTitle: true,
        action: () => {
          const active = document.activeElement;
          if (active instanceof HTMLElement) active.blur();
          Object.entries(sample).forEach(([name, value]) => {
            const question = next.getQuestionByName(name);
            if (!question?.readOnly) next.setValue(name, value);
          });
          next.getAllQuestions().forEach((question) => question.clearErrors());
        },
      });
    }
    actions.forEach((action, index) => {
      next.addNavigationItem({
        visibleIndex: 60 + index * 10,
        ...action,
        action: () => handlers.current.actions.find((item) => item.id === action.id)?.action?.(),
      });
    });
    configure?.(next);
    return next;
    // The model is created once for this schema and mode. Callers pass a key to rebuild it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, schema, readOnly, readOnlyMode, hideTitle, showNavigation, completeText]);

  useEffect(() => {
    if (hostRef.current) demoTools.mark(hostRef.current);
    handlers.current.onModel?.(model);
  }, [model]);

  useEffect(() => {
    if (!readOnly || !data) return;
    model.data = structuredClone(data) as Record<string, unknown>;
  }, [model, data, readOnly]);

  return (
    <div id={id} ref={hostRef} className="survey-host">
      <Survey model={model} />
    </div>
  );
}
