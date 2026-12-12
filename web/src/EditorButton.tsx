import type { ButtonHTMLAttributes } from 'react';
import Icon, { type Name } from './Icon';

export default function EditorButton({ icon, label, className = '', type = 'button', ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { icon: Name; label: string }) {
  return <button {...props} type={type} className={`editor-icon-button ${className}`} aria-label={label} title={label}>
    <Icon name={icon} size={20} />
  </button>;
}
