import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';
import type { Translate } from './Orders';

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
type Issue = { control: Control; label: HTMLLabelElement; message: string; id: string };

export default function EditorForm({ children, t, onSubmit, className = 'form', error }: {
  children: ReactNode; t: Translate; onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  className?: string; error?: string;
}) {
  const id = useId();
  const [issues, setIssues] = useState<Issue[]>([]);

  function clear(issue: Issue) {
    issue.control.removeAttribute('aria-invalid');
    issue.control.removeAttribute('aria-describedby');
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    issues.forEach(clear);
    const form = event.currentTarget;
    const start = form.querySelector<HTMLInputElement>('[name="offerStart"]');
    const descriptions = new FormData(form);
    const hasDescription = ['descriptionAr', 'descriptionEn'].some(name => String(descriptions.get(name) || '').trim());
    const next = Array.from(form.elements).flatMap((element, index) => {
      if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement)
          || !element.willValidate || !element.labels?.length) return [];
      const label = element.labels[0];
      const field = (label.firstChild?.textContent || element.name).trim();
      const validity = element.validity;
      const dateOrder = element.name === 'offerEnd' && !!start?.value && !!element.value && element.value < start.value;
      const missingDescription = hasDescription && ['descriptionAr', 'descriptionEn'].includes(element.name) && !element.value.trim();
      const wrongArabic = (element.name === 'nameAr' && validity.patternMismatch) || (element.name === 'addressAr' || (hasDescription && element.name === 'descriptionAr')) && !/\p{Script=Arabic}/u.test(element.value);
      const wrongEnglish = (element.name === 'nameEn' && validity.patternMismatch) || (element.name === 'addressEn' || (hasDescription && element.name === 'descriptionEn')) && !/[a-z]/i.test(element.value);
      if (validity.valid && !dateOrder && !missingDescription && !wrongArabic && !wrongEnglish && !(element.required && !element.value.trim())) return [];
      const message = dateOrder ? t('تاريخ الانتهاء لازم يكون بعد البداية أو في نفس اليوم.', 'End date must be on or after the start date.')
        : validity.badInput ? t('أدخل قيمة صحيحة.', 'Enter a valid value.')
        : validity.valueMissing || !element.value.trim() ? t(`أدخل ${field}.`, `Enter ${field.toLowerCase()}.`)
        : validity.rangeUnderflow ? t(`الحد الأدنى ${element.getAttribute('min')}.`, `Minimum allowed value is ${element.getAttribute('min')}.`)
        : validity.rangeOverflow ? t(`الحد الأقصى ${element.getAttribute('max')}.`, `Maximum allowed value is ${element.getAttribute('max')}.`)
        : wrongArabic ? t('استخدم حروف عربية في هذا الحقل.', 'Use Arabic letters in this field.')
        : wrongEnglish ? t('استخدم حروف إنجليزية في هذا الحقل.', 'Use English letters in this field.')
        : validity.stepMismatch ? t(`${field} يجب أن يكون رقماً صحيحاً.`, `${field} must be a whole number.`)
        : element.type === 'url' ? t('أدخل رابط HTTPS صالحاً.', 'Enter a valid HTTPS link.')
        : validity.customError ? element.validationMessage
        : t(`تحقق من ${field}.`, `Check the format for ${field.toLowerCase()}.`);
      const issueId = `${id}-${index}`;
      element.setAttribute('aria-invalid', 'true');
      element.setAttribute('aria-describedby', issueId);
      return [{ control: element, label, message, id: issueId }];
    });
    setIssues(next);
    if (next.length) {
      next[0].control.focus({ preventScroll: true });
      next[0].control.scrollIntoView({ block: 'center' });
    } else onSubmit(event);
  }

  return <form className={`${className} editor-form`} noValidate onSubmit={submit} onInput={event => {
    const source = event.target;
    const descriptionChanged = source instanceof HTMLTextAreaElement && ['descriptionAr', 'descriptionEn'].includes(source.name);
    const resolved = issues.filter(entry => entry.control === source ||
      (descriptionChanged && ['descriptionAr', 'descriptionEn'].includes(entry.control.name)));
    if (resolved.length) {
      resolved.forEach(clear);
      setIssues(current => current.filter(entry => !resolved.includes(entry)));
    }
  }}>
    {error && <p className="alert" role="alert">{error}</p>}
    {children}
    {issues.filter(issue => issue.label.isConnected).map(issue => createPortal(
      <small className="checkout-error editor-field-error" id={issue.id} role="alert"><Icon name="alert" size={15} />{issue.message}</small>,
      issue.label, issue.id,
    ))}
  </form>;
}
