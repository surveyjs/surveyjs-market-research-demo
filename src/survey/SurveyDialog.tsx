import React, { useRef, useState } from 'react';
import { errorMessage } from '../repositories/api';
import { Modal, SidePanel } from '../ui/components';
import { SurveyRenderer } from './SurveyRenderer';

export function SurveyDialog({
  title,
  id,
  schema,
  data,
  prefill,
  readOnly = false,
  completeText,
  customizeLabel,
  onCustomize,
  onClose,
  onSave,
  configure,
  presentation = 'modal',
}: {
  title: string;
  id: string;
  schema: object;
  data?: object;
  prefill?: Record<string, unknown>;
  readOnly?: boolean;
  completeText?: string;
  customizeLabel?: string;
  onCustomize?: () => void;
  onClose: () => void;
  onSave?: (data: Record<string, unknown>) => Promise<string | void>;
  configure?: (model: import('survey-core').Model) => void;
  presentation?: 'modal' | 'panel';
}) {
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const saving = useRef(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  const Frame = presentation === 'panel' ? SidePanel : Modal;
  return (
    <Frame title={title} onClose={onClose}>
      <div ref={bodyRef}>
      {onCustomize ? (
        <div className="d-flex justify-content-end mb-2">
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onCustomize}>
            {customizeLabel ?? 'Customize form'}
          </button>
        </div>
      ) : null}
      {error ? <div className="alert alert-danger" role="alert">{error}</div> : null}
      {notice ? <div className="alert alert-success" role="status">{notice}</div> : null}
      <SurveyRenderer
        id={id}
        schema={schema}
        data={data}
        prefill={prefill}
        readOnly={readOnly}
        hideTitle
        completeText={completeText}
        configure={configure}
        onSave={(value) => {
          if (!onSave || saving.current) return;
          saving.current = true;
          setError('');
          onSave(value)
            .then((message) => {
              if (!message) {
                onClose();
                return;
              }
              setNotice(message);
              bodyRef.current?.closest('.modal-body, .side-panel-body')?.scrollTo({ top: 0 });
            })
            .catch((err) => {
              setError(errorMessage(err));
              bodyRef.current?.closest('.modal-body, .side-panel-body')?.scrollTo({ top: 0 });
            })
            .finally(() => {
              saving.current = false;
            });
        }}
      />
      </div>
    </Frame>
  );
}
