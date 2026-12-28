import { settings } from 'survey-core';

export function confirmSurveyAction(message: string, applyTitle: string): Promise<boolean> {
  return new Promise((resolve) => {
    settings.confirmActionAsync(message, (confirmed) => resolve(confirmed), { applyTitle });
  });
}
